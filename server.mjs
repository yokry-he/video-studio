import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { attachNarrationAudio } from "./lib/audioGenerator.mjs";
import { getProviders, generateStoryboardWithMainModel } from "./lib/modelProviders.mjs";
import { testModelSlot } from "./lib/modelTester.mjs";
import { generateExternalVideo } from "./lib/videoGenerator.mjs";
import { writeHyperframesProject } from "./lib/hyperframesCompiler.mjs";
import { createJobStore } from "./lib/jobStore.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "public");
const generatedDir = path.join(__dirname, "generated");
const dataDir = path.join(__dirname, "data");
const outputsDir = path.resolve(__dirname, "..", "..", "outputs");
const hyperframesBin = path.resolve(__dirname, "..", "my-video", "node_modules", ".bin", "hyperframes");
const port = Number(process.env.PORT || 3102);
const backendVersion = "video-studio-task-drawer-v3";
const serverStartedAt = new Date().toISOString();
const jobStore = createJobStore(path.join(dataDir, "video-studio.db"));
const activeJobs = new Set();

markInterruptedJobs();

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || "/", `http://${request.headers.host}`);

    if (request.method === "GET" && url.pathname === "/api/version") {
      return sendJson(response, {
        backendVersion,
        serverStartedAt,
        features: ["async-jobs", "model-testing", "external-video", "hyperframes-render"]
      });
    }

    if (request.method === "GET" && url.pathname === "/api/providers") {
      return sendJson(response, { providers: getProviders() });
    }

    if (request.method === "POST" && url.pathname === "/api/generate") {
      const body = await readJson(request);
      const result = await generateVideo(body);
      return sendJson(response, result);
    }

    if (request.method === "GET" && url.pathname === "/api/jobs") {
      const jobsLimit = Number(url.searchParams.get("limit") || 0);
      return sendJson(response, { jobs: jobStore.listJobs(jobsLimit) });
    }

    if (request.method === "POST" && url.pathname === "/api/jobs") {
      const body = await readJson(request);
      const job = jobStore.createJob(body);
      startJob(job.id, body);
      return sendJson(response, { job: jobStore.getJob(job.id) }, 202);
    }

    const jobMatch = url.pathname.match(/^\/api\/jobs\/([^/]+)$/);
    if (request.method === "GET" && jobMatch) {
      const job = jobStore.getJob(jobMatch[1]);
      return job ? sendJson(response, { job }) : sendJson(response, { error: "任务不存在" }, 404);
    }

    if (request.method === "POST" && url.pathname === "/api/test-model") {
      const body = await readJson(request);
      const testResult = await testModelSlot(body.slotId, body.slot);
      return sendJson(response, testResult, testResult.ok ? 200 : 422);
    }

    if (request.method === "POST" && url.pathname === "/api/render") {
      const body = await readJson(request);
      const renderResult = await renderProject(body);
      return sendJson(response, renderResult);
    }

    if (request.method === "GET" && url.pathname.startsWith("/outputs/")) {
      return serveOutputFile(url.pathname, response);
    }

    return serveStatic(url.pathname, response);
  } catch (error) {
    sendJson(response, { error: error.message || "Unknown error" }, 500);
  }
});

server.listen(port, () => {
  console.log(`HyperFrames Video Studio running at http://localhost:${port}`);
});

function markInterruptedJobs() {
  const interruptedAt = new Date().toISOString();
  for (const job of jobStore.listJobs(200)) {
    if (!["queued", "running"].includes(job.status)) continue;
    jobStore.updateJob(job.id, {
      status: "failed",
      progressMessage: "服务重启，后台任务已中断。",
      errorMessage: "服务重启后无法继续轮询未完成的视频任务，请重新生成。",
      completedAt: interruptedAt
    });
  }
}

function startJob(jobId, body) {
  if (activeJobs.has(jobId)) return;
  activeJobs.add(jobId);

  setTimeout(async () => {
    const startedAt = new Date().toISOString();
    jobStore.updateJob(jobId, {
      status: "running",
      startedAt,
      progressMessage: "正在生成分镜和任务素材。"
    });

    try {
      const result = await generateVideo(body, (patch) => {
        jobStore.updateJob(jobId, patch);
      });
      const completedAt = new Date().toISOString();
      const video = result.video || {};
      jobStore.updateJob(jobId, {
        status: "succeeded",
        title: result.storyboard?.title || "视频生成任务",
        mode: result.mode || "",
        progressMessage: "视频已生成，可以查看或下载。",
        outputFile: video.outputFile || "",
        publicUrl: video.publicUrl || "",
        downloadUrl: video.downloadUrl || video.publicUrl || "",
        errorMessage: "",
        storyboard: result.storyboard || null,
        result,
        completedAt
      });
    } catch (error) {
      jobStore.updateJob(jobId, {
        status: "failed",
        progressMessage: "任务执行失败。",
        errorMessage: error.message || "生成失败",
        completedAt: new Date().toISOString()
      });
    } finally {
      activeJobs.delete(jobId);
    }
  }, 0);
}

async function generateVideo(body, onProgress = () => {}) {
  onProgress({
    progressMessage: body.enhancePrompt ? "正在优化提示词并生成分镜。" : "正在生成分镜。"
  });
  const storyboard = await generateStoryboardWithMainModel(body);
  onProgress({
    title: storyboard.title,
    storyboard,
    progressMessage: "分镜已生成，正在准备视频输出。"
  });
  const externalVideo = await generateExternalVideo(storyboard, body.modelConfig, outputsDir, { onProgress });

  if (externalVideo) {
    storyboard.videoIntegration = {
      ...storyboard.videoIntegration,
      used: true,
      provider: externalVideo.provider,
      modelId: externalVideo.modelId,
      taskId: externalVideo.taskId
    };
    storyboard.modelCalls = {
      ...(storyboard.modelCalls || {}),
      video: {
        used: true,
        provider: externalVideo.provider,
        modelId: externalVideo.modelId,
        taskId: externalVideo.taskId
      }
    };
    return {
      mode: "external-video",
      storyboard,
      projectDir: "",
      previewFile: "",
      storyboardFile: "",
      video: externalVideo
    };
  }

  onProgress({
    progressMessage: "正在生成旁白音频并编译 HyperFrames 工程。"
  });
  const audioResult = await attachNarrationAudio(storyboard, body.modelConfig);
  const projectDir = await writeHyperframesProject(audioResult.storyboard, generatedDir, {
    audioAssets: audioResult.audioAssets
  });
  onProgress({
    storyboard: audioResult.storyboard,
    progressMessage: "正在渲染本地 MP4。"
  });
  const renderResult = await renderProject({
    projectDir,
    title: audioResult.storyboard.title,
    quality: body.renderQuality || "draft"
  });

  return {
    mode: "hyperframes",
    storyboard: audioResult.storyboard,
    projectDir,
    previewFile: path.join(projectDir, "index.html"),
    storyboardFile: path.join(projectDir, "storyboard.json"),
    video: {
      kind: "hyperframes",
      outputFile: renderResult.outputFile,
      publicUrl: renderResult.publicUrl,
      downloadUrl: renderResult.downloadUrl,
      quality: renderResult.quality
    }
  };
}

async function serveStatic(pathname, response) {
  const cleanPath = getStaticPathname(pathname);
  const filePath = path.join(publicDir, cleanPath);

  if (!filePath.startsWith(publicDir)) {
    return sendText(response, "Forbidden", 403, "text/plain");
  }

  try {
    const content = await readFile(filePath);
    const contentType = getContentType(filePath);
    sendBuffer(response, content, 200, contentType);
  } catch {
    sendText(response, "Not found", 404, "text/plain");
  }
}

function getStaticPathname(pathname) {
  if (pathname === "/") return "/index.html";
  if (pathname === "/cool") return "/cool/index.html";
  if (pathname.endsWith("/")) return `${pathname}index.html`;
  return pathname;
}

async function serveOutputFile(pathname, response) {
  const filename = decodeURIComponent(pathname.replace(/^\/outputs\/+/, ""));
  const filePath = path.join(outputsDir, filename);

  if (!filePath.startsWith(outputsDir)) {
    return sendText(response, "Forbidden", 403, "text/plain");
  }

  try {
    const content = await readFile(filePath);
    sendBuffer(response, content, 200, getContentType(filePath));
  } catch {
    sendText(response, "not found", 404, "text/plain");
  }
}

async function renderProject(body) {
  const projectDir = path.resolve(String(body.projectDir || ""));
  const relativeProject = path.relative(generatedDir, projectDir);
  const quality = ["draft", "standard", "high"].includes(body.quality) ? body.quality : "draft";

  if (!relativeProject || relativeProject.startsWith("..") || path.isAbsolute(relativeProject)) {
    throw new Error("只能渲染 Video Studio 生成目录里的项目");
  }

  await mkdir(outputsDir, { recursive: true });
  const outputFile = path.join(outputsDir, `${createRenderSlug(body.title || path.basename(projectDir))}.mp4`);
  const args = ["render", "--output", outputFile, "--quality", quality, projectDir];
  const { stdout, stderr } = await runCommand(hyperframesBin, args, {
    cwd: path.resolve(__dirname, "..", "..")
  });

  return {
    outputFile,
    publicUrl: `/outputs/${encodeURIComponent(path.basename(outputFile))}`,
    downloadUrl: `/outputs/${encodeURIComponent(path.basename(outputFile))}`,
    quality,
    stdout,
    stderr
  };
}

function runCommand(command, args, options) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      ...options,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    const timeout = setTimeout(() => {
      child.kill("SIGTERM");
      reject(new Error("渲染超时，请尝试 draft 质量或缩短时长"));
    }, 8 * 60 * 1000);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timeout);
      if (code === 0) {
        resolve({ stdout, stderr });
        return;
      }
      reject(new Error(stderr || stdout || `渲染失败，退出码 ${code}`));
    });
  });
}

function createRenderSlug(value) {
  const cleaned = String(value || "video")
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `${cleaned || "video"}-${Date.now().toString(36)}`;
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let data = "";
    request.on("data", (chunk) => {
      data += chunk;
      if (data.length > 1_000_000) {
        reject(new Error("Request body is too large"));
        request.destroy();
      }
    });
    request.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    request.on("error", reject);
  });
}

function sendJson(response, payload, status = 200) {
  sendText(response, JSON.stringify(payload, null, 2), status, "application/json; charset=utf-8");
}

function sendText(response, text, status = 200, contentType = "text/plain; charset=utf-8") {
  response.writeHead(status, {
    "Content-Type": contentType,
    "Cache-Control": "no-store"
  });
  response.end(text);
}

function sendBuffer(response, content, status, contentType) {
  response.writeHead(status, {
    "Content-Type": contentType,
    "Cache-Control": "no-store"
  });
  response.end(content);
}

function getContentType(filePath) {
  const extension = path.extname(filePath);
  if (extension === ".html") return "text/html; charset=utf-8";
  if (extension === ".css") return "text/css; charset=utf-8";
  if (extension === ".js") return "text/javascript; charset=utf-8";
  if (extension === ".json") return "application/json; charset=utf-8";
  if (extension === ".svg") return "image/svg+xml";
  if (extension === ".mp4") return "video/mp4";
  if (extension === ".webm") return "video/webm";
  if (extension === ".mov") return "video/quicktime";
  return "application/octet-stream";
}
