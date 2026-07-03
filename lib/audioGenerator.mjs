import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const defaultTtsEndpoint = "https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation";
const dashScopeHost = "dashscope.aliyuncs.com";
const ttsEndpointPath = "/api/v1/services/aigc/multimodal-generation/generation";

export async function attachNarrationAudio(storyboard, modelConfig = {}) {
  const audioSlot = modelConfig?.audio && typeof modelConfig.audio === "object" ? modelConfig.audio : {};
  const mainSlot = modelConfig?.main && typeof modelConfig.main === "object" ? modelConfig.main : {};
  const apiKey = getApiKey(audioSlot) || getApiKey(mainSlot);

  if (!apiKey) {
    storyboard.audio = {
      generated: false,
      reason: "no-audio-api-key",
      provider: audioSlot.vendorName || "未配置音频模型"
    };
    return { storyboard, audioAssets: [] };
  }

  const audioAssets = [];
  const tracks = [];
  let cursor = 0;

  for (const [index, scene] of storyboard.scenes.entries()) {
    const text = normalizeTtsText(scene.voiceover);
    const audio = await synthesizeDashScopeAudio(text, audioSlot, apiKey);
    const duration = await probeAudioDuration(audio.buffer, audio.extension);
    const filename = `${scene.id}.${audio.extension}`;
    const source = `./assets/audio/${filename}`;
    const sceneDuration = round1(Math.max(scene.duration, duration + 0.8));

    scene.start = round1(cursor);
    scene.duration = sceneDuration;
    scene.audio = {
      source,
      duration,
      text
    };

    tracks.push({
      id: `audio-${scene.id}`,
      sceneId: scene.id,
      start: scene.start,
      duration,
      source,
      text
    });
    audioAssets.push({
      filename,
      buffer: audio.buffer
    });
    cursor = round1(cursor + sceneDuration);

    if (index === storyboard.scenes.length - 1) {
      storyboard.duration = cursor;
    }
  }

  storyboard.audio = {
    generated: true,
    provider: audioSlot.vendorName || "通义千问语音",
    vendorId: audioSlot.vendorId || "qwen-audio",
    modelId: audioSlot.modelId || "qwen3-tts-flash",
    apiKeySource: "browser-localStorage",
    apiKeySet: true,
    tracks
  };

  return { storyboard, audioAssets };
}

export async function testNarrationAudio(audioSlot = {}) {
  const apiKey = getApiKey(audioSlot);
  if (!apiKey) {
    throw new Error("请先填写音频模型 API Key");
  }

  const audio = await synthesizeDashScopeAudio("你好，语音模型测试成功。", audioSlot, apiKey);
  const duration = await probeAudioDuration(audio.buffer, audio.extension);

  return {
    extension: audio.extension,
    duration
  };
}

async function synthesizeDashScopeAudio(text, audioSlot, apiKey) {
  const model = String(audioSlot.modelId || "qwen3-tts-flash").trim() || "qwen3-tts-flash";
  const voice = getDefaultVoice(model, audioSlot.vendorId);
  const response = await fetch(getDashScopeEndpoint(audioSlot.baseUrl), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      input: {
        text,
        voice,
        language_type: "Chinese"
      }
    })
  });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok || payload.code) {
    const message = payload.message || `DashScope TTS failed with ${response.status}`;
    throw new Error(`音频模型调用失败：${message}`);
  }

  const audioUrl = payload.output?.audio?.url;
  if (!audioUrl) {
    throw new Error("音频模型没有返回可下载的音频 URL");
  }

  const audioResponse = await fetch(audioUrl);
  if (!audioResponse.ok) {
    throw new Error(`下载音频失败：${audioResponse.status}`);
  }

  const buffer = Buffer.from(await audioResponse.arrayBuffer());
  return {
    buffer,
    extension: getAudioExtension(audioUrl)
  };
}

function getDashScopeEndpoint(baseUrl) {
  const value = String(baseUrl || "").trim();
  if (value.includes("/api/v1/services/")) return value;
  if (!value) return defaultTtsEndpoint;

  try {
    const url = new URL(value);
    if (url.hostname === dashScopeHost) {
      return `${url.origin}${ttsEndpointPath}`;
    }
  } catch {
    return defaultTtsEndpoint;
  }

  if (value.startsWith("http")) return `${value.replace(/\/+$/, "")}${ttsEndpointPath}`;
  return defaultTtsEndpoint;
}

function getDefaultVoice(model, vendorId) {
  const normalized = `${vendorId || ""} ${model || ""}`.toLowerCase();
  if (normalized.includes("cosyvoice")) return "longxiaochun";
  return "Cherry";
}

function getApiKey(slot) {
  return String(slot?.apiKey || "").trim();
}

function normalizeTtsText(text) {
  const value = String(text || "").replace(/\s+/g, " ").trim();
  return value || "这一段旁白暂时为空。";
}

function getAudioExtension(url) {
  const pathname = new URL(url).pathname;
  const extension = path.extname(pathname).replace(".", "").toLowerCase();
  return ["wav", "mp3", "m4a"].includes(extension) ? extension : "wav";
}

async function probeAudioDuration(buffer, extension) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "hf-audio-"));
  const filePath = path.join(dir, `sample.${extension}`);

  try {
    await writeFile(filePath, buffer);
    const stdout = await runCommand("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath
    ]);
    const duration = Number.parseFloat(stdout.trim());
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new Error("无法读取音频时长");
    }
    return round1(duration);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function runCommand(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve(stdout);
        return;
      }
      reject(new Error(stderr || `命令失败：${command}`));
    });
  });
}

function round1(value) {
  return Math.round(Number(value) * 10) / 10;
}
