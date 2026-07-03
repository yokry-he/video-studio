# Vue Bits Cool Page Design

## Goal

Add a second, visually intense Video Studio experience at `/cool/` while preserving the current fresh, cute, light-themed page and its code path as the default `/` experience.

## Current State

The app is a local Node server that serves static files from `public/` and exposes generation APIs:

- `GET /api/version`
- `GET /api/jobs`
- `POST /api/jobs`
- `POST /api/test-model`
- `GET /outputs/<file>`

The existing page is implemented by:

- `public/index.html`
- `public/app.js`
- `public/styles.css`

Those files already contain stable model-slot maintenance, async job creation, task drawer history, video preview, and download behavior. They must remain the classic experience and should not be migrated to Vue as part of this feature.

## Reference Direction

The Vue Bits site presents itself as an open-source collection of animated, interactive, customizable Vue UI components. The observed resource bundle includes component families such as ShinyText, Dock, SpotlightCard, GlassSurface, MagicBento, GradientText, DecryptedText, Aurora, Beams, Particles, PixelTrail, ClickSpark, GlareHover, StarBorder, CardNav, PillNav, GooeyNav, AnimatedList, and Stepper.

The visual direction for this feature should borrow the Vue Bits feel rather than clone the site exactly:

- Dark background
- Vue-green primary glow around `#42b883`
- Cyan and violet secondary energy accents
- Glass panels and spotlight cards
- Animated but controlled background
- Command-center style layout
- Strong respect for input readability and reduced motion

## Scope

Build an independent Vue + Vite sub-application under `cool-src/` and serve its build output from `public/cool/`.

The cool page must:

- Load at `/cool/`.
- Include a navigation path back to `/`.
- Use the same backend API routes as the classic page.
- Keep API keys in browser localStorage, matching the local-only security posture of the classic page.
- Support the same three model slots: main model, audio model, video model.
- Support generating jobs through `/api/jobs`.
- Show persisted job history from `/api/jobs`.
- Show model names, status, elapsed time, provider task ID when present, video preview, and download link.
- Avoid modifying the classic page behavior.

The cool page does not need to fully replace every classic page micro-interaction in the first implementation. It should provide a usable generation flow and a visually strong task center.

## Non-Goals

- Do not migrate the classic page to Vue.
- Do not replace the existing Node server with a Vite dev server.
- Do not change database schema.
- Do not change existing generation API payload semantics unless a compatibility gap is discovered.
- Do not make `/cool/` the default route yet.
- Do not add account login, cloud sync, payment, or deployment concerns.

## Architecture

The Node server remains the single local backend. It will serve:

- `/` from `public/index.html`
- `/cool/` from `public/cool/index.html`
- `/cool/assets/*` from `public/cool/assets/*`
- Existing API and output routes unchanged

The Vue sub-app will live in `cool-src/` and build to `public/cool/`. It will have its own package metadata and build script so dependencies remain isolated from the classic static app. The root `package.json` can expose convenience scripts for building and checking the cool app.

## Frontend Modules

The Vue app should be split by responsibility:

- `cool-src/src/main.ts`: create and mount Vue app.
- `cool-src/src/App.vue`: page composition and top-level state.
- `cool-src/src/api/videoStudioApi.ts`: typed wrappers around existing local API routes.
- `cool-src/src/models/modelCatalog.ts`: preset provider data for the three model slots.
- `cool-src/src/state/modelSlots.ts`: localStorage load/save and normalization for model slots.
- `cool-src/src/components/CoolShell.vue`: dark command-center shell and navigation.
- `cool-src/src/components/PromptComposer.vue`: prompt, enhance toggle, video type, duration, tone, generate action.
- `cool-src/src/components/ModelConsole.vue`: three model slots, preset selection, API key fields, model test action.
- `cool-src/src/components/TaskCenter.vue`: persisted async jobs, status summary, preview, download, detail expansion.
- `cool-src/src/components/effects/*`: small local Vue Bits-inspired effects used by this page.
- `cool-src/src/styles/cool.css`: tokens, layout, component styling, reduced-motion handling.

## Visual Design

The first viewport should show the product itself, not a marketing landing page. The page opens directly into a usable generation console.

Layout on desktop:

- Fixed or sticky glass topbar with `HF` mark, `视频生成指挥舱`, and a link to classic mode.
- Background layer with a restrained animated aurora or beams effect.
- Main grid:
  - Left: prompt composer.
  - Center: generation command panel and status timeline.
  - Right: model console.
- Bottom-right or right-side task center drawer for history and previews.

Layout on smaller screens:

- Collapse the grid into stacked panels.
- Keep prompt composer first.
- Move model console after prompt.
- Keep task center accessible through a fixed compact button.

Signature motion:

- Subtle beam/aurora background.
- Shiny title text on the page heading.
- Spotlight hover on model cards and job cards.
- Click spark or star border only on the primary generate button.

Accessibility:

- Inputs and buttons need visible focus states.
- Animated effects must respect `prefers-reduced-motion`.
- Text must remain readable over dark backgrounds.
- Buttons use buttons; navigation uses links.

## Data Flow

1. On app mount, load model slots from localStorage.
2. Load jobs from `GET /api/jobs`.
3. User edits prompt and model settings.
4. User clicks generate.
5. App syncs current model slots from form state.
6. App POSTs to `/api/jobs` with the same payload shape used by the classic page.
7. App opens task center and starts polling `GET /api/jobs`.
8. Completed jobs show video preview and download link from existing fields.

## Testing Strategy

Add source-level and server-level tests before implementation:

- Ensure the server maps `/cool/` to `public/cool/index.html`.
- Ensure classic files remain referenced for `/`.
- Ensure cool source includes calls to `/api/jobs` and `/api/test-model`.
- Ensure cool source includes a classic-mode link to `/`.
- Ensure root `npm run check` validates the new server and source expectations.

After implementation:

- Run `npm run check`.
- Build the cool app.
- Verify `/api/version` from the running server.
- Verify `/cool/` returns HTML.
- Browser-check desktop and narrow viewport for no horizontal overflow, readable controls, and working task drawer.

## Rollback

Because the cool page is isolated, rollback is simple:

- Remove `/cool/` route support from `server.mjs`.
- Remove `public/cool/`.
- Remove `cool-src/`.
- Remove tests that assert the cool route exists.

The classic page remains usable throughout.
