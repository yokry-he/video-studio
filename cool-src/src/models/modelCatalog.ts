import type { ModelConfig, ModelSlot } from "../api/videoStudioApi";

export type SlotId = keyof ModelConfig;

export interface VendorPreset {
  id: string;
  name: string;
  baseUrl: string;
  modelId: string;
}

export const modelSlotIds: SlotId[] = ["main", "audio", "video"];

export const slotLabels: Record<SlotId, string> = {
  main: "主模型",
  audio: "音频模型",
  video: "视频模型"
};

export const vendorCatalog: Record<SlotId, VendorPreset[]> = {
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

export const defaultVendorIds: Record<SlotId, string> = {
  main: "qwen",
  audio: "qwen-audio",
  video: "none"
};

export function getVendorPreset(slotId: SlotId, vendorId: string): VendorPreset {
  return vendorCatalog[slotId].find((vendor) => vendor.id === vendorId)
    || vendorCatalog[slotId].find((vendor) => vendor.id === defaultVendorIds[slotId])
    || vendorCatalog[slotId][0];
}

export function createSlotFromPreset(slotId: SlotId, vendorId = defaultVendorIds[slotId]): ModelSlot {
  const preset = getVendorPreset(slotId, vendorId);
  return {
    vendorId: preset.id,
    vendorName: preset.name,
    mode: preset.id === "custom" ? "custom" : "preset",
    apiKey: "",
    baseUrl: preset.baseUrl,
    modelId: preset.modelId
  };
}
