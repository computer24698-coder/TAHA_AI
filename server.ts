import "dotenv/config";
import express, { type Request, type Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  ALLOWED_MODEL_IDS,
  AVAILABLE_MODELS,
  buildInteractionInput,
  classifyGeminiError,
  GeminiServiceError,
  getConfiguredImageModel,
  getGeminiClient,
  validateAttachments,
  withBackoffRetry,
  type ChatTurnPayload,
} from "./server/gemini.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();

  app.use(express.json({ limit: "35mb" }));

  // Health check endpoint
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: "TAHA AI",
      timestamp: new Date().toISOString(),
    });
  });

  // Capabilities and model catalog (never exposes secrets)
  app.get("/api/capabilities", (_req: Request, res: Response) => {
    const imageModel = getConfiguredImageModel();
    const hasApiKey = Boolean(
      process.env.GEMINI_API_KEY?.trim() &&
        process.env.GEMINI_API_KEY.trim() !== "MY_GEMINI_API_KEY"
    );

    res.json({
      apiConfigured: hasApiKey,
      models: AVAILABLE_MODELS,
      defaultModel: "gemini-4-hydrogen",
      imageGeneration: {
        configured: Boolean(imageModel),
        model: imageModel,
      },
      limits: {
        maxFileSizeBytes: 10 * 1024 * 1024,
        maxFilesPerMessage: 4,
      },
    });
  });

  // Streaming chat & AI tools endpoint via SSE
  app.post("/api/gemini/chat", async (req: Request, res: Response) => {
    const abortController = new AbortController();
    let streamClosed = false;

    res.on("close", () => {
      if (!res.writableEnded) {
        streamClosed = true;
        abortController.abort();
      }
    });

    try {
      const {
        model = "gemini-4-hydrogen",
        prompt = "",
        history = [],
        attachments = [],
        systemInstruction,
        thinkingLevel,
      } = req.body ?? {};

      if (typeof model !== "string" || !ALLOWED_MODEL_IDS.has(model)) {
        throw new GeminiServiceError(
          "INVALID_MODEL",
          `Unsupported model selected: ${String(model)}`,
          400,
          false
        );
      }

      if (typeof prompt !== "string") {
        throw new GeminiServiceError(
          "INVALID_REQUEST",
          "Prompt must be a string.",
          400,
          false
        );
      }

      const validatedAttachments = validateAttachments(attachments);
      if (!prompt.trim() && validatedAttachments.length === 0) {
        throw new GeminiServiceError(
          "INVALID_REQUEST",
          "Please enter a message or attach a file.",
          400,
          false
        );
      }

      const sanitizedHistory: ChatTurnPayload[] = Array.isArray(history)
        ? history.slice(-24).map((item) => ({
            role: item?.role === "assistant" ? "assistant" : "user",
            text: typeof item?.text === "string" ? item.text : "",
            attachments: Array.isArray(item?.attachments)
              ? validateAttachments(item.attachments)
              : undefined,
            steps: Array.isArray(item?.steps) ? item.steps : undefined,
          }))
        : [];

      const ai = getGeminiClient();
      const input = buildInteractionInput(
        sanitizedHistory,
        prompt,
        validatedAttachments
      );

      const modelMeta = AVAILABLE_MODELS.find((m) => m.id === model);
      const allowedThinkingLevels = new Set(["low", "medium", "high"]);
      const generationConfig =
        modelMeta?.supportsThinking &&
        typeof thinkingLevel === "string" &&
        allowedThinkingLevels.has(thinkingLevel)
          ? { thinking_level: thinkingLevel as "low" | "medium" | "high" }
          : undefined;

      const stream = await withBackoffRetry(async () => {
        return ai.interactions.create(
          {
            model,
            input: input as Parameters<typeof ai.interactions.create>[0]["input"],
            system_instruction:
              typeof systemInstruction === "string" && systemInstruction.trim()
                ? systemInstruction.trim()
                : undefined,
            generation_config: generationConfig,
            stream: true,
            store: false,
          },
          { signal: abortController.signal }
        );
      });

      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders?.();

      const sendEvent = (event: string, data: unknown) => {
        if (streamClosed || res.writableEnded) return;
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      };

      let finalSteps: unknown[] | undefined;

      for await (const event of stream) {
        if (streamClosed || abortController.signal.aborted) break;

        if (event.event_type === "step.delta" && event.delta) {
          if (event.delta.type === "text" && event.delta.text) {
            sendEvent("delta", { text: event.delta.text });
          } else if (
            event.delta.type === "thought_summary" &&
            event.delta.content?.type === "text" &&
            event.delta.content.text
          ) {
            sendEvent("thought", { text: event.delta.content.text });
          }
        } else if (event.event_type === "interaction.completed") {
          finalSteps = event.interaction?.steps;
        } else if (event.event_type === "error") {
          throw new GeminiServiceError(
            "STREAM_ERROR",
            event.error?.message || "Generation interrupted by upstream error.",
            500,
            true
          );
        }
      }

      if (!streamClosed && !res.writableEnded) {
        sendEvent("done", { steps: finalSteps ?? null });
        res.end();
      }
    } catch (err) {
      if (abortController.signal.aborted || streamClosed) {
        if (!res.writableEnded) res.end();
        return;
      }

      const classified = classifyGeminiError(err);
      if (!res.headersSent) {
        res.status(classified.status).json({
          error: {
            code: classified.code,
            message: classified.message,
            retryable: classified.retryable,
          },
        });
      } else if (!res.writableEnded) {
        res.write(
          `event: error\ndata: ${JSON.stringify({
            code: classified.code,
            message: classified.message,
            retryable: classified.retryable,
          })}\n\n`
        );
        res.end();
      }
    }
  });

  // Image generation endpoint (enabled only when GEMINI_IMAGE_MODEL is configured)
  app.post("/api/gemini/image", async (req: Request, res: Response) => {
    try {
      const imageModel = getConfiguredImageModel();
      if (!imageModel) {
        throw new GeminiServiceError(
          "IMAGE_MODEL_NOT_CONFIGURED",
          "No compatible Google image-generation model is configured on this server. Set GEMINI_IMAGE_MODEL in environment variables.",
          501,
          false
        );
      }

      const { prompt, aspectRatio = "1:1" } = req.body ?? {};
      if (typeof prompt !== "string" || !prompt.trim()) {
        throw new GeminiServiceError(
          "INVALID_REQUEST",
          "Please provide a descriptive image prompt.",
          400,
          false
        );
      }

      const allowedRatios = new Set(["1:1", "16:9", "9:16", "4:3", "3:4"]);
      const safeRatio = allowedRatios.has(aspectRatio) ? aspectRatio : "1:1";

      const ai = getGeminiClient();
      const interaction = await withBackoffRetry(async () => {
        return ai.interactions.create({
          model: imageModel,
          input: prompt.trim(),
          response_format: {
            type: "image",
            aspect_ratio: safeRatio,
          },
          store: false,
        });
      });

      const img = interaction.output_image;
      if (!img?.data) {
        throw new GeminiServiceError(
          "NO_IMAGE_OUTPUT",
          "The model did not return an image for this prompt. Try refining your description.",
          502,
          false
        );
      }

      res.json({
        model: imageModel,
        mimeType: img.mime_type || "image/png",
        dataUrl: `data:${img.mime_type || "image/png"};base64,${img.data}`,
      });
    } catch (err) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({
        error: {
          code: classified.code,
          message: classified.message,
          retryable: classified.retryable,
        },
      });
    }
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`TAHA AI server listening on http://localhost:${port}`);
  });
}

// Only bind listener when executed directly (allows serverless import without listening)
const isDirectRun =
  typeof process !== "undefined" &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun) {
  startServer().catch((err) => {
    console.error("Failed to start TAHA AI server:", err);
    process.exit(1);
  });
}
