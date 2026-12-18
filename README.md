# TAHA AI — Intelligence, Made Simple.

TAHA AI is a modern, bilingual (English LTR & Persian RTL) AI workspace powered by the official Google Gemini `@google/genai` SDK via secure server-side API endpoints.

## Key Capabilities

- **Streaming Multi-Turn AI Chat**: Real-time Server-Sent Events (SSE) streaming, model selection, thinking depth controls, custom system instructions, message copy/regenerate/rating, and stop generation.
- **Bilingual & Dual-Theme UI**: Full English (`LTR`) and Persian (`RTL` with `Vazirmatn`) localization, plus Dark (deep navy + violet) and Light modes.
- **Conversation Management**: Local persistence, live search, saved bookmarks, inline rename, delete, and Markdown/JSON export.
- **Multimodal File Upload**: Drag-and-drop or file picker supporting PNG, JPEG, WEBP, GIF, PDF, TXT, MD, CSV, JSON, and code files (up to 10 MB per file, 4 files per turn) with progress feedback and server validation.
- **Dedicated AI Tools Suite**:
  - AI Chat
  - Image Understanding
  - Document Analysis
  - Code Assistant
  - Text Summarizer
  - Translation
  - Writing Assistant
  - AI Image Generation (activated when `GEMINI_IMAGE_MODEL` is configured on the server)

## Project Structure

```text
├── server.ts                  # Express server + Vite dev middleware + production static server
├── server/gemini.ts           # Server-side @google/genai client, validation & error classification
├── netlify/functions/api.ts   # Netlify Functions v2 serverless handler for /api/*
├── functions/api/[[path]].ts  # Cloudflare Pages Functions handler for /api/*
├── netlify.toml               # Netlify build & routing configuration
├── src/
│   ├── App.tsx                # Root workspace layout & state orchestration
│   ├── i18n/translations.ts   # Complete English (LTR) & Persian (RTL) copy
│   ├── hooks/                 # Conversation storage hook
│   ├── utils/                 # SSE streaming client, file processor, conversation exporter
│   └── components/            # Modular UI components (Sidebar, ChatView, ToolsWorkspace, etc.)
└── .env.example               # Environment variable template (no real secrets)
```

## Local Development

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and add your server-side Gemini API key:
   ```bash
   cp .env.example .env
   ```
   Edit `.env`:
   ```env
   GEMINI_API_KEY="your-real-gemini-api-key"
   # Optional: enable AI Image Generation (requires a billing-enabled Gemini API key)
   # GEMINI_IMAGE_MODEL="gemini-3.1-flash-lite-image"
   ```
   > **Security note**: Never prefix `GEMINI_API_KEY` with `VITE_` or expose it in frontend code. All Gemini calls run strictly on the server.

3. **Start the development server** (runs Express + Vite on port `3000`):
   ```bash
   npm run dev
   ```

4. **Type-check and build for production**:
   ```bash
   npm run lint
   npm run build
   ```

## Production Deployment

### Option 1: Node.js / Docker / Cloud Run
```bash
npm install
npm run build
NODE_ENV=production npm start
```
Set `GEMINI_API_KEY` (and optionally `GEMINI_IMAGE_MODEL`) in your hosting provider's environment variables.

### Option 2: Netlify (GitHub Integration)
This repository includes `netlify.toml` and `netlify/functions/api.ts`.
1. Push this repository to GitHub.
2. In Netlify, choose **Add new site > Import an existing project** and connect your GitHub repo.
3. Netlify automatically detects `netlify.toml`:
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Functions directory: `netlify/functions`
4. Go to **Site configuration > Environment variables** and add:
   - `GEMINI_API_KEY` = your Google Gemini API key
   - `GEMINI_IMAGE_MODEL` *(optional)* = `gemini-3.1-flash-lite-image` or `gemini-nano-banana-3`
5. Deploy the site.

### Option 3: Cloudflare Pages (GitHub Integration)
This repository includes `functions/api/[[path]].ts` for Cloudflare Pages Functions.
1. Push this repository to GitHub.
2. In the Cloudflare dashboard, go to **Workers & Pages > Create > Pages > Connect to Git**.
3. Configure build settings:
   - Build command: `npm run build`
   - Build output directory: `dist`
4. Under **Settings > Environment variables** (Production & Preview), add:
   - `GEMINI_API_KEY` = your Google Gemini API key
   - `GEMINI_IMAGE_MODEL` *(optional)* = `gemini-3.1-flash-lite-image` or `gemini-nano-banana-3`
5. Deploy.
