import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";
import assert from "node:assert/strict";

describe("browser app source", () => {
  it("does not shadow the global state object inside the duration hint renderer", async () => {
    const source = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
    const match = source.match(/function updateVideoDurationHint\(\) \{[\s\S]*?\n\}/);

    assert.ok(match, "updateVideoDurationHint should exist");
    assert.doesNotMatch(match[0], /\b(?:let|const|var)\s+state\b/);
  });

  it("supports preset and custom video durations", async () => {
    const source = await readFile(new URL("../public/index.html", import.meta.url), "utf8");

    assert.match(source, /<input[^>]+id="duration"[^>]+type="number"/);
    assert.match(source, /<datalist id="durationPresetOptions">/);

    for (const seconds of [5, 6, 8, 10, 15, 20, 25, 30, 36, 48, 60, 90]) {
      assert.match(source, new RegExp(`<option value="${seconds}">${seconds} 秒</option>`));
    }
  });

  it("offers Zhipu CogVideoX-Flash as a real video model preset", async () => {
    const source = await readFile(new URL("../public/app.js", import.meta.url), "utf8");

    assert.match(source, /id:\s*"zhipu-video"/);
    assert.match(source, /name:\s*"智谱 CogVideoX"/);
    assert.match(source, /baseUrl:\s*"https:\/\/open\.bigmodel\.cn\/api\/paas\/v4"/);
    assert.match(source, /modelId:\s*"cogvideox-flash"/);
    assert.match(source, /CogVideoX-Flash/);
    assert.match(source, /5\/10 秒/);
  });

  it("wires the async job drawer UI and API endpoints", async () => {
    const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
    const app = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
    const server = await readFile(new URL("../server.mjs", import.meta.url), "utf8");

    assert.match(html, /id="taskDrawerButton"/);
    assert.match(html, /id="taskDrawer"/);
    assert.match(html, /id="taskDrawerList"/);
    assert.match(html, /id="taskDrawerRefreshButton"/);
    assert.match(app, /fetch\("\/api\/jobs"/);
    assert.match(app, /function renderTaskList/);
    assert.match(app, /function openTaskDrawer/);
    assert.match(server, /url\.pathname === "\/api\/jobs"/);
    assert.match(server, /createJobStore/);
  });

  it("loads persisted job history during initial page setup", async () => {
    const source = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
    const initMatch = source.match(/function init\(\) \{([\s\S]*?)\n\}/);
    const generateMatch = source.match(/async function generate\(\) \{([\s\S]*?)\n\}/);

    assert.ok(initMatch, "init should exist");
    assert.match(initMatch[1], /loadJobs\(\{\s*startPolling: true/);

    assert.ok(generateMatch, "generate should exist");
    assert.match(generateMatch[1], /\bstartJobPolling\(/);
  });

  it("falls back to the legacy generate endpoint when the async jobs route is missing", async () => {
    const source = await readFile(new URL("../public/app.js", import.meta.url), "utf8");

    assert.match(source, /async function createGenerationJob/);
    assert.match(source, /async function createLegacyGeneration/);
    assert.match(source, /jobsResponse\.status === 404/);
    assert.match(source, /fetch\("\/api\/generate"/);
    assert.match(source, /generation\.type === "legacy"/);
  });

  it("does not post to the jobs endpoint before the job API has been confirmed", async () => {
    const source = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
    const generateMatch = source.match(/async function generate\(\) \{([\s\S]*?)\n\}/);

    assert.match(source, /jobsApiAvailable: false/);
    assert.ok(generateMatch, "generate should exist");
    assert.match(generateMatch[1], /state\.jobsApiAvailable\s*\?\s*await createGenerationJob\(payload\)\s*:\s*await createLegacyGeneration\(payload\)/);
    assert.match(source, /state\.jobsApiAvailable = true/);
  });

  it("renders task history with model names, elapsed time, previews, and downloads", async () => {
    const source = await readFile(new URL("../public/app.js", import.meta.url), "utf8");

    assert.match(source, /getJobModelLines/);
    assert.match(source, /formatElapsedTime/);
    assert.match(source, /generationElapsedMs/);
    assert.match(source, /mainModelId/);
    assert.match(source, /audioModelId/);
    assert.match(source, /videoModelId/);
    assert.match(source, /<video class="task-preview"/);
    assert.match(source, /job\.downloadUrl \|\| job\.publicUrl \|\| videoUrl/);
    assert.match(source, /下载视频/);
  });

  it("renders compact task rows with collapsible details", async () => {
    const app = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
    const styles = await readFile(new URL("../public/styles.css", import.meta.url), "utf8");

    assert.match(app, /class="task-card-row"/);
    assert.match(app, /data-action="toggle-job-detail"/);
    assert.match(app, /aria-expanded="\$\{String\(isExpanded\)\}"/);
    assert.match(app, /class="task-detail-panel"/);
    assert.match(app, /function renderTaskDetail/);
    assert.match(app, /function getJobPromptText/);
    assert.match(app, /function getJobStoryboardJson/);
    assert.match(app, /提示词/);
    assert.match(app, /分镜 JSON/);
    assert.match(styles, /\.task-card-row\s*\{[\s\S]*?max-height:\s*72px;/);
    assert.match(styles, /\.task-drawer \.drawer-task-list\s*\{[\s\S]*?align-items:\s*start;/);
    assert.match(styles, /\.task-drawer \.drawer-task-list\s*\{[\s\S]*?align-content:\s*start;/);
    assert.match(styles, /\.task-card\s*\{[\s\S]*?align-self:\s*start;/);
  });

  it("widens the task drawer and exposes truncated row text through hover titles", async () => {
    const app = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
    const styles = await readFile(new URL("../public/styles.css", import.meta.url), "utf8");

    assert.match(styles, /\.task-drawer\s*\{[\s\S]*?width:\s*min\(720px,\s*calc\(100vw - 32px\)\);/);
    assert.match(styles, /@media \(max-width: 720px\)[\s\S]*?\.task-drawer\s*\{[\s\S]*?width:\s*100%;/);
    assert.match(app, /const jobTitle = job\.title \|\| "视频生成任务";/);
    assert.match(app, /const jobSubtitle = `\$\{formatDateTime\(job\.createdAt\)\} · \$\{job\.videoType \|\| "auto"\}`;/);
    assert.match(app, /<strong title="\$\{escapeAttribute\(jobTitle\)\}">/);
    assert.match(app, /<span title="\$\{escapeAttribute\(jobSubtitle\)\}">/);
    assert.match(app, /<span title="\$\{escapeAttribute\(durationLabel\)\}">/);
    assert.match(app, /<span title="\$\{escapeAttribute\(elapsedLabel\)\}">/);
    assert.match(app, /<span title="\$\{escapeAttribute\(videoModel\)\}">/);
  });

  it("keeps generated results inside the task drawer instead of the main page", async () => {
    const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
    const app = await readFile(new URL("../public/app.js", import.meta.url), "utf8");

    assert.doesNotMatch(html, /<section class="panel preview"/);
    assert.doesNotMatch(html, /id="preview-title"/);
    assert.doesNotMatch(html, /id="emptyState"/);
    assert.doesNotMatch(html, /id="result"/);
    assert.doesNotMatch(html, /id="videoPlayer"/);
    assert.doesNotMatch(html, /id="downloadVideoLink"/);
    assert.doesNotMatch(app, /function renderResult/);
    assert.doesNotMatch(app, /document\.querySelector\("#result"\)/);
    assert.match(app, /function createLegacyJobCard/);
  });

  it("places the model workflow on the right side of the workspace", async () => {
    const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
    const composerMatch = html.match(/<section class="panel composer"[\s\S]*?<\/section>/);

    assert.match(html, /<aside class="panel model-panel"/);
    assert.match(html, /id="model-workflow-title"/);
    assert.ok(composerMatch, "composer section should exist");
    assert.doesNotMatch(composerMatch[0], /model-workflow/);
  });

  it("returns the full persisted job history unless a limit is explicitly requested", async () => {
    const server = await readFile(new URL("../server.mjs", import.meta.url), "utf8");
    const store = await readFile(new URL("../lib/jobStore.mjs", import.meta.url), "utf8");

    assert.match(server, /url\.searchParams\.get\("limit"\)/);
    assert.match(server, /jobStore\.listJobs\(jobsLimit\)/);
    assert.match(store, /listJobs\(limit = 0\)/);
    assert.match(store, /if \(normalizedLimit > 0\)/);
  });

  it("keeps the development backend fresh by default", async () => {
    const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
    const server = await readFile(new URL("../server.mjs", import.meta.url), "utf8");

    assert.match(pkg.scripts.dev, /--watch/);
    assert.match(server, /url\.pathname === "\/api\/version"/);
    assert.match(server, /backendVersion/);
    assert.match(server, /serverStartedAt/);
    assert.doesNotMatch(server, /server\.listen\(port,\s*"127\.0\.0\.1"/);
  });

  it("serves the cool Vue app as a separate route while keeping the classic entry", async () => {
    const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
    const server = await readFile(new URL("../server.mjs", import.meta.url), "utf8");

    assert.match(pkg.scripts["build:cool"], /--prefix cool-src run build/);
    assert.match(pkg.scripts["check:cool"], /--prefix cool-src run check/);
    assert.match(pkg.scripts.check, /npm run check:cool/);
    assert.match(server, /function getStaticPathname/);
    assert.match(server, /pathname === "\/cool"/);
    assert.match(server, /pathname === "\/"/);
    assert.match(server, /"\/cool\/index\.html"/);
    assert.match(server, /"\/index\.html"/);
  });

  it("declares the cool command-center Vue app and reuses existing local APIs", async () => {
    const html = await readFile(new URL("../cool-src/index.html", import.meta.url), "utf8");
    const app = await readFile(new URL("../cool-src/src/App.vue", import.meta.url), "utf8");
    const api = await readFile(new URL("../cool-src/src/api/videoStudioApi.ts", import.meta.url), "utf8");
    const modelSlots = await readFile(new URL("../cool-src/src/state/modelSlots.ts", import.meta.url), "utf8");
    const styles = await readFile(new URL("../cool-src/src/styles/cool.css", import.meta.url), "utf8");

    assert.match(html, /<div id="app"><\/div>/);
    assert.match(app, /视频生成指挥舱/);
    assert.match(app, /href="\/"/);
    assert.match(api, /fetch\("\/api\/jobs"/);
    assert.match(api, /fetch\("\/api\/test-model"/);
    assert.match(modelSlots, /hyperframes\.videoStudio\.modelSlots\.v1/);
    assert.match(styles, /#42b883/);
    assert.match(styles, /prefers-reduced-motion/);
    assert.match(styles, /\.cool-command-grid/);
  });

  it("keeps cool task drawer rows compact and readable", async () => {
    const taskCenter = await readFile(new URL("../cool-src/src/components/TaskCenter.vue", import.meta.url), "utf8");
    const styles = await readFile(new URL("../cool-src/src/styles/cool.css", import.meta.url), "utf8");

    assert.match(taskCenter, /function rowSummary/);
    assert.match(taskCenter, /class="cool-task-row__summary"/);
    assert.match(taskCenter, /:title="rowSummary\(job\)"/);
    assert.match(taskCenter, /class="cool-status-badge"/);
    assert.doesNotMatch(taskCenter, /cool-row-pill/);
    assert.doesNotMatch(taskCenter, /cool-task-row__meta/);
    assert.match(styles, /\.cool-task-drawer\s*\{[\s\S]*?width:\s*min\(1180px,\s*calc\(100vw - 36px\)\);/);
    assert.match(styles, /\.cool-task-row\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)\s*auto\s*auto;/);
    assert.match(styles, /\.cool-task-row\s*\{[\s\S]*?grid-template-areas:\s*"main status action";/);
    assert.match(styles, /\.cool-task-row\s*\{[\s\S]*?width:\s*100%;/);
    assert.match(styles, /\.cool-task-row\s*\{[\s\S]*?min-width:\s*0;/);
    assert.match(styles, /\.cool-task-row\s*\{[\s\S]*?overflow:\s*hidden;/);
    assert.match(styles, /\.cool-task-row__summary\s*\{[\s\S]*?font-size:\s*13px;/);
    assert.match(styles, /\.cool-status-badge\s*\{[\s\S]*?grid-area:\s*status;/);
    assert.match(styles, /\.cool-detail-button\s*\{[\s\S]*?grid-area:\s*action;/);
  });
});
