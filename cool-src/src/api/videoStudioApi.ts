export interface ModelSlot {
  vendorId: string;
  vendorName: string;
  mode: "preset" | "custom";
  apiKey: string;
  baseUrl: string;
  modelId: string;
}

export interface ModelConfig {
  main: ModelSlot;
  audio: ModelSlot;
  video: ModelSlot;
}

export interface GenerationPayload {
  prompt: string;
  providerId: string;
  modelId: string;
  clientProvider: Record<string, unknown>;
  modelConfig: ModelConfig;
  videoType: string;
  duration: number;
  tone: string;
  product: Record<string, unknown>;
  enhancePrompt: boolean;
  renderQuality: "draft" | "standard" | "high";
}

export interface StudioJob {
  id: string;
  status: "queued" | "running" | "succeeded" | "failed" | string;
  title?: string;
  mode?: string;
  createdAt?: string;
  startedAt?: string;
  completedAt?: string;
  progressMessage?: string;
  errorMessage?: string;
  providerTaskId?: string;
  generationElapsedMs?: number;
  elapsedMs?: number;
  duration?: number;
  targetVideoSeconds?: number;
  videoType?: string;
  prompt?: string;
  publicUrl?: string;
  downloadUrl?: string;
  outputFile?: string;
  modelVendor?: string;
  modelId?: string;
  mainModelVendor?: string;
  mainModelId?: string;
  audioModelVendor?: string;
  audioModelId?: string;
  videoModelVendor?: string;
  videoModelId?: string;
  request?: Record<string, unknown>;
  storyboard?: Record<string, unknown>;
  result?: {
    video?: {
      publicUrl?: string;
      downloadUrl?: string;
    };
    storyboard?: Record<string, unknown>;
  };
}

export interface TestModelResult {
  ok: boolean;
  status: "success" | "warning" | "error" | string;
  message: string;
  detail?: string;
}

export async function listJobs(): Promise<StudioJob[]> {
  const response = await fetch("/api/jobs");
  const data = await readJson(response);
  if (!response.ok) throw new Error(data.error || data.message || "任务列表读取失败");
  return Array.isArray(data.jobs) ? data.jobs : [];
}

export async function createGenerationJob(payload: GenerationPayload): Promise<StudioJob> {
  const response = await fetch("/api/jobs", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });
  const data = await readJson(response);
  if (!response.ok) throw new Error(data.error || data.message || "任务创建失败");
  return data.job as StudioJob;
}

export async function testModelSlot(slotId: keyof ModelConfig, slot: ModelSlot): Promise<TestModelResult> {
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
  const data = await readJson(response);
  if (!response.ok || data.ok === false) {
    throw new Error(data.message || data.error || "模型测试失败");
  }
  return data as TestModelResult;
}

async function readJson(response: Response): Promise<Record<string, any>> {
  try {
    return await response.json();
  } catch {
    return {};
  }
}
