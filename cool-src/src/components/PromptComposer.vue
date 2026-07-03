<script setup lang="ts">
interface Props {
  prompt: string;
  enhancePrompt: boolean;
  videoType: string;
  duration: number;
  tone: string;
  busy: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  "update:prompt": [value: string];
  "update:enhancePrompt": [value: boolean];
  "update:videoType": [value: string];
  "update:duration": [value: number];
  "update:tone": [value: string];
  generate: [];
  sample: [];
}>();

function inputValue(event: Event) {
  return (event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value;
}

function inputNumber(event: Event) {
  const value = Number(inputValue(event));
  return Number.isFinite(value) && value > 0 ? value : 8;
}

function inputChecked(event: Event) {
  return (event.target as HTMLInputElement).checked;
}
</script>

<template>
  <section class="cool-panel prompt-console" aria-labelledby="coolPromptTitle">
    <div class="cool-panel__head">
      <div>
        <p class="cool-eyebrow">Prompt Reactor</p>
        <h2 id="coolPromptTitle" class="cool-panel__title">把想法注入生成链路</h2>
      </div>
      <button class="ghost-glow-button" type="button" @click="emit('sample')">装载示例</button>
    </div>

    <label class="cool-field">
      <span class="cool-field__label">视频提示词</span>
      <textarea
        id="coolPrompt"
        class="cool-control"
        :value="prompt"
        rows="8"
        placeholder="例如：一只布偶猫在晨光里晒太阳，忽然追逐飞过的小鸟，画面要真实、可爱、有连续动作。"
        @input="emit('update:prompt', inputValue($event))"
      ></textarea>
    </label>

    <label class="cool-toggle">
      <input
        class="cool-toggle__input"
        type="checkbox"
        :checked="enhancePrompt"
        @change="emit('update:enhancePrompt', inputChecked($event))"
      >
      <span class="cool-toggle__visual" aria-hidden="true"></span>
      <b class="cool-toggle__title">先用主模型优化提示词</b>
      <small class="cool-toggle__hint">让主模型先改写成更适合视频模型的镜头语言。</small>
    </label>

    <div class="cool-field-grid">
      <label class="cool-field">
        <span class="cool-field__label">视频类型</span>
        <select class="cool-control" :value="videoType" @change="emit('update:videoType', inputValue($event))">
          <option value="auto">自动识别</option>
          <option value="pet">萌宠动物</option>
          <option value="story">剧情短片</option>
          <option value="cinematic">电影镜头</option>
          <option value="tutorial">教学视频</option>
          <option value="product">产品介绍</option>
          <option value="nonsense">无厘头解说</option>
          <option value="knowledge">知识科普</option>
        </select>
      </label>

      <label class="cool-field">
        <span class="cool-field__label">时长</span>
        <input
          class="cool-control"
          :value="duration"
          type="number"
          min="1"
          max="300"
          step="1"
          list="coolDurationOptions"
          @input="emit('update:duration', inputNumber($event))"
        >
        <datalist id="coolDurationOptions">
          <option value="5">5 秒</option>
          <option value="8">8 秒</option>
          <option value="10">10 秒</option>
          <option value="15">15 秒</option>
          <option value="20">20 秒</option>
          <option value="30">30 秒</option>
          <option value="48">48 秒</option>
          <option value="60">60 秒</option>
        </datalist>
      </label>
    </div>

    <label class="cool-field">
      <span class="cool-field__label">语气</span>
      <input
        class="cool-control"
        :value="tone"
        type="text"
        @input="emit('update:tone', inputValue($event))"
      >
    </label>

    <button class="star-generate-button" type="button" :disabled="busy" @click="emit('generate')">
      <span aria-hidden="true">✦</span>
      {{ busy ? "任务启动中..." : "启动生成任务" }}
    </button>
  </section>
</template>
