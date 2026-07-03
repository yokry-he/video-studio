const providers = [
  {
    id: "deepseek",
    name: "DeepSeek",
    badge: "默认",
    accent: "#4ebfa4",
    apiKeyEnv: "DEEPSEEK_API_KEY",
    models: [
      {
        id: "deepseek-v4-pro",
        name: "DeepSeek V4 Pro",
        role: "主导演 / 代码生成",
        strengths: ["复杂分镜", "HyperFrames 代码", "错误修复"]
      },
      {
        id: "deepseek-v4-flash",
        name: "DeepSeek V4 Flash",
        role: "快速草稿",
        strengths: ["低成本", "标题", "短文案"]
      }
    ]
  },
  {
    id: "qwen",
    name: "通义千问",
    badge: "全家桶",
    accent: "#5aa9e6",
    apiKeyEnv: "DASHSCOPE_API_KEY",
    models: [
      {
        id: "qwen3-coder-plus",
        name: "Qwen3 Coder Plus",
        role: "代码 / 结构化生成",
        strengths: ["前端代码", "结构化 JSON", "国产生态"]
      },
      {
        id: "qwen3-tts-flash",
        name: "Qwen3 TTS Flash",
        role: "配音预留",
        strengths: ["中文口播", "低延迟", "旁白"]
      }
    ]
  },
  {
    id: "kimi",
    name: "Kimi",
    badge: "长上下文",
    accent: "#9b8ee8",
    apiKeyEnv: "KIMI_API_KEY",
    models: [
      {
        id: "kimi-k2.6",
        name: "Kimi K2.6",
        role: "长脚本 / 资料整理",
        strengths: ["长视频脚本", "讲稿整理", "多段内容"]
      }
    ]
  },
  {
    id: "zhipu",
    name: "智谱",
    badge: "Agent",
    accent: "#f5a7c8",
    apiKeyEnv: "BIGMODEL_API_KEY",
    models: [
      {
        id: "glm-5.1",
        name: "GLM 5.1",
        role: "Agent / 工程任务",
        strengths: ["项目自动化", "流程规划", "代码修复"]
      },
      {
        id: "glm-tts",
        name: "GLM TTS",
        role: "配音预留",
        strengths: ["中文 TTS", "轻量接入", "旁白"]
      }
    ]
  },
  {
    id: "minimax",
    name: "MiniMax",
    badge: "声音",
    accent: "#f2b84b",
    apiKeyEnv: "MINIMAX_API_KEY",
    models: [
      {
        id: "speech-02-hd",
        name: "Speech 02 HD",
        role: "高质配音预留",
        strengths: ["音色", "解说", "声音克隆"]
      },
      {
        id: "hailuo-video",
        name: "Hailuo Video",
        role: "素材视频预留",
        strengths: ["短视频素材", "背景片段", "镜头生成"]
      }
    ]
  }
];

const presets = {
  pet: {
    name: "萌宠动物短片",
    rhythm: "自然动作、连续镜头、可爱但不拟人化",
    sceneNames: ["暖阳静卧", "小鸟掠过", "捕猎姿态", "追逐跳跃"]
  },
  story: {
    name: "剧情短片",
    rhythm: "起因、转折、行动、收束，强调镜头叙事",
    sceneNames: ["建立场景", "突发转折", "角色行动", "情绪收束"]
  },
  cinematic: {
    name: "电影镜头",
    rhythm: "光影、运镜、主体动作、氛围递进",
    sceneNames: ["环境开场", "主体入镜", "镜头推进", "氛围定格"]
  },
  tutorial: {
    name: "教学视频",
    rhythm: "清楚、轻快、每段都给一个可执行动作",
    sceneNames: ["开场定位", "核心步骤", "常见误区", "快速口诀"]
  },
  product: {
    name: "产品介绍",
    rhythm: "先痛点再亮点，最后落到使用场景",
    sceneNames: ["问题", "能力", "流程", "结果"]
  },
  nonsense: {
    name: "无厘头解说",
    rhythm: "认真解释离谱内容，反差感要强",
    sceneNames: ["离谱提问", "强行建模", "荒诞实验", "认真总结"]
  },
  knowledge: {
    name: "知识科普",
    rhythm: "概念拆解、例子、对比、结论",
    sceneNames: ["概念", "类比", "拆解", "记忆点"]
  }
};

export function getProviders() {
  return providers;
}

export async function generateStoryboardWithMainModel(input) {
  let fallbackStoryboard = generateStoryboard(input);
  const mainSlot = fallbackStoryboard.models.main;
  const mainCallSlot = buildModelCallSlot(input.modelConfig?.main, mainSlot);
  const promptEnhancementEnabled = Boolean(input.enhancePrompt);
  let workingInput = input;

  if (promptEnhancementEnabled) {
    if (!mainCallSlot.apiKey) {
      throw new Error("已开启提示词优化，请先填写主模型 API Key，或关闭“先用主模型优化提示词”。");
    }
    if (!mainCallSlot.baseUrl || !mainCallSlot.modelId) {
      throw new Error("已开启提示词优化，但主模型缺少 Base URL 或模型 ID。");
    }

    const originalPrompt = normalizePrompt(input.videoType === "product" ? buildProductPrompt(input.prompt, normalizeProduct(input.product)) : input.prompt);
    const enhancedPrompt = await requestEnhancedVideoPrompt(input, fallbackStoryboard, mainCallSlot);
    workingInput = {
      ...input,
      prompt: enhancedPrompt
    };
    fallbackStoryboard = generateStoryboard(workingInput);
    fallbackStoryboard.originalPrompt = originalPrompt;
    fallbackStoryboard.promptEnhancement = {
      enabled: true,
      used: true,
      vendorName: mainCallSlot.vendorName,
      modelId: mainCallSlot.modelId,
      originalPrompt,
      enhancedPrompt
    };
  } else {
    fallbackStoryboard.promptEnhancement = {
      enabled: false,
      used: false
    };
  }

  if (!mainCallSlot.apiKey) {
    fallbackStoryboard.modelCalls = {
      main: {
        used: false,
        reason: "no-main-api-key",
        vendorName: mainCallSlot.vendorName,
        modelId: mainCallSlot.modelId
      }
    };
    return fallbackStoryboard;
  }

  if (!mainCallSlot.baseUrl || !mainCallSlot.modelId) {
    throw new Error("主模型缺少 Base URL 或模型 ID，无法生成分镜。");
  }

  const payload = await requestStoryboardJson(workingInput, fallbackStoryboard, mainCallSlot);
  const storyboard = mergeModelStoryboard(fallbackStoryboard, payload);
  storyboard.generationMode = "main-model";
  storyboard.promptEnhancement = fallbackStoryboard.promptEnhancement;
  if (fallbackStoryboard.originalPrompt) {
    storyboard.originalPrompt = fallbackStoryboard.originalPrompt;
  }
  storyboard.modelCalls = {
    main: {
      used: true,
      tasks: promptEnhancementEnabled ? ["prompt-enhancement", "storyboard"] : ["storyboard"],
      vendorName: mainCallSlot.vendorName,
      modelId: mainCallSlot.modelId
    }
  };
  return storyboard;
}

function buildModelCallSlot(rawSlot, publicSlot) {
  const value = rawSlot && typeof rawSlot === "object" ? rawSlot : {};
  return {
    ...publicSlot,
    vendorName: String(value.vendorName || publicSlot.vendorName || "").trim(),
    baseUrl: String(value.baseUrl || publicSlot.baseUrl || "").trim(),
    modelId: String(value.modelId || publicSlot.modelId || "").trim(),
    apiKey: String(value.apiKey || "").trim()
  };
}

export function generateStoryboard(input) {
  const provider = providers.find((item) => item.id === input.providerId) || providers[0];
  const modelConfig = normalizeModelConfig(input.modelConfig, input.clientProvider, provider, input.modelId);
  const product = normalizeProduct(input.product);
  const requestedVideoType = String(input.videoType || "auto").trim() || "auto";
  const prompt = normalizePrompt(requestedVideoType === "product" ? buildProductPrompt(input.prompt, product) : input.prompt);
  const videoType = resolveVideoType(requestedVideoType, prompt);
  const preset = presets[videoType] || presets.story;
  const creativeStyle = detectCreativeStyle(prompt, videoType);
  const duration = Number(input.duration || 48);
  const sceneCount = 4;
  const sceneDuration = Math.round((duration / sceneCount) * 10) / 10;
  const tone = input.tone || "轻快、清楚、有一点可爱";
  const keywords = extractKeywords(prompt);

  const scenes = preset.sceneNames.map((name, index) => {
    const start = Math.round(index * sceneDuration * 10) / 10;
    const isLast = index === sceneCount - 1;
    const currentDuration = isLast ? Math.round((duration - start) * 10) / 10 : sceneDuration;
    const keyword = keywords[index % keywords.length];

    return {
      id: `scene-${index + 1}`,
      title: buildSceneTitle(name, keyword, videoType, index, product, creativeStyle),
      start,
      duration: currentDuration,
      voiceover: buildVoiceover(name, keyword, prompt, videoType, index, product, creativeStyle),
      caption: buildCaption(name, keyword, index, videoType, product, creativeStyle),
      visual: {
        layout: index % 2 === 0 ? "left-copy-right-orbit" : "center-stack",
        palette: index % 2 === 0 ? "mint-sky" : "pink-butter",
        theme: creativeStyle,
        character: buildCharacter(index, creativeStyle),
        stickers: buildStickers(index, creativeStyle),
        lottieAction: buildLottieAction(index, creativeStyle),
        transition: index === 0 ? "soft-pop" : "paper-slide"
      }
    };
  });

  const storyboardProvider = {
    id: modelConfig.main.vendorId,
    name: modelConfig.main.vendorName,
    modelId: modelConfig.main.modelId,
    apiKeySource: modelConfig.main.apiKeySource,
    apiKeySet: modelConfig.main.apiKeySet,
    baseUrl: modelConfig.main.baseUrl
  };

  if (modelConfig.main.apiKeySource !== "browser-localStorage") {
    storyboardProvider.apiKeyEnv = provider.apiKeyEnv;
  }

  return {
    id: createProjectId(prompt),
    title: input.title?.trim() || (videoType === "product" ? `${product.name} 产品介绍` : `${preset.name}: ${keywords.slice(0, 2).join(" + ")}`),
    prompt,
    requestedVideoType,
    videoType,
    product: videoType === "product" ? product : undefined,
    provider: storyboardProvider,
    models: modelConfig,
    videoIntegration: buildVideoIntegration(modelConfig.video),
    generationMode: "mock-first",
    visualTheme: creativeStyle,
    duration,
    tone,
    lottie: {
      source: "generated-inline",
      style: "soft pulse, orbit dots, progress ring"
    },
    scenes
  };
}

async function requestEnhancedVideoPrompt(input, fallbackStoryboard, mainSlot) {
  const product = normalizeProduct(input.product);
  const promptContext = input.videoType === "product"
    ? buildProductPrompt(input.prompt, product)
    : normalizePrompt(input.prompt);
  const payload = await requestMainModelJson(mainSlot, [
    {
      role: "system",
      content: [
        "你是视频生成模型提示词优化师。只输出 JSON，不要 Markdown。",
        "目标：把用户的简短描述改写成适合文生视频模型的高质量中文提示词。",
        "JSON 结构必须是：{\"prompt\":\"...\"}。",
        "优化后的 prompt 要包含主体、动作、场景、镜头、风格、节奏、避免事项。不要写成网页 UI、PPT、卡片或纯文字排版。"
      ].join("\n")
    },
        {
          role: "user",
          content: [
            `视频类型：${fallbackStoryboard.videoType || input.videoType || "story"}`,
            `用户选择：${fallbackStoryboard.requestedVideoType || input.videoType || "auto"}`,
            `目标时长：${fallbackStoryboard.duration} 秒`,
            `语气：${fallbackStoryboard.tone}`,
            `原始描述：${promptContext}`,
        "请输出一个可以直接交给视频模型的专业提示词。"
      ].join("\n")
    }
  ], 0.8);
  const enhancedPrompt = cleanText(payload.prompt || payload.enhancedPrompt || payload.videoPrompt, "");

  if (!enhancedPrompt) {
    throw new Error("主模型没有返回可用的优化提示词。");
  }

  return enhancedPrompt;
}

async function requestStoryboardJson(input, fallbackStoryboard, mainSlot) {
  return await requestMainModelJson(mainSlot, [
    {
      role: "system",
      content: [
        "你是短视频分镜导演。只输出 JSON，不要 Markdown。",
        "JSON 结构必须是：{\"title\":\"...\",\"scenes\":[{\"title\":\"...\",\"voiceover\":\"...\",\"caption\":\"...\",\"visual\":{\"theme\":\"default 或 animal-meme\",\"character\":\"...\",\"stickers\":[\"...\"],\"lottieAction\":\"...\",\"transition\":\"soft-pop 或 paper-slide\"}}]}。",
        "必须输出 4 个 scenes。voiceover 用中文，适合口播；画面描述要具体，避免空泛网页卡片。"
      ].join("\n")
    },
        {
          role: "user",
          content: [
            `视频类型：${fallbackStoryboard.videoType || input.videoType || "story"}`,
            `用户选择：${fallbackStoryboard.requestedVideoType || input.videoType || "auto"}`,
            `目标时长：${fallbackStoryboard.duration} 秒`,
            `语气：${fallbackStoryboard.tone}`,
        `用户提示词：${fallbackStoryboard.prompt}`,
        "请生成适合直接制作短视频的分镜 JSON。"
      ].join("\n")
    }
  ], 0.7);
}

async function requestMainModelJson(mainSlot, messages, temperature) {
  const response = await fetch(getChatEndpoint(mainSlot.baseUrl), {
    method: "POST",
    headers: buildJsonHeaders(mainSlot.apiKey),
    body: JSON.stringify({
      model: mainSlot.modelId,
      messages,
      response_format: { type: "json_object" },
      temperature
    })
  });
  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.error) {
    throw new Error(data.error?.message || data.message || `主模型接口返回 ${response.status}`);
  }

  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("主模型没有返回内容。");
  return parseJsonObject(content);
}

function mergeModelStoryboard(fallbackStoryboard, payload) {
  const scenes = Array.isArray(payload.scenes) ? payload.scenes : [];
  const normalizedScenes = fallbackStoryboard.scenes.map((fallbackScene, index) => {
    const scene = scenes[index] && typeof scenes[index] === "object" ? scenes[index] : {};
    const visual = scene.visual && typeof scene.visual === "object" ? scene.visual : {};

    return {
      ...fallbackScene,
      title: cleanText(scene.title, fallbackScene.title),
      voiceover: cleanText(scene.voiceover, fallbackScene.voiceover),
      caption: cleanText(scene.caption, fallbackScene.caption),
      visual: {
        ...fallbackScene.visual,
        theme: cleanText(visual.theme, fallbackScene.visual.theme),
        character: cleanText(visual.character, fallbackScene.visual.character),
        stickers: Array.isArray(visual.stickers)
          ? visual.stickers.map((item) => String(item).trim()).filter(Boolean).slice(0, 4)
          : fallbackScene.visual.stickers,
        lottieAction: cleanText(visual.lottieAction, fallbackScene.visual.lottieAction),
        transition: cleanText(visual.transition, fallbackScene.visual.transition)
      }
    };
  });

  return {
    ...fallbackStoryboard,
    title: cleanText(payload.title, fallbackStoryboard.title),
    scenes: normalizedScenes
  };
}

function getChatEndpoint(baseUrl) {
  const value = String(baseUrl || "").trim().replace(/\/+$/, "");
  if (value.endsWith("/chat/completions")) return value;
  return `${value}/chat/completions`;
}

function buildJsonHeaders(apiKey) {
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json"
  };
}

function parseJsonObject(content) {
  const value = String(content || "").trim();
  try {
    return JSON.parse(value);
  } catch {
    const match = value.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("主模型返回内容不是有效 JSON。");
    return JSON.parse(match[0]);
  }
}

function cleanText(value, fallback = "") {
  const text = String(value || "").trim();
  return text || fallback;
}

function buildVideoIntegration(videoModel) {
  const isLocal = videoModel.vendorId === "none" || videoModel.modelId === "hyperframes-lottie";
  return {
    requested: !isLocal,
    used: false,
    vendorId: videoModel.vendorId,
    vendorName: videoModel.vendorName,
    modelId: videoModel.modelId,
    reason: isLocal
      ? "当前使用本地 HyperFrames + Lottie 渲染。"
      : "当前版本只保存视频模型配置，尚未调用外部视频模型生成素材。Wan I2V 还需要首帧图片或参考素材。"
  };
}

function normalizeModelConfig(modelConfig, clientProvider, fallbackProvider, fallbackModelId) {
  const legacyProvider = normalizeClientProvider(clientProvider, fallbackProvider);
  const legacyModel = legacyProvider.model || fallbackProvider.models.find((item) => item.id === fallbackModelId) || fallbackProvider.models[0] || {};
  const fallback = {
    main: {
      slot: "main",
      slotName: "主模型",
      vendorId: legacyProvider.id,
      vendorName: legacyProvider.name,
      mode: "preset",
      baseUrl: legacyProvider.baseUrl,
      modelId: legacyModel.id || "model",
      apiKeySource: legacyProvider.apiKeySource,
      apiKeySet: legacyProvider.apiKeySet
    },
    audio: {
      slot: "audio",
      slotName: "音频模型",
      vendorId: "not-configured",
      vendorName: "未配置音频模型",
      mode: "preset",
      baseUrl: "",
      modelId: "audio-not-configured",
      apiKeySource: "browser-localStorage",
      apiKeySet: false
    },
    video: {
      slot: "video",
      slotName: "视频模型",
      vendorId: "none",
      vendorName: "不用视频模型",
      mode: "preset",
      baseUrl: "",
      modelId: "hyperframes-lottie",
      apiKeySource: "browser-localStorage",
      apiKeySet: false
    }
  };
  const config = modelConfig && typeof modelConfig === "object" ? modelConfig : {};

  return {
    main: normalizeModelSlot(config.main, fallback.main),
    audio: normalizeModelSlot(config.audio, fallback.audio),
    video: normalizeModelSlot(config.video, fallback.video)
  };
}

function normalizeModelSlot(slot, fallback) {
  const value = slot && typeof slot === "object" ? slot : {};
  const nestedModel = value.model && typeof value.model === "object" ? value.model : {};

  return {
    slot: String(value.slot || fallback.slot).trim(),
    slotName: String(value.slotName || fallback.slotName).trim(),
    vendorId: String(value.vendorId || value.id || fallback.vendorId).trim(),
    vendorName: String(value.vendorName || value.name || fallback.vendorName).trim(),
    mode: value.mode === "custom" ? "custom" : fallback.mode || "preset",
    baseUrl: String(value.baseUrl || fallback.baseUrl || "").trim(),
    modelId: String(value.modelId || nestedModel.id || fallback.modelId || "model").trim(),
    apiKeySource: String(value.apiKeySource || fallback.apiKeySource || "browser-localStorage").trim(),
    apiKeySet: typeof value.apiKeySet === "boolean" ? value.apiKeySet : Boolean(fallback.apiKeySet)
  };
}

function normalizeClientProvider(clientProvider, fallbackProvider) {
  if (!clientProvider || typeof clientProvider !== "object") {
    return {
      id: fallbackProvider.id,
      name: fallbackProvider.name,
      baseUrl: "",
      apiKeySource: "not-configured",
      apiKeySet: false,
      model: null
    };
  }

  const model = clientProvider.model && typeof clientProvider.model === "object"
    ? {
      id: String(clientProvider.model.id || "").trim() || fallbackProvider.models[0]?.id || "model"
    }
    : null;

  return {
    id: String(clientProvider.id || fallbackProvider.id).trim(),
    name: String(clientProvider.name || fallbackProvider.name).trim(),
    baseUrl: String(clientProvider.baseUrl || "").trim(),
    apiKeySource: "browser-localStorage",
    apiKeySet: Boolean(clientProvider.apiKeySet),
    model
  };
}

function normalizePrompt(prompt) {
  const value = String(prompt || "").trim();
  if (value.length > 0) return value;
  return "做一个 Codex 使用技巧教学视频，适合中国国内开发者，节奏清楚，画面轻快。";
}

function normalizeProduct(product = {}) {
  const sellingPoints = Array.isArray(product.sellingPoints)
    ? product.sellingPoints
    : String(product.sellingPoints || "")
      .split(/[\n,，、]/)
      .map((item) => item.trim())
      .filter(Boolean);

  return {
    name: String(product.name || "AI 视频工作台").trim(),
    audience: String(product.audience || "内容创作者和开发者").trim(),
    sellingPoints: sellingPoints.length > 0 ? sellingPoints.slice(0, 4) : ["提示词生成分镜", "Lottie 动画", "HyperFrames 渲染", "模型可选"],
    cta: String(product.cta || "现在开始生成你的第一条视频").trim()
  };
}

function buildProductPrompt(prompt, product) {
  const base = String(prompt || "").trim();
  const brief = `产品名：${product.name}。目标用户：${product.audience}。核心卖点：${product.sellingPoints.join("、")}。行动号召：${product.cta}。`;
  return base ? `${base}\n${brief}` : brief;
}

function extractKeywords(prompt) {
  const cleaned = prompt
    .replace(/[，。！？、,.!?]/g, " ")
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .filter((part) => part.length > 1);

  const fallback = ["提示词", "分镜", "Lottie", "视频"];
  return [...new Set(cleaned)].slice(0, 8).concat(fallback).slice(0, 8);
}

function resolveVideoType(videoType, prompt) {
  if (videoType && videoType !== "auto") return videoType;

  const value = String(prompt || "").toLowerCase();
  if (hasAny(value, ["产品", "卖点", "用户", "行动号召", "官网", "介绍这款"])) return "product";
  if (hasAny(value, ["教学", "教程", "如何", "步骤", "技巧", "codex", "使用"])) return "tutorial";
  if (hasAny(value, ["科普", "知识", "原理", "为什么", "概念", "解释"])) return "knowledge";
  if (hasAny(value, ["意大利面", "混凝土", "无厘头", "沙雕", "离谱", "热梗", "搞笑"])) return "nonsense";
  if (hasAny(value, ["猫", "狗", "鸟", "小鸟", "兔", "动物", "宠物", "布偶", "追", "跳", "捕猎"])) return "pet";
  if (hasAny(value, ["电影", "镜头", "光影", "运镜", "特写", "慢镜头", "氛围"])) return "cinematic";
  return "story";
}

function detectCreativeStyle(prompt, videoType) {
  const value = `${prompt} ${videoType}`.toLowerCase();
  const memeHints = ["拟人", "直立", "表情包", "软萌", "沙雕", "热梗", "网红", "搞笑", "戏精"];
  const animalHints = ["动物", "小动物", "猫", "狗", "兔", "熊", "狐狸", "鸟", "小鸟", "宠物", "布偶"];
  if (memeHints.some((hint) => value.includes(hint))) return "animal-meme";
  if (videoType === "pet" || animalHints.some((hint) => value.includes(hint))) return "pet-natural";
  if (videoType === "cinematic") return "cinematic";
  return "default";
}

function hasAny(value, hints) {
  return hints.some((hint) => value.includes(hint));
}

function buildSceneTitle(name, keyword, videoType, index, product, creativeStyle) {
  if (creativeStyle === "pet-natural") {
    const titles = ["布偶猫晒太阳", "小鸟飞过头顶", "捕猎本能苏醒", "追逐跳跃瞬间"];
    return `${name}: ${titles[index]}`;
  }
  if (creativeStyle === "animal-meme") {
    const titles = ["小动物直立上班", "客厅热梗大会", "表情包贴纸暴走", "离谱动作大合照"];
    return `${name}: ${titles[index]}`;
  }
  if (videoType === "nonsense") {
    const jokes = ["意大利面拌 36 号混凝土", "把键盘腌进月光里", "给云朵安装进度条", "用认真口吻收尾"];
    return `${name}: ${jokes[index]}`;
  }
  if (videoType === "product") {
    const titles = [
      `${name}: ${product.audience} 的低效时刻`,
      `${name}: ${product.name}`,
      `${name}: 从提示词到视频工程`,
      `${name}: ${product.cta}`
    ];
    return titles[index];
  }
  if (videoType === "story") {
    const titles = ["平静开端", "意外发生", "行动展开", "故事定格"];
    return `${name}: ${titles[index]}`;
  }
  if (videoType === "cinematic") {
    const titles = ["宽镜开场", "主体特写", "跟拍推进", "光影收束"];
    return `${name}: ${titles[index]}`;
  }
  return `${name}: ${keyword}`;
}

function buildVoiceover(name, keyword, prompt, videoType, index, product, creativeStyle) {
  if (creativeStyle === "pet-natural") {
    const lines = [
      "午后的阳光洒在窗边，一只布偶猫懒懒地趴着晒太阳，毛发被光线照得柔软蓬松。",
      "忽然，一只小鸟从它头顶轻快掠过，猫咪抬起头，耳朵微微转动，目光紧紧跟随那道影子。",
      "下一秒，它压低身体，尾巴轻轻摆动，眼神变得专注，捕猎的本能在安静的阳光里被唤醒。",
      "猫咪轻快地追出去，边跑边跳，追逐小鸟的动作灵活又可爱，画面在明亮的跃起瞬间定格。"
    ];
    return lines[index];
  }
  if (creativeStyle === "animal-meme") {
    const lines = [
      "镜头打开，一只小动物突然直立行走，手里还拎着迷你公文包，表情认真得像要去开年度复盘会。",
      "它模仿人类刷手机、挤地铁、假装很忙，旁边贴纸疯狂弹出：这合理吗，这很难评。",
      "下一秒，软萌小伙伴们开始复刻网络热梗，动作越离谱，表情越戏精，仿佛全屋都在参加搞笑挑战赛。",
      "最后全员定格成表情包大合照：软萌是真的，沙雕也是真的，这条短视频主打一个笑点密度超标。"
    ];
    return lines[index];
  }
  if (videoType === "nonsense") {
    const lines = [
      `今天我们严肃讨论一个问题：${keyword} 为什么能和意大利面拌 36 号混凝土和平共处。`,
      "第一步，不要慌。先把离谱问题拆成输入、动画、旁白和渲染四个小盒子。",
      "第二步，让 Lottie 负责眨眼，让 HyperFrames 负责时间线，模型负责一本正经地胡说八道。",
      "最后你会发现，只要结构足够清楚，连荒诞都能剪成一条像样的视频。"
    ];
    return lines[index];
  }
  if (videoType === "product") {
    const points = product.sellingPoints;
    const lines = [
      `${product.audience} 做视频时，最慢的往往不是想法，而是把想法拆成脚本、画面、字幕和节奏。`,
      `${product.name} 把这件事变简单：${points.slice(0, 3).join("、")}，让一个提示词变成可编辑的视频方案。`,
      `输入产品信息后，系统会生成结构化分镜，再编译成 HyperFrames 页面，Lottie 动画负责强调重点，时间线负责稳定输出。`,
      `最后渲染成 MP4，用于官网演示、产品介绍或社媒发布。${product.cta}。`
    ];
    return lines[index];
  }
  if (videoType === "story") {
    const lines = [
      `故事从一个清晰的场景开始：${prompt}`,
      "一个意外细节打破平静，主角的注意力被瞬间吸引，画面开始产生方向感。",
      "镜头跟随主角行动，动作、环境和节奏一起推进，让观众自然进入故事。",
      "最后在一个有记忆点的画面上收束，让这段短片留下明确的情绪。"
    ];
    return lines[index];
  }
  if (videoType === "cinematic") {
    const lines = [
      `用宽镜头建立环境和光影，让观众先感受到这条视频的氛围：${prompt}`,
      "镜头慢慢靠近主体，捕捉细节、表情和动作，让画面更有电影感。",
      "跟随运动制造节奏变化，前景和背景产生层次，主体动作保持清晰。",
      "最后用一个稳定的定格或缓慢拉远完成收束，让画面留有余韵。"
    ];
    return lines[index];
  }

  const lines = [
    `这条视频从 ${name} 开始，把「${keyword}」讲清楚。主题是：${prompt}`,
    `现在进入关键步骤：先写清目标，再让模型输出结构化分镜，而不是直接猜画面。`,
    `接下来检查节奏。旁白、字幕和场景时长要对齐，Lottie 动作只负责加强重点。`,
    `最后用 HyperFrames 渲染成视频，并把可复用的提示词、模型和模板保存下来。`
  ];
  return lines[index];
}

function buildCaption(name, keyword, index, videoType, product, creativeStyle) {
  if (creativeStyle === "pet-natural") {
    const labels = ["晒太阳", "发现小鸟", "捕猎姿态", "追逐跳跃"];
    const details = ["柔软午后", "注意力转移", "本能苏醒", "灵活可爱"];
    return `${labels[index]} · ${name} · ${details[index]}`;
  }
  if (creativeStyle === "animal-meme") {
    const labels = ["直立行走", "人类迷惑行为", "热梗复刻", "表情包收工"];
    const details = ["软萌但认真", "戏精上身", "离谱加倍", "笑点拉满"];
    return `${labels[index]} · ${name} · ${details[index]}`;
  }
  if (videoType === "product") {
    const labels = ["定位痛点", "展示能力", "生成流程", "交付结果"];
    const details = [product.audience, product.name, "Storyboard + Lottie", product.cta];
    return `${labels[index]} · ${name} · ${details[index]}`;
  }
  if (videoType === "story") {
    const labels = ["建立场景", "转折出现", "行动推进", "情绪收束"];
    return `${labels[index]} · ${name} · ${keyword}`;
  }
  if (videoType === "cinematic") {
    const labels = ["光影", "特写", "跟拍", "定格"];
    return `${labels[index]} · ${name} · ${keyword}`;
  }
  const labels = ["先定目标", "生成分镜", "同步节奏", "渲染交付"];
  return `${labels[index]} · ${name} · ${keyword}`;
}

function buildCharacter(index, creativeStyle) {
  if (creativeStyle === "pet-natural") {
    return ["晒太阳的布偶猫", "掠过的小鸟", "进入捕猎姿态的猫", "奔跑跳跃的猫"][index] || "萌宠";
  }
  if (creativeStyle !== "animal-meme") return "";
  return ["猫猫社畜", "兔兔网红", "狗狗戏精", "狐狸导演"][index] || "小动物";
}

function buildStickers(index, creativeStyle) {
  if (creativeStyle === "pet-natural") {
    return ["阳光", "小鸟", "专注", "跳跃"].slice(index, index + 1);
  }
  if (creativeStyle !== "animal-meme") return [];
  const sets = [
    ["离谱", "打工魂", "直立了"],
    ["难评", "已读乱回", "这合理吗"],
    ["热梗复刻", "戏精", "笑发财"],
    ["全员整活", "收工", "表情包"]
  ];
  return sets[index] || sets[0];
}

function buildLottieAction(index, creativeStyle) {
  if (creativeStyle === "pet-natural") {
    const actions = [
      "warm sunlight drifts across the cat fur",
      "bird shadow sweeps over the cat",
      "cat crouches with focused eyes and tail motion",
      "cat runs and jumps through a bright room"
    ];
    return actions[index] || actions[0];
  }
  if (creativeStyle === "animal-meme") {
    const actions = [
      "animal character bounces in, stickers pop",
      "phone and meme bubbles wobble",
      "expression stickers burst around character",
      "group pose snaps into sticker frame"
    ];
    return actions[index] || actions[0];
  }
  const actions = [
    "pulse ring opens, dots orbit clockwise",
    "cards slide in with gentle scale",
    "caption marker sweeps under key words",
    "progress ring closes into final check"
  ];
  return actions[index] || actions[0];
}

function createProjectId(prompt) {
  const slug = prompt
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32) || "video";
  return `${slug}-${Date.now().toString(36)}`;
}
