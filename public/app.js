const modelSlotIds = ["main", "audio", "video"];
const settingsKey = "hyperframes.videoStudio.modelSlots.v1";
const legacySettingsKey = "hyperframes.videoStudio.modelSettings.v1";

const slotMeta = {
  main: {
    label: "主模型",
    defaultVendorId: "qwen",
    requiredKey: true
  },
  audio: {
    label: "音频模型",
    defaultVendorId: "qwen-audio",
    requiredKey: true
  },
  video: {
    label: "视频模型",
    defaultVendorId: "none",
    requiredKey: false
  }
};

const vendorCatalog = {
  main: [
    {
      id: "deepseek",
      name: "DeepSeek",
      baseUrl: "https://api.deepseek.com",
      modelId: "deepseek-v4-pro"
    },
    {
      id: "qwen",
      name: "通义千问",
      baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
      modelId: "qwen3-coder-plus"
    },
    {
      id: "kimi",
      name: "Kimi",
      baseUrl: "https://api.moonshot.cn/v1",
      modelId: "kimi-k2.6"
    },
    {
      id: "zhipu",
      name: "智谱",
      baseUrl: "https://open.bigmodel.cn/api/paas/v4",
      modelId: "glm-5.1"
    },
    {
      id: "minimax",
      name: "MiniMax",
      baseUrl: "https://api.minimax.chat/v1",
      modelId: "abab7-chat-preview"
    },
    {
      id: "ollama",
      name: "本地 Ollama",
      baseUrl: "http://localhost:11434/v1",
      modelId: "qwen3:32b"
    },
    {
      id: "custom",
      name: "自定义",
      baseUrl: "",
      modelId: ""
    }
  ],
  audio: [
    {
      id: "cosyvoice",
      name: "CosyVoice",
      baseUrl: "https://dashscope.aliyuncs.com",
      modelId: "cosyvoice-v2"
    },
    {
      id: "minimax-audio",
      name: "MiniMax Audio",
      baseUrl: "https://api.minimax.chat/v1",
      modelId: "speech-02-hd"
    },
    {
      id: "qwen-audio",
      name: "通义千问语音",
      baseUrl: "https://dashscope.aliyuncs.com",
      modelId: "qwen3-tts-flash"
    },
    {
      id: "zhipu-audio",
      name: "智谱语音",
      baseUrl: "https://open.bigmodel.cn/api/paas/v4",
      modelId: "glm-tts"
    },
    {
      id: "local-tts",
      name: "本地 TTS",
      baseUrl: "http://localhost:7860",
      modelId: "local-tts"
    },
    {
      id: "custom",
      name: "自定义",
      baseUrl: "",
      modelId: ""
    }
  ],
  video: [
    {
      id: "none",
      name: "不用视频模型",
      baseUrl: "",
      modelId: "hyperframes-lottie"
    },
    {
      id: "wan",
      name: "通义万相 / Wan",
      baseUrl: "https://dashscope.aliyuncs.com",
      modelId: "wan2.7-t2v"
    },
    {
      id: "zhipu-video",
      name: "智谱 CogVideoX",
      baseUrl: "https://open.bigmodel.cn/api/paas/v4",
      modelId: "cogvideox-flash"
    },
    {
      id: "wan-i2v",
      name: "通义万相 I2V",
      baseUrl: "https://dashscope.aliyuncs.com",
      modelId: "wan2.7-i2v"
    },
    {
      id: "minimax-video",
      name: "MiniMax Hailuo",
      baseUrl: "https://api.minimax.chat/v1",
      modelId: "hailuo-video"
    },
    {
      id: "kling",
      name: "可灵 Kling",
      baseUrl: "https://api.klingai.com",
      modelId: "kling-video"
    },
    {
      id: "local-video",
      name: "本地视频模型",
      baseUrl: "http://localhost:8188",
      modelId: "ltx-video"
    },
    {
      id: "custom",
      name: "自定义",
      baseUrl: "",
      modelId: ""
    }
  ]
};

const state = {
  modelSlots: {},
  activeSlotId: "main",
  jobs: [],
  selectedJobId: "",
  jobsPollTimer: null,
  jobsApiAvailable: false,
  jobsLoadPromise: null,
  taskDrawerOpen: false,
  drawerNotice: null
};

const nodes = {
  prompt: document.querySelector("#prompt"),
  enhancePrompt: document.querySelector("#enhancePrompt"),
  videoType: document.querySelector("#videoType"),
  duration: document.querySelector("#duration"),
  tone: document.querySelector("#tone"),
  productBrief: document.querySelector("#productBrief"),
  productName: document.querySelector("#productName"),
  productAudience: document.querySelector("#productAudience"),
  productSellingPoints: document.querySelector("#productSellingPoints"),
  productCta: document.querySelector("#productCta"),
  generateButton: document.querySelector("#generateButton"),
  sampleButton: document.querySelector("#sampleButton"),
  taskDrawerButton: document.querySelector("#taskDrawerButton"),
  taskDrawerBadge: document.querySelector("#taskDrawerBadge"),
  taskDrawer: document.querySelector("#taskDrawer"),
  taskDrawerBackdrop: document.querySelector("#taskDrawerBackdrop"),
  taskDrawerCloseButton: document.querySelector("#taskDrawerCloseButton"),
  taskDrawerRefreshButton: document.querySelector("#taskDrawerRefreshButton"),
  taskDrawerSummary: document.querySelector("#taskDrawerSummary"),
  taskDrawerList: document.querySelector("#taskDrawerList"),
  statusPill: document.querySelector("#statusPill"),
  modelSlotsSummary: document.querySelector("#modelSlotsSummary")
};

const slotNodes = Object.fromEntries(
  modelSlotIds.map((slotId) => [
    slotId,
    {
      panel: document.querySelector(`#${slotId}Panel`),
      tab: document.querySelector(`#${slotId}Tab`),
      tabState: document.querySelector(`#${slotId}TabState`),
      vendor: document.querySelector(`#${slotId}Vendor`),
      vendorName: document.querySelector(`#${slotId}VendorName`),
      apiKey: document.querySelector(`#${slotId}ApiKey`),
      baseUrl: document.querySelector(`#${slotId}BaseUrl`),
      modelId: document.querySelector(`#${slotId}ModelId`),
      status: document.querySelector(`#${slotId}SlotStatus`),
      testButton: document.querySelector(`#${slotId}TestButton`),
      testResult: document.querySelector(`#${slotId}TestResult`),
      durationHint: document.querySelector(`#${slotId}DurationHint`)
    }
  ])
);

init();

function init() {
  state.modelSlots = loadModelSlotSettings();
  ensureDefaultSlotSettings();
  bindEvents();
  renderModelSlots();
  renderActiveSlot();
  updateProductBriefVisibility();
  state.jobsLoadPromise = loadJobs({ startPolling: true });
  nodes.statusPill.textContent = "本地 MVP";
}

function bindEvents() {
  for (const slotId of modelSlotIds) {
    const item = slotNodes[slotId];
    item.tab.addEventListener("click", () => {
      setActiveSlot(slotId);
    });
    item.tab.addEventListener("keydown", (event) => {
      handleTabKeydown(event, slotId);
    });
    item.vendor.addEventListener("change", () => {
      applyVendorPreset(slotId, item.vendor.value);
      nodes.statusPill.textContent = `${slotMeta[slotId].label} 已切换厂商`;
    });
    item.testButton.addEventListener("click", () => {
      testCurrentModel(slotId);
    });

    for (const field of ["vendorName", "apiKey", "baseUrl", "modelId"]) {
      item[field].addEventListener("input", () => {
        syncSlotFromForm(slotId);
        saveModelSlotSettings();
        renderSlotStatus(slotId);
        clearTestResult(slotId);
        updateVideoDurationHint();
      });
    }
  }

  nodes.generateButton.addEventListener("click", generate);
  nodes.taskDrawerButton.addEventListener("click", openTaskDrawer);
  nodes.taskDrawerCloseButton.addEventListener("click", closeTaskDrawer);
  nodes.taskDrawerBackdrop.addEventListener("click", closeTaskDrawer);
  nodes.taskDrawerRefreshButton.addEventListener("click", () => {
    loadJobs({ announce: true, startPolling: true });
  });
  nodes.taskDrawerList.addEventListener("click", handleTaskListClick);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.taskDrawerOpen) {
      closeTaskDrawer();
    }
  });
  nodes.duration.addEventListener("input", updateVideoDurationHint);
  nodes.duration.addEventListener("change", updateVideoDurationHint);
  nodes.videoType.addEventListener("change", () => {
    updateProductBriefVisibility();
  });

  nodes.sampleButton.addEventListener("click", () => {
    if (nodes.videoType.value === "product") {
      nodes.prompt.value = "为这款产品生成一个 60 秒产品介绍视频。先讲用户痛点，再展示核心能力，最后给出清晰行动号召。画面用 HyperFrames 和 Lottie，整体清新、友好、专业。";
      nodes.productName.value = "AI 视频工作台";
      nodes.productAudience.value = "内容创作者和开发者";
      nodes.productSellingPoints.value = "提示词生成分镜\nLottie 动画\nHyperFrames 渲染\n模型可选";
      nodes.productCta.value = "现在开始生成你的第一条视频";
    } else if (nodes.videoType.value === "pet" || nodes.videoType.value === "auto") {
      nodes.prompt.value = "一只布偶猫正在悠闲地晒太阳，突然一只小鸟从头顶飞过。小猫看到后立刻露出捕猎姿态，压低身体、盯紧目标，然后开始追小鸟，边跑边跳，动作轻盈又可爱。";
      nodes.videoType.value = "pet";
    } else {
      nodes.prompt.value = "一个普通清晨，主角推开窗看到城市被金色晨光铺满，随后穿过街角、人群和地铁站，最终抵达一个新的起点。画面有连续镜头、情绪变化和电影感光影。";
      nodes.videoType.value = "story";
    }
    nodes.duration.value = "48";
    nodes.tone.value = "轻快、清楚、有一点可爱";
    updateProductBriefVisibility();
    updateVideoDurationHint();
    nodes.prompt.focus();
  });

}

function handleTabKeydown(event, slotId) {
  const index = modelSlotIds.indexOf(slotId);
  const nextKey = event.key === "ArrowRight" || event.key === "ArrowDown";
  const prevKey = event.key === "ArrowLeft" || event.key === "ArrowUp";

  if (!nextKey && !prevKey) return;

  event.preventDefault();
  const nextIndex = nextKey
    ? (index + 1) % modelSlotIds.length
    : (index - 1 + modelSlotIds.length) % modelSlotIds.length;
  setActiveSlot(modelSlotIds[nextIndex]);
  slotNodes[modelSlotIds[nextIndex]].tab.focus();
}

function setActiveSlot(slotId) {
  state.activeSlotId = modelSlotIds.includes(slotId) ? slotId : "main";
  renderActiveSlot();
}

function renderActiveSlot() {
  for (const slotId of modelSlotIds) {
    const item = slotNodes[slotId];
    const isActive = slotId === state.activeSlotId;
    item.panel.hidden = !isActive;
    item.tab.setAttribute("aria-selected", String(isActive));
    item.tab.tabIndex = isActive ? 0 : -1;
  }
}

function updateProductBriefVisibility() {
  nodes.productBrief.hidden = nodes.videoType.value !== "product";
}

function loadModelSlotSettings() {
  try {
    const raw = window.localStorage.getItem(settingsKey);
    if (raw) return JSON.parse(raw);
  } catch {
    return {};
  }

  return migrateLegacyModelSettings();
}

function migrateLegacyModelSettings() {
  try {
    const raw = window.localStorage.getItem(legacySettingsKey);
    if (!raw) return {};
    const legacy = JSON.parse(raw);
    const deepseek = legacy.deepseek || {};
    const qwen = legacy.qwen || {};
    const minimax = legacy.minimax || {};

    return {
      main: {
        ...createSlotFromPreset("main", "deepseek"),
        apiKey: deepseek.apiKey || "",
        baseUrl: deepseek.baseUrl || "https://api.deepseek.com"
      },
      audio: {
        ...createSlotFromPreset("audio", "qwen-audio"),
        apiKey: qwen.apiKey || "",
        baseUrl: qwen.baseUrl || "https://dashscope.aliyuncs.com"
      },
      video: {
        ...createSlotFromPreset("video", "minimax-video"),
        apiKey: minimax.apiKey || "",
        baseUrl: minimax.baseUrl || "https://api.minimax.chat/v1"
      }
    };
  } catch {
    return {};
  }
}

function saveModelSlotSettings() {
  window.localStorage.setItem(settingsKey, JSON.stringify(state.modelSlots));
}

function ensureDefaultSlotSettings() {
  for (const slotId of modelSlotIds) {
    state.modelSlots[slotId] = normalizeSlot(slotId, state.modelSlots[slotId]);
  }
  saveModelSlotSettings();
}

function normalizeSlot(slotId, slot) {
  const fallback = createSlotFromPreset(slotId, slotMeta[slotId].defaultVendorId);
  if (!slot || typeof slot !== "object") return fallback;

  const vendorId = getVendorPreset(slotId, slot.vendorId)?.id || fallback.vendorId;
  const preset = getVendorPreset(slotId, vendorId) || getVendorPreset(slotId, fallback.vendorId);
  const shouldRefreshPreset = shouldRefreshStoredPreset(slotId, slot, preset);

  return {
    vendorId,
    vendorName: String(slot.vendorName || preset.name || fallback.vendorName).trim(),
    mode: vendorId === "custom" ? "custom" : "preset",
    apiKey: String(slot.apiKey || "").trim(),
    baseUrl: String(shouldRefreshPreset ? preset.baseUrl : slot.baseUrl ?? preset.baseUrl ?? "").trim(),
    modelId: String(shouldRefreshPreset ? preset.modelId : slot.modelId ?? preset.modelId ?? "").trim()
  };
}

function shouldRefreshStoredPreset(slotId, slot, preset) {
  if (slotId !== "audio" || preset.id !== "qwen-audio") return false;

  const baseUrl = String(slot.baseUrl || "");
  const modelId = String(slot.modelId || "");

  return baseUrl.includes("/compatible-mode/")
    || modelId === "qwen-tts";
}

function createSlotFromPreset(slotId, vendorId) {
  const preset = getVendorPreset(slotId, vendorId) || getVendorPreset(slotId, slotMeta[slotId].defaultVendorId);
  return {
    vendorId: preset.id,
    vendorName: preset.name,
    mode: preset.id === "custom" ? "custom" : "preset",
    apiKey: "",
    baseUrl: preset.baseUrl,
    modelId: preset.modelId
  };
}

function getVendorPreset(slotId, vendorId) {
  return vendorCatalog[slotId].find((vendor) => vendor.id === vendorId) || null;
}

function renderModelSlots() {
  for (const slotId of modelSlotIds) {
    renderVendorSelect(slotId);
    renderSlot(slotId);
  }
  renderModelSlotsSummary();
  updateVideoDurationHint();
}

function renderVendorSelect(slotId) {
  const select = slotNodes[slotId].vendor;
  select.innerHTML = "";

  for (const vendor of vendorCatalog[slotId]) {
    const option = document.createElement("option");
    option.value = vendor.id;
    option.textContent = vendor.name;
    select.append(option);
  }
}

function renderSlot(slotId) {
  const slot = state.modelSlots[slotId];
  const item = slotNodes[slotId];

  item.vendor.value = slot.vendorId;
  item.vendorName.value = slot.vendorName || "";
  item.apiKey.value = slot.apiKey || "";
  item.baseUrl.value = slot.baseUrl || "";
  item.modelId.value = slot.modelId || "";

  renderSlotStatus(slotId);
}

function renderSlotStatus(slotId) {
  const slot = state.modelSlots[slotId];
  const meta = slotMeta[slotId];
  const item = slotNodes[slotId];
  const keyLabel = slot.apiKey
    ? "Key 已保存"
    : meta.requiredKey
      ? "待输入 Key"
      : "Key 可留空";

  item.status.textContent = `${slot.vendorName || "自定义"} · ${keyLabel}`;
  item.status.dataset.state = slot.apiKey || !meta.requiredKey ? "ready" : "empty";
  item.tabState.textContent = keyLabel;
  item.tab.dataset.state = slot.apiKey || !meta.requiredKey ? "ready" : "empty";
  renderModelSlotsSummary();
}

function renderModelSlotsSummary() {
  const configured = modelSlotIds
    .filter((slotId) => state.modelSlots[slotId]?.apiKey || (!slotMeta[slotId].requiredKey && state.modelSlots[slotId]?.vendorId === "none"))
    .map((slotId) => slotMeta[slotId].label);

  nodes.modelSlotsSummary.textContent = configured.length > 0
    ? `已配置：${configured.join("、")}`
    : "主模型 + 音频模型 + 视频模型";
}

function updateVideoDurationHint() {
  const node = slotNodes.video.durationHint;
  if (!node || slotNodes.video.vendor.options.length === 0) return;

  syncSlotFromForm("video");
  const slot = state.modelSlots.video || {};
  const selectedDuration = Number(nodes.duration.value || 0);
  const capability = getVideoDurationCapability(slot);
  const durationLabel = Number.isFinite(selectedDuration) && selectedDuration > 0
    ? `${selectedDuration} 秒`
    : "页面所选时长";

  let hintState = "info";
  let title = capability.title;
  let detail = capability.detail;

  if (capability.maxSeconds && selectedDuration > capability.maxSeconds) {
    hintState = "warning";
    detail = `${capability.detail} 当前选择 ${durationLabel}，生成时会按页面时长提交；如果模型侧不支持，接口可能会返回时长限制错误。`;
  } else if (capability.maxSeconds) {
    hintState = "ready";
    detail = `${capability.detail} 当前选择 ${durationLabel}，在提示范围内。`;
  }

  node.dataset.state = hintState;
  node.innerHTML = `
    <strong>${escapeHtml(title)}</strong>
    <span>${escapeHtml(detail)}</span>
  `;
}

function getVideoDurationCapability(slot) {
  const vendorId = String(slot.vendorId || "").toLowerCase();
  const modelId = String(slot.modelId || "").toLowerCase();
  const value = `${vendorId} ${String(slot.vendorName || "").toLowerCase()} ${modelId}`;

  if (vendorId === "none" || modelId === "hyperframes-lottie") {
    return {
      title: "本地 HyperFrames",
      detail: "不调用外部视频模型，会按页面选择的总时长渲染。"
    };
  }

  if (modelId.includes("wan2.6")) {
    return {
      title: "已知上限：约 15 秒",
      detail: "Wan 2.6 文生视频常见单段时长为 5/10/15 秒。",
      maxSeconds: 15
    };
  }

  if (modelId.includes("wan2.5")) {
    return {
      title: "已知上限：约 10 秒",
      detail: "Wan 2.5 Preview 常见单段时长为 5/10 秒。",
      maxSeconds: 10
    };
  }

  if (modelId.includes("wan2.2")) {
    return {
      title: "已知上限：约 5 秒",
      detail: "Wan 2.2 系列常见单段时长较短。",
      maxSeconds: 5
    };
  }

  if (modelId.includes("wan2.7")) {
    return {
      title: "当前提示：约 8 秒",
      detail: "Wan 2.7 的账号和接口能力可能不同；页面不会再截断，会按你选择的时长提交。",
      maxSeconds: 8
    };
  }

  if (vendorId === "zhipu-video" || value.includes("cogvideo") || value.includes("bigmodel")) {
    return {
      title: "CogVideoX-Flash：5/10 秒",
      detail: "智谱 CogVideoX-Flash 会按模型支持的 5/10 秒提交；页面选择超过 5 秒时会提交 10 秒。",
      maxSeconds: 10
    };
  }

  if (value.includes("wan") || value.includes("万相") || value.includes("dashscope")) {
    return {
      title: "Wan 模型：未收录该版本上限",
      detail: "会按页面选择的时长提交；如果模型不支持，请根据接口错误调低时长。"
    };
  }

  if (value.includes("ltx") || value.includes("local")) {
    return {
      title: "本地视频模型",
      detail: "最大时长取决于你的本地工作流、显存和节点配置。"
    };
  }

  return {
    title: "未识别模型上限",
    detail: "会按页面选择的时长提交；不同厂商可能有自己的单段时长限制。"
  };
}

function applyVendorPreset(slotId, vendorId) {
  const current = state.modelSlots[slotId] || {};
  const preset = getVendorPreset(slotId, vendorId) || getVendorPreset(slotId, slotMeta[slotId].defaultVendorId);
  const isCustom = preset.id === "custom";

  state.modelSlots[slotId] = {
    vendorId: preset.id,
    vendorName: isCustom ? current.vendorName || preset.name : preset.name,
    mode: isCustom ? "custom" : "preset",
    apiKey: current.apiKey || "",
    baseUrl: isCustom ? current.baseUrl || "" : preset.baseUrl,
    modelId: isCustom ? current.modelId || "" : preset.modelId
  };

  saveModelSlotSettings();
  renderSlot(slotId);
  updateVideoDurationHint();
  clearTestResult(slotId);
}

function syncSlotFromForm(slotId) {
  const item = slotNodes[slotId];
  const preset = getVendorPreset(slotId, item.vendor.value);

  state.modelSlots[slotId] = {
    vendorId: item.vendor.value,
    vendorName: item.vendorName.value.trim() || preset?.name || "自定义",
    mode: item.vendor.value === "custom" ? "custom" : "preset",
    apiKey: item.apiKey.value.trim(),
    baseUrl: item.baseUrl.value.trim(),
    modelId: item.modelId.value.trim()
  };
}

function syncAllModelSlotsFromForm() {
  for (const slotId of modelSlotIds) {
    syncSlotFromForm(slotId);
    renderSlotStatus(slotId);
  }
  saveModelSlotSettings();
  updateVideoDurationHint();
}

async function testCurrentModel(slotId) {
  const item = slotNodes[slotId];
  syncAllModelSlotsFromForm();
  const config = collectModelConfig({ includeSecrets: true });
  const slot = config[slotId];

  item.testButton.disabled = true;
  item.testButton.textContent = "测试中...";
  showTestResult(slotId, "pending", "正在测试当前模型，请稍等。");
  nodes.statusPill.textContent = `测试${slotMeta[slotId].label}`;

  try {
    const response = await fetch("/api/test-model", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        slotId,
        slot
      })
    });
    const data = await response.json();

    if (!response.ok || data.ok === false) {
      throw new Error(data.message || data.error || "模型测试失败");
    }

    showTestResult(slotId, data.status || "success", data.message, data.detail);
    nodes.statusPill.textContent = "模型测试完成";
  } catch (error) {
    showTestResult(slotId, "error", error.message);
    nodes.statusPill.textContent = "模型测试失败";
  } finally {
    item.testButton.disabled = false;
    item.testButton.textContent = "测试当前模型";
  }
}

function showTestResult(slotId, type, message, detail = "") {
  const node = slotNodes[slotId].testResult;
  node.hidden = false;
  node.className = `test-result ${type}`;
  node.innerHTML = `
    <strong>${escapeHtml(message)}</strong>
    ${detail ? `<span>${escapeHtml(detail)}</span>` : ""}
  `;
}

function clearTestResult(slotId) {
  const node = slotNodes[slotId].testResult;
  node.hidden = true;
  node.textContent = "";
  node.className = "test-result";
}

async function generate() {
  syncAllModelSlotsFromForm();
  nodes.generateButton.disabled = true;
  nodes.generateButton.textContent = "创建任务中...";
  nodes.statusPill.textContent = "创建任务";

  try {
    const modelConfig = collectModelConfig({ includeSecrets: true });
    const payload = {
      prompt: nodes.prompt.value,
      providerId: modelConfig.main.vendorId,
      modelId: modelConfig.main.modelId,
      clientProvider: getLegacyClientProviderPayload(modelConfig.main),
      modelConfig,
      videoType: nodes.videoType.value,
      duration: Number(nodes.duration.value),
      tone: nodes.tone.value,
      product: getProductBrief(),
      enhancePrompt: nodes.enhancePrompt.checked,
      renderQuality: "draft"
    };

    if (!state.jobsApiAvailable && state.jobsLoadPromise) {
      await state.jobsLoadPromise;
    }

    const generation = state.jobsApiAvailable
      ? await createGenerationJob(payload)
      : await createLegacyGeneration(payload);

    if (generation.type === "legacy") {
      const legacyJob = createLegacyJobCard(generation.result, payload, modelConfig);
      state.jobs = [legacyJob, ...state.jobs];
      state.selectedJobId = "";
      state.drawerNotice = null;
      renderTaskList();
      openTaskDrawer();
      nodes.statusPill.textContent = "已生成";
      return;
    }

    state.selectedJobId = "";
    state.drawerNotice = null;
    openTaskDrawer();
    startJobPolling();
    await loadJobs();
    nodes.statusPill.textContent = "任务已创建";
  } catch (error) {
    showError(error.message);
    nodes.statusPill.textContent = "生成失败";
  } finally {
    nodes.generateButton.disabled = false;
    nodes.generateButton.innerHTML = '<span aria-hidden="true">✦</span>生成视频';
  }
}

async function createGenerationJob(payload) {
  const jobsResponse = await fetch("/api/jobs", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });
  const jobsData = await readResponseJson(jobsResponse);

  if (jobsResponse.status === 404) {
    state.jobsApiAvailable = false;
    return createLegacyGeneration(payload);
  }

  if (!jobsResponse.ok) {
    throw new Error(jobsData.error || jobsData.message || "生成失败");
  }

  state.jobsApiAvailable = true;
  return {
    type: "job",
    job: jobsData.job
  };
}

async function createLegacyGeneration(payload) {
  nodes.statusPill.textContent = "兼容旧后端";
  const legacyResponse = await fetch("/api/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });
  const legacyData = await readResponseJson(legacyResponse);

  if (!legacyResponse.ok) {
    throw new Error(legacyData.error || legacyData.message || "生成失败");
  }

  return {
    type: "legacy",
    result: legacyData
  };
}

function startJobPolling() {
  if (state.jobsPollTimer) return;
  state.jobsPollTimer = window.setInterval(() => {
    loadJobs();
  }, 5000);
}

function stopJobPolling() {
  if (!state.jobsPollTimer) return;
  window.clearInterval(state.jobsPollTimer);
  state.jobsPollTimer = null;
}

async function loadJobs(options = {}) {
  try {
    const response = await fetch("/api/jobs");
    const data = await readResponseJson(response);

    if (response.status === 404) {
      state.jobsApiAvailable = false;
      stopJobPolling();
      nodes.taskDrawerList.innerHTML = "";
      updateTaskDrawerSummary();
      if (options.announce) {
        nodes.statusPill.textContent = "任务接口未启用";
        showTaskDrawerNotice("任务接口未启用", "当前运行的后端还没有任务列表接口；重启服务后可使用异步任务列表。", "warning");
      }
      return;
    }

    if (!response.ok) {
      throw new Error(data.error || "任务列表获取失败");
    }

    state.jobsApiAvailable = true;
    if (options.startPolling) {
      startJobPolling();
    }

    state.jobs = Array.isArray(data.jobs) ? data.jobs : [];
    renderTaskList();
    syncSelectedJobState();

    if (options.announce) {
      nodes.statusPill.textContent = "任务已刷新";
    }
  } catch (error) {
    if (options.announce) {
      nodes.statusPill.textContent = "刷新失败";
      showTaskDrawerNotice("任务刷新失败", error.message, "error");
    }
  }
}

function openTaskDrawer() {
  state.taskDrawerOpen = true;
  nodes.taskDrawer.hidden = false;
  nodes.taskDrawerBackdrop.hidden = false;
  nodes.taskDrawer.setAttribute("aria-hidden", "false");
  nodes.taskDrawerButton.setAttribute("aria-expanded", "true");
  loadJobs({ startPolling: true });
}

function closeTaskDrawer() {
  state.taskDrawerOpen = false;
  nodes.taskDrawer.hidden = true;
  nodes.taskDrawerBackdrop.hidden = true;
  nodes.taskDrawer.setAttribute("aria-hidden", "true");
  nodes.taskDrawerButton.setAttribute("aria-expanded", "false");
}

async function readResponseJson(response) {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return {
      error: text
    };
  }
}

function syncSelectedJobState() {
  if (!state.selectedJobId) return;
  const job = state.jobs.find((item) => item.id === state.selectedJobId);
  if (!job) return;

  if (job.status === "succeeded") {
    nodes.statusPill.textContent = "视频已生成";
    return;
  }

  if (job.status === "failed") {
    nodes.statusPill.textContent = "生成失败";
    return;
  }

  if (["queued", "running"].includes(job.status)) {
    nodes.statusPill.textContent = "后台生成中";
  }
}

function renderTaskList() {
  updateTaskDrawerSummary();

  const notice = state.drawerNotice
    ? `
      <div class="task-empty" data-state="${escapeAttribute(state.drawerNotice.type)}">
        <strong>${escapeHtml(state.drawerNotice.title)}</strong>
        <span>${escapeHtml(state.drawerNotice.message)}</span>
      </div>
    `
    : "";

  if (state.jobs.length === 0) {
    nodes.taskDrawerList.innerHTML = `
      ${notice}
      <div class="task-empty">
        <strong>暂无历史任务</strong>
        <span>生成视频后，所有任务都会保存在这里，刷新页面也不会丢。</span>
      </div>
    `;
    return;
  }

  nodes.taskDrawerList.innerHTML = state.jobs.map((job) => {
    const statusLabel = getJobStatusLabel(job.status);
    const isExpanded = job.id === state.selectedJobId;
    const elapsedLabel = getJobElapsedLabel(job);
    const durationLabel = `${job.targetVideoSeconds || job.duration || 0} 秒`;
    const videoModel = formatModelName(job.videoModelVendor || job.modelVendor, job.videoModelId || job.modelId);
    const jobTitle = job.title || "视频生成任务";
    const jobSubtitle = `${formatDateTime(job.createdAt)} · ${job.videoType || "auto"}`;
    const detailId = `job-detail-${job.id}`;

    return `
      <article class="task-card" data-status="${escapeAttribute(job.status)}" data-expanded="${String(isExpanded)}">
        <div class="task-card-row">
          <div class="task-brief">
            <strong title="${escapeAttribute(jobTitle)}">${escapeHtml(jobTitle)}</strong>
            <span title="${escapeAttribute(jobSubtitle)}">${escapeHtml(jobSubtitle)}</span>
          </div>
          <div class="task-brief-meta">
            <span title="${escapeAttribute(durationLabel)}">${escapeHtml(durationLabel)}</span>
            <span title="${escapeAttribute(elapsedLabel)}">${escapeHtml(elapsedLabel)}</span>
            <span title="${escapeAttribute(videoModel)}">${escapeHtml(videoModel)}</span>
          </div>
          <b class="task-status">${escapeHtml(statusLabel)}</b>
          <button
            class="ghost-button small task-detail-button"
            type="button"
            data-action="toggle-job-detail"
            data-job-id="${escapeAttribute(job.id)}"
            aria-expanded="${String(isExpanded)}"
            aria-controls="${escapeAttribute(detailId)}"
          >${isExpanded ? "收起详情" : "查看详情"}</button>
        </div>
        <div class="task-detail-panel" id="${escapeAttribute(detailId)}" ${isExpanded ? "" : "hidden"}>
          ${renderTaskDetail(job)}
        </div>
      </article>
    `;
  }).join("");

  nodes.taskDrawerList.innerHTML = `${notice}${nodes.taskDrawerList.innerHTML}`;
}

function updateTaskDrawerSummary() {
  const total = state.jobs.length;
  const running = state.jobs.filter((job) => job.status === "queued" || job.status === "running").length;
  const completed = state.jobs.filter((job) => job.status === "succeeded").length;
  const failed = state.jobs.filter((job) => job.status === "failed").length;

  nodes.taskDrawerBadge.textContent = String(running || total);
  nodes.taskDrawerSummary.textContent = total === 0
    ? "暂无历史任务"
    : `全部 ${total} · 进行中 ${running} · 已完成 ${completed} · 失败 ${failed}`;
}

function getJobModelLines(job) {
  return [
    {
      label: "主模型",
      value: formatModelName(job.mainModelVendor, job.mainModelId)
    },
    {
      label: "音频",
      value: formatModelName(job.audioModelVendor, job.audioModelId)
    },
    {
      label: "视频",
      value: formatModelName(job.videoModelVendor || job.modelVendor, job.videoModelId || job.modelId)
    }
  ];
}

function formatModelName(vendor, modelId) {
  const parts = [vendor, modelId].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : "未记录";
}

function getJobElapsedLabel(job) {
  const elapsedMs = Number(job.generationElapsedMs || job.elapsedMs || 0);
  if (job.status === "queued" && !job.startedAt) {
    return `等待 ${formatElapsedTime(Date.now() - Date.parse(job.createdAt || new Date().toISOString()))}`;
  }
  if (job.status === "running") {
    return `已运行 ${formatElapsedTime(elapsedMs)}`;
  }
  if (job.status === "succeeded" || job.status === "failed") {
    return `耗时 ${formatElapsedTime(elapsedMs)}`;
  }
  return `耗时 ${formatElapsedTime(elapsedMs)}`;
}

function formatElapsedTime(milliseconds) {
  const totalSeconds = Math.max(0, Math.round(Number(milliseconds || 0) / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes <= 0) return `${seconds} 秒`;
  return `${minutes} 分 ${String(seconds).padStart(2, "0")} 秒`;
}

function getJobVideoUrl(job) {
  return job.publicUrl || job.downloadUrl || job.result?.video?.publicUrl || job.result?.video?.downloadUrl || "";
}

function renderTaskDetail(job) {
  const isDone = job.status === "succeeded" && job.result;
  const isActive = job.status === "queued" || job.status === "running";
  const message = job.status === "failed"
    ? job.errorMessage || job.progressMessage || "任务失败"
    : job.progressMessage || "任务处理中";
  const videoUrl = getJobVideoUrl(job);
  const modelRows = getJobModelLines(job).map((line) => `
    <span>${escapeHtml(line.label)}</span>
    <strong title="${escapeAttribute(line.value)}">${escapeHtml(line.value)}</strong>
  `).join("");
  const providerTask = job.providerTaskId
    ? `<div class="task-meta"><span>平台任务</span><code title="${escapeAttribute(job.providerTaskId)}">${escapeHtml(job.providerTaskId)}</code></div>`
    : "";
  const preview = isDone && videoUrl
    ? `<video class="task-preview" src="${escapeAttribute(videoUrl)}" controls playsinline preload="metadata"></video>`
    : "";
  const action = isDone
    ? `<a class="secondary-button small task-download" href="${escapeAttribute(job.downloadUrl || job.publicUrl || videoUrl)}" download>下载视频</a>`
    : `<button class="ghost-button small" type="button" disabled>${isActive ? "等待完成" : "无法查看"}</button>`;

  return `
    <p class="task-progress">${escapeHtml(message)}</p>
    <div class="task-models">${modelRows}</div>
    ${providerTask}
    ${preview}
    <div class="task-actions">${action}</div>
    <details class="task-fold">
      <summary>提示词</summary>
      <pre>${escapeHtml(getJobPromptText(job))}</pre>
    </details>
    <details class="task-fold">
      <summary>分镜 JSON</summary>
      <pre>${escapeHtml(getJobStoryboardJson(job))}</pre>
    </details>
  `;
}

function getJobPromptText(job) {
  const storyboard = job.storyboard || job.result?.storyboard || {};
  const originalPrompt = storyboard.originalPrompt || job.prompt || job.request?.prompt || storyboard.prompt || "未记录提示词";
  const enhancedPrompt = storyboard.promptEnhancement?.enhancedPrompt;

  if (enhancedPrompt && enhancedPrompt !== originalPrompt) {
    return `原始提示词：\n${originalPrompt}\n\n优化后提示词：\n${enhancedPrompt}`;
  }

  return originalPrompt;
}

function getJobStoryboardJson(job) {
  const storyboard = job.storyboard || job.result?.storyboard || null;
  if (!storyboard) return "暂无分镜 JSON";
  return JSON.stringify(storyboard, null, 2);
}

function createLegacyJobCard(result, payload, modelConfig) {
  const now = new Date().toISOString();
  const video = result.video || {};

  return {
    id: `legacy-${Date.now()}`,
    status: "succeeded",
    title: result.storyboard?.title || "兼容模式生成结果",
    prompt: payload.prompt || "",
    videoType: payload.videoType || "auto",
    duration: Number(payload.duration || result.storyboard?.duration || 0),
    targetVideoSeconds: Number(payload.duration || result.storyboard?.duration || 0),
    generationElapsedMs: 0,
    elapsedMs: 0,
    mainModelVendor: modelConfig.main?.vendorName || "",
    mainModelId: modelConfig.main?.modelId || "",
    audioModelVendor: modelConfig.audio?.vendorName || "",
    audioModelId: modelConfig.audio?.modelId || "",
    videoModelVendor: modelConfig.video?.vendorName || "",
    videoModelId: modelConfig.video?.modelId || "",
    providerTaskId: result.storyboard?.videoIntegration?.taskId || "",
    progressMessage: "旧版后端兼容生成结果，仅保留在当前页面任务抽屉中。",
    publicUrl: video.publicUrl || "",
    downloadUrl: video.downloadUrl || video.publicUrl || "",
    request: {
      videoType: payload.videoType,
      duration: payload.duration,
      modelConfig
    },
    result,
    createdAt: now,
    updatedAt: now,
    startedAt: now,
    completedAt: now
  };
}

function showTaskDrawerNotice(title, message, type = "info") {
  state.drawerNotice = { title, message, type };
  renderTaskList();
  openTaskDrawer();
}

function handleTaskListClick(event) {
  const trigger = event.target.closest("[data-action='toggle-job-detail']");
  if (!trigger) return;

  const job = state.jobs.find((item) => item.id === trigger.dataset.jobId);
  if (!job) return;
  toggleJobDetail(job);
}

function toggleJobDetail(job, options = {}) {
  state.selectedJobId = state.selectedJobId === job.id ? "" : job.id;
  renderTaskList();

  if (options.announce !== false) {
    nodes.statusPill.textContent = state.selectedJobId ? "已展开任务" : "已收起任务";
  }
}

function getJobStatusLabel(status) {
  const labels = {
    queued: "排队中",
    running: "生成中",
    succeeded: "已完成",
    failed: "失败"
  };
  return labels[status] || "未知";
}

function collectModelConfig(options = {}) {
  const config = {};

  for (const slotId of modelSlotIds) {
    syncSlotFromForm(slotId);
    const slot = state.modelSlots[slotId];
    const entry = {
      slot: slotId,
      slotName: slotMeta[slotId].label,
      vendorId: slot.vendorId,
      vendorName: slot.vendorName,
      mode: slot.mode,
      baseUrl: slot.baseUrl,
      modelId: slot.modelId,
      apiKeySource: "browser-localStorage",
      apiKeySet: Boolean(slot.apiKey)
    };
    if (options.includeSecrets) {
      entry.apiKey = slot.apiKey;
    }
    config[slotId] = entry;
  }

  saveModelSlotSettings();
  return config;
}

function getLegacyClientProviderPayload(mainSlot) {
  return {
    id: mainSlot.vendorId,
    name: mainSlot.vendorName,
    baseUrl: mainSlot.baseUrl,
    apiKeySource: "browser-localStorage",
    apiKeySet: mainSlot.apiKeySet,
    model: {
      id: mainSlot.modelId
    }
  };
}

function getProductBrief() {
  return {
    name: nodes.productName.value,
    audience: nodes.productAudience.value,
    sellingPoints: nodes.productSellingPoints.value,
    cta: nodes.productCta.value
  };
}

function formatDateTime(value) {
  if (!value) return "刚刚";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "刚刚";
  return date.toLocaleString("zh-CN", {
    hour12: false,
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function showError(message) {
  showTaskDrawerNotice("生成时遇到问题", message, "error");
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/`/g, "&#96;");
}
