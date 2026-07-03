<script setup lang="ts">
import AuroraField from "./effects/AuroraField.vue";

interface Props {
  statusMessage: string;
  jobCount: number;
  runningCount: number;
}

defineProps<Props>();

const emit = defineEmits<{
  openTasks: [];
}>();
</script>

<template>
  <div class="cool-shell">
    <AuroraField />
    <header class="cool-topbar">
      <a class="cool-skip" href="#coolPrompt">跳到提示词</a>
      <div class="cool-brand">
        <span class="cool-brand__mark" aria-hidden="true">HF</span>
        <div>
          <p class="cool-brand__eyebrow">Vue Bits Mode</p>
          <h1 class="cool-brand__title shiny-title">视频生成指挥舱</h1>
        </div>
      </div>
      <nav class="cool-nav" aria-label="页面切换">
        <a href="/" class="cool-nav__link">经典版</a>
        <button class="cool-nav__button" type="button" @click="emit('openTasks')">
          任务
          <b class="cool-nav__badge">{{ runningCount || jobCount }}</b>
        </button>
      </nav>
    </header>

    <main class="cool-main">
      <div class="cool-status-strip">
        <span class="pulse-dot" aria-hidden="true"></span>
        <strong>{{ statusMessage }}</strong>
        <small class="cool-status-strip__meta">共 {{ jobCount }} 个历史任务，进行中 {{ runningCount }} 个</small>
      </div>
      <slot />
    </main>
  </div>
</template>
