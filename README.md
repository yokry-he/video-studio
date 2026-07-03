# HyperFrames Video Studio

A local MVP for generating HyperFrames + Lottie video projects from prompts.

## Run

```bash
npm run dev
```

Open:

```text
http://localhost:3102
```

The dev server listens on all local addresses so Chrome can reach it through `localhost`, `127.0.0.1`, or `::1`.

The classic workspace remains at `/`. A separate Vue/Vite command-center skin is available at:

```text
http://localhost:3102/cool/
```

## What it does now

- Lets you maintain exactly three model slots: main model, audio model, and video model.
- Each slot has a provider dropdown. Provider presets fill provider name, base URL, and model ID automatically.
- Each slot includes a `自定义` provider for fully manual connection configuration.
- Lets the page maintain API keys and model connection data in browser `localStorage`.
- Shows the three model slots as tabs and lets you test the currently selected slot.
- Shows a product brief form when you choose product videos.
- Calls the configured main model to generate a structured storyboard when a main-model API key is available.
- Falls back to local mock storyboard generation when the main-model key is not configured.
- Optionally calls the main model first to optimize the user's raw description into a more professional video-model prompt.
- Generates Qwen/DashScope narration audio when an audio model API key is available.
- Calls Tongyi Wan text-to-video when the video slot is configured with a supported Wan T2V model.
- Calls Zhipu CogVideoX-Flash through BigModel's async video API when the video slot is configured with `智谱 CogVideoX`.
- Compiles and renders a HyperFrames MP4 only when the video slot is set to `不用视频模型`.
- Creates generation work through the async `/api/jobs` endpoint so long-running video tasks can keep processing after the page updates its UI.
- Persists all job history in the local SQLite database at `data/video-studio.db`; refreshing the page does not clear past tasks.
- Shows a fixed bottom-right task button. Clicking it opens the task drawer with queued, running, completed, and failed jobs.
- Uses a wider desktop task drawer with compact task rows: each row keeps the title, a single hoverable summary line, status, and the detail action inside a stable 72px height.
- Adds a `查看详情` action for each job. Details expand inside the drawer with video preview, download, provider task ID, model info, prompt text, and storyboard JSON in folded sections.
- Keeps generated results out of the main page; video results are reviewed from the task drawer.
- Uses a richer local cartoon fallback for anthropomorphic animal meme prompts.
- Writes generated projects to `generated/<project-id>/`.
- Writes generated MP4 outputs to `../../outputs/` and serves them from `/outputs/<file>`.

## Cool command center

The `/cool/` entry is a separate Vue 3 app under `cool-src/`. It preserves the existing backend and data model while experimenting with a Vue Bits-inspired dark command-center interface.

- `cool-src/src/App.vue` owns page state, generation submission, job polling, and model-slot persistence.
- `cool-src/src/components/PromptComposer.vue` contains the prompt, duration, type, tone, and prompt-enhancement controls.
- `cool-src/src/components/ModelConsole.vue` keeps the three model slots on the right side and uses the same provider presets as the classic page.
- `cool-src/src/components/TaskCenter.vue` renders the wider task drawer, compact hover-title rows, video preview, download link, and folded prompt/storyboard details.
- `cool-src/src/api/videoStudioApi.ts` is the browser API wrapper for `/api/jobs` and `/api/test-model`.
- `cool-src/src/state/modelSlots.ts` reads and writes `hyperframes.videoStudio.modelSlots.v1`, so model settings are shared with the classic page.
- `cool-src/src/styles/cool.css` is loaded only by `/cool/` and should not be used to style the classic page.

Run `npm run check` from this directory to type-check and build `/cool/` together with the classic app and backend checks.

## Next integration points

- Add more TTS providers and voice controls.
- Add true low-cost health checks for more video model providers.
- Add a full Wan I2V pipeline: first-frame image generation/upload, async task creation, polling, download, and HyperFrames video embedding.

## CogVideoX-Flash notes

Choose `智谱 CogVideoX` in the video-model tab, paste your BigModel API key, and keep the preset base URL as `https://open.bigmodel.cn/api/paas/v4`.
The app submits async generation requests to `/videos/generations`, polls `/async-result/{taskId}`, downloads the returned video, and stores the result in the task drawer history.
CogVideoX-Flash commonly supports 5 or 10 second single clips, so page durations over 5 seconds are submitted as 10 seconds for this provider.

## API key note

API keys entered in the page are stored only in the current browser's `localStorage`.
They are not read from backend environment variables.
When you generate a video, the raw key values are sent transiently to the local `/api/jobs` server route so it can call the configured model providers, poll video tasks, and save audio or video files.
Generated storyboard JSON only records whether a key exists through `apiKeySet`.
Raw key values are not written to generated `storyboard.json`, `index.html`, `meta.json`, or the local jobs database.
This is convenient for a local tool, but it is not safe for public deployment.
