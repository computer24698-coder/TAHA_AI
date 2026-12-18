import { GoogleGenAI } from "@google/genai";
import {
  ALLOWED_MODEL_IDS,
  AVAILABLE_MODELS,
  buildInteractionInput,
  classifyGeminiError,
  GeminiServiceError,
  getConfiguredImageModel,
  validateAttachments,
  withBackoffRetry,
  type ChatTurnPayload,
} from "../../server/gemini";

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const route = url.pathname.replace(/^\/\.netlify\/functions\/api/, "");

  if (req.method === "GET" && (route === "/health" || route === "/api/health")) {
    return jsonResponse({
      ok: true,
      service: "TAHA AI",
      timestamp: new Date().toISOString(),
    });
  }

  if (
    req.method === "GET" &&
    (route === "/capabilities" || route === "/api/capabilities")
  ) {
    const imageModel = getConfiguredImageModel();
    const hasApiKey = Boolean(
      process.env.GEMINI_API_KEY?.trim() &&
        process.env.GEMINI_API_KEY.trim() !== "MY_GEMINI_API_KEY"
    );

    return jsonResponse({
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
  }

  if (
    req.method === "POST" &&
    (route === "/gemini/chat" || route === "/api/gemini/chat")
  ) {
    try {
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
        throw new GeminiServiceError(
          "API_KEY_MISSING",
          "GEMINI_API_KEY is not configured on the server.",
          503,
          false
        );
      }

      const body = (await req.json()) as Record<string, unknown>;
      const model = typeof body.model === "string" ? body.model : "gemini-4-hydrogen";
      const prompt = typeof body.prompt === "string" ? body.prompt : "";
      const systemInstruction =
        typeof body.systemInstruction === "string" ? body.systemInstruction : "";
      const thinkingLevel = body.thinkingLevel;

      if (!ALLOWED_MODEL_IDS.has(model)) {
        throw new GeminiServiceError(
          "INVALID_MODEL",
          `Unsupported model selected: ${model}`,
          400,
          false
        );
      }

      const validatedAttachments = validateAttachments(body.attachments);
      if (!prompt.trim() && validatedAttachments.length === 0) {
        throw new GeminiServiceError(
          "INVALID_REQUEST",
          "Please enter a message or attach a file.",
          400,
          false
        );
      }

      const rawHistory = Array.isArray(body.history) ? body.history : [];
      const sanitizedHistory: ChatTurnPayload[] = rawHistory.slice(-24).map((item) => {
        const entry = item as Record<string, unknown>;
        return {
          role: entry?.role === "assistant" ? "assistant" : "user",
          text: typeof entry?.text === "string" ? entry.text : "",
          attachments: Array.isArray(entry?.attachments)
            ? validateAttachments(entry.attachments)
            : undefined,
          steps: Array.isArray(entry?.steps) ? entry.steps : undefined,
        };
      });

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });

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

      const geminiStream = await withBackoffRetry(async () =>
        ai.interactions.create(
          {
            model,
            input: input as Parameters<typeof ai.interactions.create>[0]["input"],
            system_instruction: systemInstruction.trim() || undefined,
            generation_config: generationConfig,
            stream: true,
            store: false,
          },
          { signal: req.signal }
        )
      );

      const encoder = new TextEncoder();
      const readable = new ReadableStream({
        async start(controller) {
          const emit = (event: string, data: unknown) => {
            controller.enqueue(
              encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
            );
          };

          try {
            let finalSteps: unknown[] | undefined;
            for await (const event of geminiStream) {
              if (event.event_type === "step.delta" && event.delta) {
                if (event.delta.type === "text" && event.delta.text) {
                  emit("delta", { text: event.delta.text });
                } else if (
                  event.delta.type === "thought_summary" &&
                  event.delta.content?.type === "text" &&
                  event.delta.content.text
                ) {
                  emit("thought", { text: event.delta.content.text });
                }
              } else if (event.event_type === "interaction.completed") {
                finalSteps = event.interaction?.steps;
              } else if (event.event_type === "error") {
                throw new GeminiServiceError(
                  "STREAM_ERROR",
                  event.error?.message || "Generation interrupted.",
                  500,
                  true
                );
              }
            }
            emit("done", { steps: finalSteps ?? null });
            controller.close();
          } catch (err) {
            const classified = classifyGeminiError(err);
            emit("error", {
              code: classified.code,
              message: classified.message,
              retryable: classified.retryable,
            });
            controller.close();
          }
        },
      });

      return new Response(readable, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
        },
      });
    } catch (err) {
      const classified = classifyGeminiError(err);
      return jsonResponse(
        {
          error: {
            code: classified.code,
            message: classified.message,
            retryable: classified.retryable,
          },
        },
        classified.status
      );
    }
  }

  if (
    req.method === "POST" &&
    (route === "/gemini/image" || route === "/api/gemini/image")
  ) {
    try {
      const imageModel = getConfiguredImageModel();
      if (!imageModel) {
        throw new GeminiServiceError(
          "IMAGE_MODEL_NOT_CONFIGURED",
          "No compatible Google image-generation model is configured on this server.",
          501,
          false
        );
      }

      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
        throw new GeminiServiceError(
          "API_KEY_MISSING",
          "GEMINI_API_KEY is not configured on the server.",
          503,
          false
        );
      }

      const body = (await req.json()) as Record<string, unknown>;
      const prompt = typeof body.prompt === "string" ? body.prompt : "";
      const aspectRatio =
        typeof body.aspectRatio === "string" ? body.aspectRatio : "1:1";
      const allowedRatios = new Set(["1:1", "16:9", "9:16", "4:3", "3:4"]);
      const safeRatio = allowedRatios.has(aspectRatio) ? aspectRatio : "1:1";

      if (!prompt.trim()) {
        throw new GeminiServiceError(
          "INVALID_REQUEST",
          "Please provide a descriptive image prompt.",
          400,
          false
        );
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });

      const interaction = await withBackoffRetry(async () =>
        ai.interactions.create({
          model: imageModel,
          input: prompt.trim(),
          response_format: {
            type: "image",
            aspect_ratio: safeRatio,
          },
          store: false,
        })
      );

      const img = interaction.output_image;
      if (!img?.data) {
        throw new GeminiServiceError(
          "NO_IMAGE_OUTPUT",
          "No image returned by the model.",
          502,
          false
        );
      }

      return jsonResponse({
        model: imageModel,
        mimeType: img.mime_type || "image/png",
        dataUrl: `data:${img.mime_type || "image/png"};base64,${img.data}`,
      });
    } catch (err) {
      const classified = classifyGeminiError(err);
      return jsonResponse(
        {
          error: {
            code: classified.code,
            message: classified.message,
            retryable: classified.retryable,
          },
        },
        classified.status
      );
    }
  }

  return jsonResponse({ error: { code: "NOT_FOUND", message: "Route not found" } }, 404);
}
