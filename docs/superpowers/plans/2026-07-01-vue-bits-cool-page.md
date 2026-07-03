# Vue Bits Cool Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a separate `/cool/` Vue + Vite command-center page inspired by Vue Bits while preserving the existing classic page at `/`.

**Architecture:** Keep the current Node server and API routes. Add an isolated Vue sub-application in `cool-src/` that builds into `public/cool/`, and add static routing so `/cool/` serves that build. The cool page uses the same `/api/jobs` and `/api/test-model` endpoints and the same browser localStorage key for model-slot settings.

**Tech Stack:** Node static server, Vue 3, Vite, TypeScript, CSS custom properties, native fetch, existing SQLite-backed job API.

---

## Files

- Modify: `package.json` for cool build/check scripts.
- Modify: `server.mjs` to map `/cool` and `/cool/` to `public/cool/index.html`.
- Modify: `test/appSource.test.mjs` for source-level regression tests.
- Create: `cool-src/package.json`.
- Create: `cool-src/index.html`.
- Create: `cool-src/tsconfig.json`.
- Create: `cool-src/vite.config.ts`.
- Create: `cool-src/src/main.ts`.
- Create: `cool-src/src/App.vue`.
- Create: `cool-src/src/api/videoStudioApi.ts`.
- Create: `cool-src/src/models/modelCatalog.ts`.
- Create: `cool-src/src/state/modelSlots.ts`.
- Create: `cool-src/src/components/CoolShell.vue`.
- Create: `cool-src/src/components/PromptComposer.vue`.
- Create: `cool-src/src/components/ModelConsole.vue`.
- Create: `cool-src/src/components/TaskCenter.vue`.
- Create: `cool-src/src/components/effects/AuroraField.vue`.
- Create: `cool-src/src/styles/cool.css`.
- Build output: `public/cool/`.

## Tasks

### Task 1: Lock Route And Source Expectations

- [x] **Step 1: Write failing tests**

Tests added to `test/appSource.test.mjs` assert:

- root scripts contain `build:cool` and `check:cool`;
- `server.mjs` maps `/cool` and `/cool/`;
- `cool-src/index.html` and Vue source files exist;
- cool source calls `/api/jobs` and `/api/test-model`;
- cool source keeps the classic link to `/`;
- cool CSS contains `#42b883`, reduced-motion support, and `.cool-command-grid`.

- [x] **Step 2: Run test and verify expected failure**

Run:

```bash
node --test test/appSource.test.mjs
```

Expected:

- FAIL because cool scripts are missing.
- FAIL because `cool-src/index.html` does not exist.

### Task 2: Add Cool App Tooling

- [ ] **Step 1: Create the Vue + Vite sub-app manifest**

Create `cool-src/package.json` with scripts:

```json
{
  "name": "hyperframes-video-studio-cool",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite --host 127.0.0.1 --port 3202",
    "build": "vite build",
    "check": "vue-tsc --noEmit && vite build"
  },
  "dependencies": {
    "@vitejs/plugin-vue": "^6.0.1",
    "typescript": "^5.8.3",
    "vite": "^7.0.0",
    "vue": "^3.5.0",
    "vue-tsc": "^3.0.0"
  },
  "devDependencies": {}
}
```

- [ ] **Step 2: Create Vite config**

Create `cool-src/vite.config.ts` with:

```ts
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  base: "/cool/",
  plugins: [vue()],
  build: {
    outDir: "../public/cool",
    emptyOutDir: true
  }
});
```

- [ ] **Step 3: Create TypeScript config**

Create `cool-src/tsconfig.json` with Vue SFC and DOM support.

- [ ] **Step 4: Install dependencies**

Run:

```bash
npm --prefix cool-src install
```

Expected: `cool-src/node_modules` and `cool-src/package-lock.json` are created.

### Task 3: Wire Root Scripts And Static Routing

- [ ] **Step 1: Add root scripts**

Modify root `package.json`:

- `build:cool`: `npm --prefix cool-src run build`
- `check:cool`: `npm --prefix cool-src run check`
- `check`: include `npm run check:cool` before existing Node checks.

- [ ] **Step 2: Route `/cool` and slash directories**

Modify `server.mjs` to use:

```js
function getStaticPathname(pathname) {
  if (pathname === "/") return "/index.html";
  if (pathname === "/cool") return "/cool/index.html";
  if (pathname.endsWith("/")) return `${pathname}index.html`;
  return pathname;
}
```

Then call it inside `serveStatic`.

- [ ] **Step 3: Run source test**

Run:

```bash
node --test test/appSource.test.mjs
```

Expected: route/script assertions pass once cool source exists.

### Task 4: Implement Shared API And Model Slot State

- [ ] **Step 1: Create API module**

Create `cool-src/src/api/videoStudioApi.ts` with typed functions:

- `listJobs()`
- `createGenerationJob(payload)`
- `testModelSlot(slotId, slot)`

Use `fetch("/api/jobs")`, `fetch("/api/jobs", { method: "POST" })`, and `fetch("/api/test-model", { method: "POST" })`.

- [ ] **Step 2: Create model catalog**

Create `cool-src/src/models/modelCatalog.ts` with the same main/audio/video preset structure as the classic app.

- [ ] **Step 3: Create localStorage state helpers**

Create `cool-src/src/state/modelSlots.ts` using key `hyperframes.videoStudio.modelSlots.v1`, with:

- `loadModelSlots()`
- `saveModelSlots(slots)`
- `normalizeSlot(slotId, slot)`
- `createDefaultSlots()`

### Task 5: Implement Vue Command Center

- [ ] **Step 1: Create app entry**

Create `cool-src/index.html`, `cool-src/src/main.ts`, and mount `App.vue`.

- [ ] **Step 2: Create layout components**

Create:

- `CoolShell.vue` for topbar, animated background, and classic mode link.
- `PromptComposer.vue` for prompt, type, duration, tone, enhance toggle, and generate action.
- `ModelConsole.vue` for model slot tabs/cards, current model fields, and test action.
- `TaskCenter.vue` for async job history, preview, download, and detail expansion.
- `AuroraField.vue` for the restrained Vue Bits-inspired background.

- [ ] **Step 3: Create app orchestration**

Implement `App.vue` with:

- model-slot state;
- prompt state;
- `loadJobs`;
- `generate`;
- `testModel`;
- polling while jobs are queued or running;
- status message updates.

### Task 6: Style The Cool Page

- [ ] **Step 1: Create `cool.css` tokens**

Use dark surfaces, `#42b883` primary glow, cyan/violet accents, and readable input colors.

- [ ] **Step 2: Style the command grid**

Include `.cool-command-grid`, glass panels, spotlight hover, and responsive stacked layout.

- [ ] **Step 3: Add motion safety**

Add `@media (prefers-reduced-motion: reduce)` to disable ambient animations and transitions.

### Task 7: Build And Verify

- [ ] **Step 1: Build cool app**

Run:

```bash
npm --prefix cool-src run build
```

Expected: `public/cool/index.html` and `public/cool/assets/*` exist.

- [ ] **Step 2: Run full check**

Run:

```bash
npm run check
```

Expected: all Node checks, Vue checks, Vite build, and tests pass.

- [ ] **Step 3: Verify running server**

Run:

```bash
curl -sS http://127.0.0.1:3102/api/version
curl -I http://127.0.0.1:3102/cool/
```

Expected: API version returns JSON; `/cool/` returns `200`.

- [ ] **Step 4: Browser verify**

Open `/cool/` in the in-app browser and verify:

- no horizontal overflow on desktop;
- no horizontal overflow on narrow viewport;
- classic link goes to `/`;
- task drawer opens;
- at least one job row renders when history exists.

## Self-Review

- Spec coverage: all scope items have a task.
- Placeholder scan: no intentionally unresolved placeholders.
- Type consistency: model slot, API, and job terms match the existing app fields.
- Risk: Vue Bits is treated as visual reference with local effects, not as an external runtime package, so implementation stays maintainable and avoids copying bundled site internals.
