<script setup lang="ts">
import { computed } from "vue";
import type { StudioJob } from "../api/videoStudioApi";

interface Props {
  jobs: StudioJob[];
  open: boolean;
  selectedJobId: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  close: [];
  refresh: [];
  "update:selectedJobId": [jobId: string];
}>();

const counts = computed(() => {
  const running = props.jobs.filter((job) => ["queued", "running"].includes(job.status)).length;
  const completed = props.jobs.filter((job) => job.status === "succeeded").length;
  const failed = props.jobs.filter((job) => job.status === "failed").length;
  return {
    total: props.jobs.length,
    running,
    completed,
    failed
  };
});

const selectedJob = computed(() => {
  return props.jobs.find((job) => job.id === props.selectedJobId) || props.jobs[0] || null;
});

function selectJob(jobId: string) {
  emit("update:selectedJobId", jobId);
}

function statusLabel(status: string) {
  if (status === "queued") return "排队中";
  if (status === "running") return "进行中";
  if (status === "succeeded") return "已完成";
  if (status === "failed") return "失败";
  return status || "未知";
}

function statusClass(status: string) {
  if (status === "succeeded") return "is-succeeded";
  if (status === "failed") return "is-failed";
  if (["queued", "running"].includes(status)) return "is-running";
  return "is-muted";
}

function formatDateTime(value?: string) {
  if (!value) return "未记录时间";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(date);
}

function formatElapsed(job: StudioJob) {
  const elapsed = job.generationElapsedMs || job.elapsedMs || getElapsedFromDates(job.startedAt, job.completedAt);
  if (!elapsed) return "耗时待记录";
  const seconds = Math.max(1, Math.round(elapsed / 1000));
  const minutes = Math.floor(seconds / 60);
  const restSeconds = seconds % 60;
  if (minutes <= 0) return `耗时 ${restSeconds} 秒`;
  return `耗时 ${minutes} 分 ${restSeconds} 秒`;
}

function getElapsedFromDates(startedAt?: string, completedAt?: string) {
  if (!startedAt || !completedAt) return 0;
  const start = new Date(startedAt).getTime();
  const end = new Date(completedAt).getTime();
  return Number.isFinite(start) && Number.isFinite(end) && end > start ? end - start : 0;
}

function durationLabel(job: StudioJob) {
  const duration = job.targetVideoSeconds || job.duration;
  return duration ? `视频 ${duration} 秒` : "时长待记录";
}

function videoModelLabel(job: StudioJob) {
  const vendor = job.videoModelVendor || job.modelVendor || "视频模型";
  const modelId = job.videoModelId || job.modelId || "未记录";
  return `${vendor} · ${modelId}`;
}

function rowSubtitle(job: StudioJob) {
  return `${formatDateTime(job.createdAt)} · ${job.videoType || "auto"}`;
}

function rowSummary(job: StudioJob) {
  return `${rowSubtitle(job)} · ${durationLabel(job)} · ${formatElapsed(job)} · ${videoModelLabel(job)}`;
}

function videoUrl(job: StudioJob) {
  return job.publicUrl
    || job.downloadUrl
    || job.result?.video?.publicUrl
    || job.result?.video?.downloadUrl
    || "";
}

function downloadUrl(job: StudioJob) {
  return job.downloadUrl || job.publicUrl || job.result?.video?.downloadUrl || videoUrl(job);
}

function modelLine(label: string, vendor?: string, modelId?: string) {
  return `${label}：${vendor || "未记录"} · ${modelId || "未记录"}`;
}

function promptText(job: StudioJob) {
  return job.prompt || String(job.request?.prompt || "");
}

function storyboardJson(job: StudioJob) {
  const storyboard = job.storyboard || job.result?.storyboard;
  return storyboard ? JSON.stringify(storyboard, null, 2) : "暂无分镜 JSON";
}
</script>

<template>
  <div
    v-if="open"
    class="cool-task-backdrop"
    aria-hidden="true"
    @click="emit('close')"
  ></div>

  <aside
    id="coolTaskDrawer"
    class="cool-task-drawer"
    :class="{ 'is-open': open }"
    aria-labelledby="coolTaskTitle"
    :aria-hidden="!open"
  >
    <header class="cool-task-header">
      <div>
        <p class="cool-eyebrow">History</p>
        <h2 id="coolTaskTitle" class="cool-task-title">任务中心</h2>
        <span class="cool-task-header__summary">
          全部 {{ counts.total }} · 进行中 {{ counts.running }} · 已完成 {{ counts.completed }} · 失败 {{ counts.failed }}
        </span>
      </div>
      <div class="cool-task-header__actions">
        <button class="ghost-glow-button" type="button" @click="emit('refresh')">刷新任务</button>
        <button class="ghost-glow-button" type="button" @click="emit('close')">关闭</button>
      </div>
    </header>

    <div class="cool-task-layout">
      <section class="cool-task-list" aria-label="历史任务">
        <p v-if="jobs.length === 0" class="cool-empty-copy">还没有任务，先从左侧启动一次生成。</p>

        <article
          v-for="job in jobs"
          :key="job.id"
          class="cool-task-row"
          :class="{ 'is-selected': selectedJob?.id === job.id }"
        >
          <button class="cool-task-row__main" type="button" @click="selectJob(job.id)">
            <strong class="cool-task-row__title" :title="job.title || '视频生成任务'">{{ job.title || "视频生成任务" }}</strong>
            <span class="cool-task-row__summary" :title="rowSummary(job)">{{ rowSummary(job) }}</span>
          </button>
          <span class="cool-status-badge" :class="statusClass(job.status)">
            {{ statusLabel(job.status) }}
          </span>
          <button class="cool-detail-button" type="button" @click="selectJob(job.id)">查看详情</button>
        </article>
      </section>

      <section class="cool-task-detail" aria-label="任务详情">
        <div v-if="!selectedJob" class="cool-empty-detail">
          <strong>选择一个任务查看详情</strong>
          <span class="cool-empty-detail__text">完成后的预览、下载和分镜会在这里出现。</span>
        </div>

        <template v-else>
          <div class="cool-detail-head">
            <div>
              <p class="cool-eyebrow">Selected Task</p>
              <h3 class="cool-detail-title" :title="selectedJob.title || '视频生成任务'">{{ selectedJob.title || "视频生成任务" }}</h3>
              <span class="cool-detail-meta">{{ rowSubtitle(selectedJob) }} · {{ statusLabel(selectedJob.status) }}</span>
            </div>
            <a
              v-if="downloadUrl(selectedJob)"
              class="cool-download-link"
              :href="downloadUrl(selectedJob)"
              download
            >
              下载视频
            </a>
          </div>

          <video
            v-if="videoUrl(selectedJob)"
            class="cool-video-player"
            :src="videoUrl(selectedJob)"
            controls
            playsinline
          ></video>

          <div v-else class="cool-processing-card">
            <strong>{{ selectedJob.progressMessage || "任务处理中" }}</strong>
            <span class="cool-processing-card__text">{{ selectedJob.errorMessage || "完成后会在这里显示视频预览。" }}</span>
          </div>

          <div class="cool-model-lines">
            <span>{{ modelLine("主模型", selectedJob.mainModelVendor, selectedJob.mainModelId) }}</span>
            <span>{{ modelLine("音频", selectedJob.audioModelVendor, selectedJob.audioModelId) }}</span>
            <span>{{ modelLine("视频", selectedJob.videoModelVendor, selectedJob.videoModelId) }}</span>
            <span>平台任务：{{ selectedJob.providerTaskId || "未记录" }}</span>
            <span>{{ durationLabel(selectedJob) }} · {{ formatElapsed(selectedJob) }}</span>
          </div>

          <details class="cool-detail-fold">
            <summary class="cool-detail-fold__summary">提示词</summary>
            <pre class="cool-detail-fold__content">{{ promptText(selectedJob) || "暂无提示词" }}</pre>
          </details>

          <details class="cool-detail-fold">
            <summary class="cool-detail-fold__summary">分镜 JSON</summary>
            <pre class="cool-detail-fold__content">{{ storyboardJson(selectedJob) }}</pre>
          </details>

          <details class="cool-detail-fold">
            <summary class="cool-detail-fold__summary">原始任务数据</summary>
            <pre class="cool-detail-fold__content">{{ JSON.stringify(selectedJob, null, 2) }}</pre>
          </details>
        </template>
      </section>
    </div>
  </aside>
</template>
