<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import CoolShell from "./components/CoolShell.vue";
import ModelConsole from "./components/ModelConsole.vue";
import PromptComposer from "./components/PromptComposer.vue";
import TaskCenter from "./components/TaskCenter.vue";
import {
  createGenerationJob,
  listJobs,
  testModelSlot,
  type GenerationPayload,
  type ModelConfig,
  type ModelSlot,
  type StudioJob,
  type TestModelResult
} from "./api/videoStudioApi";
import { type SlotId } from "./models/modelCatalog";
import { applyPresetToSlot } from "./state/modelSlots";
import { loadModelSlots, saveModelSlots } from "./state/modelSlots";

type TestFeedback = Pick<TestModelResult, "status" | "message" | "detail">;
type SubmitSlot = ModelSlot & {
  slot: SlotId;
  slotName: string;
  apiKeySource: "browser-localStorage";
  apiKeySet: boolean;
};
type SubmitModelConfig = Record<SlotId, SubmitSlot>;

const prompt = ref("");
const enhancePrompt = ref(false);
const videoType = ref("auto");
const duration = ref(10);
const tone = ref("轻快、清楚、有一点可爱");
const modelSlots = ref<ModelConfig>(loadModelSlots());
const activeSlot = ref<SlotId>("video");
const jobs = ref<StudioJob[]>([]);
const selectedJobId = ref("");
const taskDrawerOpen = ref(false);
const isCreating = ref(false);
const statusMessage = ref("冷启动完成，等待视频想法。");
const testingSlot = ref<SlotId | "">("");
const testResults = reactive<Partial<Record<SlotId, TestFeedback>>>({});

let pollTimer = 0;

const jobCount = computed(() => jobs.value.length);
const runningCount = computed(() => jobs.value.filter((job) => ["queued", "running"].includes(job.status)).length);
const latestJob = computed(() => jobs.value[0] || null);

onMounted(() => {
  void refreshJobs();
});

onBeforeUnmount(() => {
  stopPolling();
});

function cloneModelSlots(): ModelConfig {
  return JSON.parse(JSON.stringify(modelSlots.value)) as ModelConfig;
}

function buildSubmitModelConfig(): SubmitModelConfig {
  const slots = cloneModelSlots();
  return {
    main: decorateSlot("main", "主模型", slots.main),
    audio: decorateSlot("audio", "音频模型", slots.audio),
    video: decorateSlot("video", "视频模型", slots.video)
  };
}

function decorateSlot(slotId: SlotId, slotName: string, slot: ModelSlot): SubmitSlot {
  return {
    ...slot,
    slot: slotId,
    slotName,
    apiKeySource: "browser-localStorage",
    apiKeySet: Boolean(slot.apiKey)
  };
}

function updateSlot(slotId: SlotId, slot: ModelSlot) {
  modelSlots.value = {
    ...modelSlots.value,
    [slotId]: slot
  };
  saveModelSlots(modelSlots.value);
  delete testResults[slotId];
}

function applyPreset(slotId: SlotId, vendorId: string) {
  updateSlot(slotId, applyPresetToSlot(slotId, modelSlots.value[slotId], vendorId));
  statusMessage.value = `${slotLabel(slotId)}已切换厂商。`;
}

async function runModelTest(slotId: SlotId) {
  saveModelSlots(modelSlots.value);
  testingSlot.value = slotId;
  testResults[slotId] = {
    status: "warning",
    message: "正在测试当前模型..."
  };

  try {
    const result = await testModelSlot(slotId, modelSlots.value[slotId]);
    testResults[slotId] = {
      status: result.status || "success",
      message: result.message,
      detail: result.detail
    };
    statusMessage.value = `${slotLabel(slotId)}测试完成。`;
  } catch (error) {
    testResults[slotId] = {
      status: "error",
      message: errorMessage(error)
    };
    statusMessage.value = `${slotLabel(slotId)}测试失败。`;
  } finally {
    testingSlot.value = "";
  }
}

async function generateVideo() {
  const text = prompt.value.trim();
  if (!text) {
    statusMessage.value = "先写一句视频提示词，再启动生成。";
    return;
  }

  saveModelSlots(modelSlots.value);
  isCreating.value = true;
  statusMessage.value = "正在创建后台任务...";

  try {
    const submitConfig = buildSubmitModelConfig();
    const payload: GenerationPayload = {
      prompt: text,
      providerId: submitConfig.main.vendorId,
      modelId: submitConfig.main.modelId,
      clientProvider: {
        id: submitConfig.main.vendorId,
        name: submitConfig.main.vendorName,
        baseUrl: submitConfig.main.baseUrl,
        apiKeySource: submitConfig.main.apiKeySource,
        apiKeySet: submitConfig.main.apiKeySet,
        model: {
          id: submitConfig.main.modelId
        }
      },
      modelConfig: submitConfig,
      videoType: videoType.value,
      duration: duration.value,
      tone: tone.value,
      product: {},
      enhancePrompt: enhancePrompt.value,
      renderQuality: "draft"
    };

    const job = await createGenerationJob(payload);
    selectedJobId.value = job.id;
    taskDrawerOpen.value = true;
    statusMessage.value = "任务已进入后台队列。";
    await refreshJobs();
    startPolling();
  } catch (error) {
    statusMessage.value = errorMessage(error);
  } finally {
    isCreating.value = false;
  }
}

function loadSample() {
  prompt.value = "霓虹城市里，一个 AI 视频工作台把一句离谱提示词拆成镜头、配音和视频任务，界面像控制台一样发光，节奏快，带一点未来感。";
  enhancePrompt.value = true;
  videoType.value = "cinematic";
  duration.value = 10;
  tone.value = "酷、轻快、像短视频开场";
  statusMessage.value = "示例已装载，可以直接生成。";
}

async function refreshJobs() {
  try {
    jobs.value = await listJobs();
    if (!selectedJobId.value && jobs.value[0]) {
      selectedJobId.value = jobs.value[0].id;
    }
    statusMessage.value = runningCount.value > 0
      ? "有任务正在后台生成，任务中心会自动刷新。"
      : "任务历史已同步。";

    if (runningCount.value > 0) {
      startPolling();
    } else {
      stopPolling();
    }
  } catch (error) {
    statusMessage.value = errorMessage(error);
    stopPolling();
  }
}

function startPolling() {
  if (pollTimer) return;
  pollTimer = window.setInterval(() => {
    void refreshJobs();
  }, 5000);
}

function stopPolling() {
  if (!pollTimer) return;
  window.clearInterval(pollTimer);
  pollTimer = 0;
}

function slotLabel(slotId: SlotId) {
  if (slotId === "main") return "主模型";
  if (slotId === "audio") return "音频模型";
  return "视频模型";
}

function latestJobLine() {
  if (!latestJob.value) return "还没有生成任务";
  return `${latestJob.value.title || "视频生成任务"} · ${latestJob.value.status}`;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error || "未知错误");
}
</script>

<template>
  <CoolShell
    :status-message="statusMessage"
    :job-count="jobCount"
    :running-count="runningCount"
    @open-tasks="taskDrawerOpen = true"
  >
    <a class="classic-inline-link" href="/">返回经典版</a>

    <section class="cool-hero-band" aria-label="新页面摘要">
      <div>
        <p class="cool-eyebrow">Command Center</p>
        <p class="cool-page-kicker">视频生成指挥舱</p>
        <h2 class="cool-hero-band__title">用提示词直接调度脚本、声音和视频模型</h2>
      </div>
      <span class="cool-hero-band__latest" :title="latestJobLine()">{{ latestJobLine() }}</span>
    </section>

    <div class="cool-command-grid">
      <PromptComposer
        v-model:prompt="prompt"
        v-model:enhance-prompt="enhancePrompt"
        v-model:video-type="videoType"
        v-model:duration="duration"
        v-model:tone="tone"
        :busy="isCreating"
        @generate="generateVideo"
        @sample="loadSample"
      />

      <ModelConsole
        v-model:active-slot="activeSlot"
        :model-slots="modelSlots"
        :testing-slot="testingSlot"
        :test-results="testResults"
        @update-slot="updateSlot"
        @apply-preset="applyPreset"
        @test="runModelTest"
      />
    </div>
  </CoolShell>

  <button
    class="cool-floating-tasks"
    type="button"
    aria-controls="coolTaskDrawer"
    :aria-expanded="taskDrawerOpen"
    @click="taskDrawerOpen = true"
  >
    <span>任务</span>
    <b class="cool-floating-tasks__badge">{{ runningCount || jobCount }}</b>
  </button>

  <TaskCenter
    v-model:selected-job-id="selectedJobId"
    :jobs="jobs"
    :open="taskDrawerOpen"
    @close="taskDrawerOpen = false"
    @refresh="refreshJobs"
  />
</template>
