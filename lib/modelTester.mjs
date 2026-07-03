import { testNarrationAudio } from "./audioGenerator.mjs";

export async function testModelSlot(slotId, slot = {}) {
  const normalized = normalizeSlot(slotId, slot);

  try {
    if (slotId === "main") return await testMainModel(normalized);
    if (slotId === "audio") return await testAudioModel(normalized);
    if (slotId === "video") return await testVideoModel(normalized);

    return {
      ok: false,
      status: "error",
      message: "未知模型槽位"
    };
  } catch (error) {
    return {
      ok: false,
      status: "error",
      message: sanitizeMessage(error.message, normalized.apiKey)
    };
  }
}

async function testMainModel(slot) {
  if (!slot.modelId) throw new Error("请先填写主模型 ID");
  if (!slot.baseUrl) throw new Error("请先填写主模型 Base URL");
  if (!slot.apiKey && slot.vendorId !== "ollama") throw new Error("请先填写主模型 API Key");

  const response = await fetch(getChatEndpoint(slot.baseUrl), {
    method: "POST",
    headers: buildJsonHeaders(slot.apiKey),
    body: JSON.stringify({
      model: slot.modelId,
      messages: [
        {
          role: "user",
          content: "用一句中文回复：模型测试成功。"
        }
      ],
      max_tokens: 40,
      temperature: 0
    })
  });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok || payload.error) {
    throw new Error(payload.error?.message || payload.message || `主模型接口返回 ${response.status}`);
  }

  const reply = payload.choices?.[0]?.message?.content || "已收到模型响应";
  return {
    ok: true,
    status: "success",
    message: `${slot.modelId} 可用`,
    detail: reply
  };
}

async function testAudioModel(slot) {
  if (!slot.modelId) throw new Error("请先填写音频模型 ID");

  if (slot.vendorId === "local-tts") {
    return await testHttpReachable(slot, "本地 TTS 服务可连接");
  }

  if (isDashScopeAudio(slot)) {
    const result = await testNarrationAudio(slot);
    return {
      ok: true,
      status: "success",
      message: `${slot.modelId} 可用`,
      detail: `已生成 ${result.duration}s ${result.extension.toUpperCase()} 测试音频`
    };
  }

  if (!slot.apiKey) throw new Error("请先填写音频模型 API Key");
  return {
    ok: true,
    status: "warning",
    message: `${slot.modelId} 配置已读取`,
    detail: "这个厂商的真实 TTS 测试尚未接入，未发起扣费调用。"
  };
}

async function testVideoModel(slot) {
  if (slot.vendorId === "none" || slot.modelId === "hyperframes-lottie") {
    return {
      ok: true,
      status: "success",
      message: "本地 HyperFrames + Lottie 可用",
      detail: "当前视频主画面由本地 HTML 动画渲染，不需要视频模型 API。"
    };
  }

  if (slot.vendorId === "local-video") {
    return await testHttpReachable(slot, "本地视频模型服务可连接");
  }

  if (!slot.apiKey) throw new Error("请先填写视频模型 API Key");
  if (!slot.baseUrl) throw new Error("请先填写视频模型 Base URL");

  return {
    ok: true,
    status: "warning",
    message: `${slot.modelId} 配置已读取`,
    detail: "为避免直接产生视频生成费用，这里只做配置检查，不发起真实视频生成。"
  };
}

async function testHttpReachable(slot, successMessage) {
  if (!slot.baseUrl) throw new Error("请先填写 Base URL");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(slot.baseUrl, {
      method: "GET",
      signal: controller.signal
    });

    return {
      ok: response.status < 500,
      status: response.status < 500 ? "success" : "warning",
      message: successMessage,
      detail: `HTTP ${response.status}`
    };
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeSlot(slotId, slot) {
  return {
    slot: slotId,
    vendorId: String(slot.vendorId || "").trim(),
    vendorName: String(slot.vendorName || "").trim(),
    baseUrl: String(slot.baseUrl || "").trim(),
    modelId: String(slot.modelId || "").trim(),
    apiKey: String(slot.apiKey || "").trim()
  };
}

function getChatEndpoint(baseUrl) {
  const value = String(baseUrl || "").trim().replace(/\/+$/, "");
  if (value.endsWith("/chat/completions")) return value;
  return `${value}/chat/completions`;
}

function buildJsonHeaders(apiKey) {
  const headers = {
    "Content-Type": "application/json"
  };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  return headers;
}

function isDashScopeAudio(slot) {
  const value = `${slot.vendorId} ${slot.baseUrl} ${slot.modelId}`.toLowerCase();
  return value.includes("dashscope") || value.includes("qwen") || value.includes("cosyvoice");
}

function sanitizeMessage(message, apiKey) {
  const value = String(message || "模型测试失败");
  return apiKey ? value.replaceAll(apiKey, "[hidden]") : value;
}
