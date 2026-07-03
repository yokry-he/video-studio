import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const wanCreatePath = "/api/v1/services/aigc/video-generation/video-synthesis";
const wanTaskPath = "/api/v1/tasks";
const zhipuVideoCreatePath = "/videos/generations";
const zhipuAsyncResultPath = "/async-result";

export async function generateExternalVideo(storyboard, modelConfig = {}, outputsDir, options = {}) {
  const videoSlot = modelConfig.video && typeof modelConfig.video === "object" ? modelConfig.video : {};

  if (isLocalVideoSlot(videoSlot)) return null;
  if (isWanImageToVideo(videoSlot)) {
    throw new Error("当前选择的是 Wan 图生视频模型，需要首帧图片或参考图。请改用 wan2.7-t2v 这类文生视频模型。");
  }
  if (isZhipuCogVideo(videoSlot)) {
    return await generateZhipuCogVideo(storyboard, videoSlot, outputsDir, options);
  }
  if (!isWanTextToVideo(videoSlot)) {
    throw new Error(`${videoSlot.vendorName || "当前视频模型"} 尚未接入真实视频生成。请先使用“通义万相 / Wan”文生视频，或选择“不用视频模型”走本地 HyperFrames。`);
  }

  return await generateWanTextToVideo(storyboard, videoSlot, outputsDir, options);
}

function isLocalVideoSlot(slot) {
  return slot.vendorId === "none" || slot.modelId === "hyperframes-lottie";
}

function isWanTextToVideo(slot) {
  const value = `${slot.vendorId || ""} ${slot.vendorName || ""} ${slot.baseUrl || ""} ${slot.modelId || ""}`.toLowerCase();
  return (value.includes("wan") || value.includes("万相") || value.includes("dashscope"))
    && value.includes("t2v")
    && !value.includes("i2v");
}

function isWanImageToVideo(slot) {
  const value = `${slot.vendorId || ""} ${slot.vendorName || ""} ${slot.modelId || ""}`.toLowerCase();
  return (value.includes("wan") || value.includes("万相")) && value.includes("i2v");
}

function isZhipuCogVideo(slot) {
  const value = `${slot.vendorId || ""} ${slot.vendorName || ""} ${slot.baseUrl || ""} ${slot.modelId || ""}`.toLowerCase();
  return value.includes("zhipu")
    || value.includes("bigmodel")
    || value.includes("cogvideo");
}

async function generateWanTextToVideo(storyboard, slot, outputsDir, options = {}) {
  if (!slot.apiKey) throw new Error("请先填写视频模型 API Key。");
  if (!slot.modelId) throw new Error("请先填写视频模型 ID。");

  const onProgress = typeof options.onProgress === "function" ? options.onProgress : () => {};
  const fetcher = getFetcher(options);
  const requestDuration = getVideoRequestDuration(storyboard.duration);
  onProgress({
    progressMessage: "正在向视频模型提交任务。"
  });
  const createResponse = await fetcher(getWanCreateEndpoint(slot.baseUrl), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${slot.apiKey}`,
      "Content-Type": "application/json",
      "X-DashScope-Async": "enable"
    },
    body: JSON.stringify({
      model: slot.modelId,
      input: {
        prompt: buildVideoPrompt(storyboard)
      },
      parameters: {
        resolution: "720P",
        ratio: "16:9",
        duration: requestDuration
      }
    })
  });
  const createPayload = await createResponse.json().catch(() => ({}));

  if (!createResponse.ok || createPayload.code) {
    throw new Error(createPayload.message || `通义万相创建任务失败：${createResponse.status}`);
  }

  const taskId = createPayload.output?.task_id || createPayload.task_id;
  if (!taskId) throw new Error("通义万相没有返回 task_id。");
  onProgress({
    providerTaskId: taskId,
    providerStatus: "SUBMITTED",
    progressMessage: "视频任务已提交，等待平台生成。"
  });

  const taskPayload = await pollWanTask(slot, taskId, onProgress, options);
  const videoUrl = getWanVideoUrl(taskPayload);
  if (!videoUrl) throw new Error("通义万相任务完成，但没有返回 video_url。");

  const saved = await downloadVideo(videoUrl, outputsDir, storyboard.title, options);
  return {
    kind: "external",
    provider: slot.vendorName || "通义万相",
    modelId: slot.modelId,
    duration: requestDuration,
    taskId,
    sourceUrl: videoUrl,
    outputFile: saved.outputFile,
    publicUrl: saved.publicUrl,
    downloadUrl: saved.publicUrl
  };
}

async function generateZhipuCogVideo(storyboard, slot, outputsDir, options = {}) {
  if (!slot.apiKey) throw new Error("请先填写视频模型 API Key。");
  if (!slot.modelId) throw new Error("请先填写视频模型 ID。");

  const onProgress = typeof options.onProgress === "function" ? options.onProgress : () => {};
  const fetcher = getFetcher(options);
  const requestDuration = getZhipuVideoDuration(storyboard.duration);

  onProgress({
    progressMessage: "正在向智谱 CogVideoX-Flash 提交视频任务。"
  });

  const createResponse = await fetcher(getZhipuVideoCreateEndpoint(slot.baseUrl), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${slot.apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: slot.modelId,
      prompt: buildVideoPrompt(storyboard),
      quality: "speed",
      with_audio: true,
      size: "1920x1080",
      fps: 30,
      duration: requestDuration
    })
  });
  const createPayload = await createResponse.json().catch(() => ({}));

  if (!createResponse.ok || createPayload.error || createPayload.code) {
    throw new Error(getZhipuErrorMessage(createPayload) || `智谱 CogVideoX 创建任务失败：${createResponse.status}`);
  }

  const taskId = getZhipuTaskId(createPayload);
  if (!taskId) throw new Error("智谱 CogVideoX 没有返回任务 ID。");

  onProgress({
    providerTaskId: taskId,
    providerStatus: createPayload.task_status || "SUBMITTED",
    progressMessage: "智谱视频任务已提交，等待平台生成。"
  });

  const taskPayload = await pollZhipuVideoTask(slot, taskId, onProgress, options);
  const videoUrl = getZhipuVideoUrl(taskPayload);
  if (!videoUrl) throw new Error("智谱 CogVideoX 任务完成，但没有返回视频地址。");

  const saved = await downloadVideo(videoUrl, outputsDir, storyboard.title, options);
  return {
    kind: "external",
    provider: slot.vendorName || "智谱 CogVideoX",
    modelId: slot.modelId,
    duration: requestDuration,
    taskId,
    sourceUrl: videoUrl,
    outputFile: saved.outputFile,
    publicUrl: saved.publicUrl,
    downloadUrl: saved.publicUrl
  };
}

async function pollWanTask(slot, taskId, onProgress = () => {}, options = {}) {
  const endpoint = getWanTaskEndpoint(slot.baseUrl, taskId);
  const fetcher = getFetcher(options);
  let lastPayload = null;

  for (let attempt = 0; attempt < 240; attempt += 1) {
    await waitForPoll(options, attempt === 0 ? 2000 : 15000);
    const response = await fetcher(endpoint, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${slot.apiKey}`
      }
    });
    const payload = await response.json().catch(() => ({}));
    lastPayload = payload;

    if (!response.ok || payload.code) {
      throw new Error(payload.message || `查询视频任务失败：${response.status}`);
    }

    const status = payload.output?.task_status || payload.task_status || "";
    if (status === "SUCCEEDED") return payload;
    if (["FAILED", "CANCELED", "UNKNOWN"].includes(status)) {
      throw new Error(payload.output?.message || payload.message || `视频任务失败：${status}`);
    }
    onProgress({
      providerTaskId: taskId,
      providerStatus: status || "PENDING",
      progressMessage: `视频任务处理中：${status || "PENDING"}`
    });
  }

  throw new Error(`视频任务仍在处理中：${lastPayload?.output?.task_status || "PENDING"}。请稍后重试或缩短视频提示词。`);
}

async function pollZhipuVideoTask(slot, taskId, onProgress = () => {}, options = {}) {
  const endpoint = getZhipuAsyncResultEndpoint(slot.baseUrl, taskId);
  const fetcher = getFetcher(options);
  let lastPayload = null;

  for (let attempt = 0; attempt < 240; attempt += 1) {
    await waitForPoll(options, attempt === 0 ? 2000 : 15000);
    const response = await fetcher(endpoint, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${slot.apiKey}`
      }
    });
    const payload = await response.json().catch(() => ({}));
    lastPayload = payload;

    if (!response.ok || payload.error || payload.code) {
      throw new Error(getZhipuErrorMessage(payload) || `查询智谱视频任务失败：${response.status}`);
    }

    const status = String(payload.task_status || payload.output?.task_status || "").toUpperCase();
    if (["SUCCESS", "SUCCEEDED"].includes(status)) return payload;
    if (["FAIL", "FAILED", "CANCELED", "CANCELLED"].includes(status)) {
      throw new Error(getZhipuErrorMessage(payload) || `智谱视频任务失败：${status}`);
    }
    onProgress({
      providerTaskId: taskId,
      providerStatus: status || "PROCESSING",
      progressMessage: `智谱视频任务处理中：${status || "PROCESSING"}`
    });
  }

  throw new Error(`智谱视频任务仍在处理中：${lastPayload?.task_status || "PROCESSING"}。请稍后重试或缩短视频提示词。`);
}

async function downloadVideo(videoUrl, outputsDir, title, options = {}) {
  await mkdir(outputsDir, { recursive: true });
  const response = await getFetcher(options)(videoUrl);
  if (!response.ok) throw new Error(`下载视频失败：${response.status}`);

  const contentType = response.headers.get("content-type") || "";
  const extension = getVideoExtension(videoUrl, contentType);
  const filename = `${createOutputSlug(title)}-${Date.now().toString(36)}.${extension}`;
  const outputFile = path.join(outputsDir, filename);
  await writeFile(outputFile, Buffer.from(await response.arrayBuffer()));

  return {
    outputFile,
    publicUrl: `/outputs/${encodeURIComponent(filename)}`
  };
}

function getWanCreateEndpoint(baseUrl) {
  const value = String(baseUrl || "https://dashscope.aliyuncs.com").trim().replace(/\/+$/, "");
  if (value.includes(wanCreatePath)) return value;
  try {
    const url = new URL(value);
    return `${url.origin}${wanCreatePath}`;
  } catch {
    return `https://dashscope.aliyuncs.com${wanCreatePath}`;
  }
}

function getWanTaskEndpoint(baseUrl, taskId) {
  const value = String(baseUrl || "https://dashscope.aliyuncs.com").trim().replace(/\/+$/, "");
  try {
    const url = new URL(value);
    return `${url.origin}${wanTaskPath}/${encodeURIComponent(taskId)}`;
  } catch {
    return `https://dashscope.aliyuncs.com${wanTaskPath}/${encodeURIComponent(taskId)}`;
  }
}

function getZhipuVideoCreateEndpoint(baseUrl) {
  const value = String(baseUrl || "https://open.bigmodel.cn/api/paas/v4").trim().replace(/\/+$/, "");
  if (value.endsWith(zhipuVideoCreatePath)) return value;
  return `${value}${zhipuVideoCreatePath}`;
}

function getZhipuAsyncResultEndpoint(baseUrl, taskId) {
  const value = String(baseUrl || "https://open.bigmodel.cn/api/paas/v4").trim().replace(/\/+$/, "");
  const root = value.endsWith(zhipuVideoCreatePath)
    ? value.slice(0, -zhipuVideoCreatePath.length)
    : value;
  return `${root}${zhipuAsyncResultPath}/${encodeURIComponent(taskId)}`;
}

function buildVideoPrompt(storyboard) {
  const sceneText = storyboard.scenes
    .map((scene, index) => `${index + 1}. ${scene.title}：${scene.voiceover}。画面：${scene.visual?.character || ""} ${scene.visual?.lottieAction || ""} ${Array.isArray(scene.visual?.stickers) ? scene.visual.stickers.join("、") : ""}`)
    .join("\n");

  return [
    storyboard.prompt,
    `整体风格：${getVideoStylePrompt(storyboard)}`,
    "不要生成网页 UI 截图，不要生成空白卡片，不要只出现文字排版。要有真实主体、动作和场景。",
    sceneText
  ].join("\n");
}

function getVideoStylePrompt(storyboard) {
  if (storyboard.visualTheme === "animal-meme") {
    return "拟人化小动物、生活化场景、软萌沙雕、表情包贴纸、搞笑动作";
  }
  if (storyboard.visualTheme === "pet-natural") {
    return "真实萌宠短片、自然光、柔软毛发、连续动作、追逐跳跃、可爱但不拟人化";
  }
  if (storyboard.visualTheme === "cinematic") {
    return "电影感光影、自然运镜、清晰主体、景深层次、动作连贯";
  }
  if (storyboard.videoType === "story") {
    return "短片叙事、真实场景、角色动作、起承转合、镜头连续";
  }
  return "清晰、轻快、适合中文短视频";
}

export function getVideoRequestDuration(duration) {
  const value = Number(duration);
  if (!Number.isFinite(value) || value <= 0) return 8;
  return Math.round(value);
}

function getZhipuVideoDuration(duration) {
  const value = Number(duration);
  if (!Number.isFinite(value) || value <= 0) return 5;
  return value <= 5 ? 5 : 10;
}

function getWanVideoUrl(payload) {
  const output = payload?.output || {};
  return output.video_url
    || output.video?.url
    || output.results?.[0]?.url
    || output.results?.[0]?.video_url
    || "";
}

function getZhipuTaskId(payload) {
  return payload?.id
    || payload?.task_id
    || payload?.output?.task_id
    || payload?.output?.id
    || "";
}

function getZhipuVideoUrl(payload) {
  const output = payload?.output || {};
  return payload?.video_result?.[0]?.url
    || payload?.video_result?.[0]?.video_url
    || output.video_result?.[0]?.url
    || output.video_result?.[0]?.video_url
    || output.results?.[0]?.url
    || output.results?.[0]?.video_url
    || "";
}

function getZhipuErrorMessage(payload) {
  return payload?.error?.message
    || payload?.message
    || payload?.msg
    || payload?.output?.message
    || "";
}

function getVideoExtension(videoUrl, contentType) {
  if (contentType.includes("webm")) return "webm";
  if (contentType.includes("quicktime")) return "mov";

  try {
    const pathname = new URL(videoUrl).pathname.toLowerCase();
    const extension = pathname.split(".").pop();
    if (["mp4", "webm", "mov"].includes(extension)) return extension;
  } catch {
    return "mp4";
  }

  return "mp4";
}

function createOutputSlug(value) {
  return String(value || "video")
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "video";
}

function getFetcher(options = {}) {
  return typeof options.fetcher === "function" ? options.fetcher : fetch;
}

async function waitForPoll(options = {}, ms) {
  if (typeof options.delay === "function") {
    await options.delay(ms);
    return;
  }
  await delay(ms);
}

function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
