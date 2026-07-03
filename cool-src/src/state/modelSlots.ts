import type { ModelConfig, ModelSlot } from "../api/videoStudioApi";
import { createSlotFromPreset, getVendorPreset, modelSlotIds, type SlotId } from "../models/modelCatalog";

export const settingsKey = "hyperframes.videoStudio.modelSlots.v1";

export function createDefaultSlots(): ModelConfig {
  return {
    main: createSlotFromPreset("main"),
    audio: createSlotFromPreset("audio"),
    video: createSlotFromPreset("video")
  };
}

export function loadModelSlots(): ModelConfig {
  const fallback = createDefaultSlots();

  try {
    const raw = window.localStorage.getItem(settingsKey);
    if (!raw) return fallback;

    const parsed = JSON.parse(raw) as Partial<Record<SlotId, Partial<ModelSlot>>>;
    return modelSlotIds.reduce((slots, slotId) => {
      slots[slotId] = normalizeSlot(slotId, parsed[slotId]);
      return slots;
    }, {} as ModelConfig);
  } catch {
    return fallback;
  }
}

export function saveModelSlots(slots: ModelConfig): void {
  window.localStorage.setItem(settingsKey, JSON.stringify(slots));
}

export function normalizeSlot(slotId: SlotId, slot?: Partial<ModelSlot>): ModelSlot {
  if (!slot || typeof slot !== "object") return createSlotFromPreset(slotId);

  const preset = getVendorPreset(slotId, String(slot.vendorId || ""));
  const isCustom = preset.id === "custom";

  return {
    vendorId: preset.id,
    vendorName: String(slot.vendorName || preset.name || "自定义").trim(),
    mode: isCustom ? "custom" : "preset",
    apiKey: String(slot.apiKey || "").trim(),
    baseUrl: String(slot.baseUrl ?? preset.baseUrl ?? "").trim(),
    modelId: String(slot.modelId ?? preset.modelId ?? "").trim()
  };
}

export function applyPresetToSlot(slotId: SlotId, current: ModelSlot, vendorId: string): ModelSlot {
  const preset = getVendorPreset(slotId, vendorId);
  const isCustom = preset.id === "custom";

  return {
    vendorId: preset.id,
    vendorName: isCustom ? current.vendorName || preset.name : preset.name,
    mode: isCustom ? "custom" : "preset",
    apiKey: current.apiKey || "",
    baseUrl: isCustom ? current.baseUrl || "" : preset.baseUrl,
    modelId: isCustom ? current.modelId || "" : preset.modelId
  };
}
