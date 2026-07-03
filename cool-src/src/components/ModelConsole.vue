<script setup lang="ts">
import { computed } from "vue";
import type { ModelConfig, ModelSlot, TestModelResult } from "../api/videoStudioApi";
import { modelSlotIds, slotLabels, vendorCatalog, type SlotId } from "../models/modelCatalog";

type TestFeedback = Pick<TestModelResult, "status" | "message" | "detail">;

interface Props {
  modelSlots: ModelConfig;
  activeSlot: SlotId;
  testingSlot: SlotId | "";
  testResults: Partial<Record<SlotId, TestFeedback>>;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  "update:activeSlot": [slotId: SlotId];
  "update-slot": [slotId: SlotId, slot: ModelSlot];
  "apply-preset": [slotId: SlotId, vendorId: string];
  test: [slotId: SlotId];
}>();

const activeSlotData = computed(() => props.modelSlots[props.activeSlot]);
const activeVendors = computed(() => vendorCatalog[props.activeSlot]);
const activeLabel = computed(() => slotLabels[props.activeSlot]);
const activeTestResult = computed(() => props.testResults[props.activeSlot]);

function inputValue(event: Event) {
  return (event.target as HTMLInputElement | HTMLSelectElement).value;
}

function patchActiveSlot(field: keyof ModelSlot, value: string) {
  emit("update-slot", props.activeSlot, {
    ...activeSlotData.value,
    [field]: value
  });
}

function testLabel(slotId: SlotId) {
  return props.testingSlot === slotId ? "测试中..." : "测试当前模型";
}
</script>

<template>
  <aside class="cool-panel model-console" aria-labelledby="coolModelTitle">
    <div class="cool-panel__head">
      <div>
        <p class="cool-eyebrow">Model Deck</p>
        <h2 id="coolModelTitle" class="cool-panel__title">三模型控制台</h2>
      </div>
      <span class="cool-live-chip">本地保存</span>
    </div>

    <div class="cool-model-tabs" role="tablist" aria-label="模型槽位">
      <button
        v-for="slotId in modelSlotIds"
        :id="`cool-${slotId}-tab`"
        :key="slotId"
        class="cool-model-tab"
        :class="{ 'is-active': activeSlot === slotId }"
        type="button"
        role="tab"
        :aria-selected="activeSlot === slotId"
        :aria-controls="`cool-${slotId}-panel`"
        @click="emit('update:activeSlot', slotId)"
      >
        <span class="cool-model-tab__label">{{ slotLabels[slotId] }}</span>
        <b class="cool-model-tab__model">{{ modelSlots[slotId].modelId || "未配置" }}</b>
      </button>
    </div>

    <div
      :id="`cool-${activeSlot}-panel`"
      class="cool-model-editor"
      role="tabpanel"
      :aria-labelledby="`cool-${activeSlot}-tab`"
    >
      <div class="cool-model-editor__header">
        <span class="cool-model-editor__title">{{ activeLabel }}</span>
        <button
          class="ghost-glow-button"
          type="button"
          :disabled="Boolean(testingSlot)"
          @click="emit('test', activeSlot)"
        >
          {{ testLabel(activeSlot) }}
        </button>
      </div>

      <label class="cool-field">
        <span class="cool-field__label">厂商</span>
        <select
          class="cool-control"
          :value="activeSlotData.vendorId"
          @change="emit('apply-preset', activeSlot, inputValue($event))"
        >
          <option v-for="vendor in activeVendors" :key="vendor.id" :value="vendor.id">
            {{ vendor.name }}
          </option>
        </select>
      </label>

      <div class="cool-field-grid">
        <label class="cool-field">
          <span class="cool-field__label">API Key</span>
          <input
            class="cool-control"
            :value="activeSlotData.apiKey"
            type="password"
            autocomplete="off"
            placeholder="手动输入，保存在当前浏览器"
            @input="patchActiveSlot('apiKey', inputValue($event))"
          >
        </label>

        <label class="cool-field">
          <span class="cool-field__label">模型 ID</span>
          <input
            class="cool-control"
            :value="activeSlotData.modelId"
            type="text"
            @input="patchActiveSlot('modelId', inputValue($event))"
          >
        </label>
      </div>

      <label class="cool-field">
        <span class="cool-field__label">Base URL</span>
        <input
          class="cool-control"
          :value="activeSlotData.baseUrl"
          type="url"
          placeholder="https://..."
          @input="patchActiveSlot('baseUrl', inputValue($event))"
        >
      </label>

      <label class="cool-field">
        <span class="cool-field__label">显示名称</span>
        <input
          class="cool-control"
          :value="activeSlotData.vendorName"
          type="text"
          @input="patchActiveSlot('vendorName', inputValue($event))"
        >
      </label>

      <div
        v-if="activeTestResult"
        class="cool-test-result"
        :class="`is-${activeTestResult.status}`"
      >
        <strong>{{ activeTestResult.message }}</strong>
        <span v-if="activeTestResult.detail" class="cool-test-result__detail">{{ activeTestResult.detail }}</span>
      </div>

      <p class="cool-console-note">
        选择厂商会自动填入默认 Base URL 和模型 ID；选择自定义后可以手动维护所有连接信息。
      </p>
    </div>
  </aside>
</template>
