import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createJobStore } from "../lib/jobStore.mjs";

describe("job store", () => {
  it("persists jobs and keeps API keys out of stored request JSON", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "video-jobs-"));
    const dbPath = path.join(dir, "jobs.db");

    try {
      const store = createJobStore(dbPath);
      const job = store.createJob({
        prompt: "一只布偶猫追小鸟",
        videoType: "pet",
        duration: 10,
        modelConfig: {
          main: {
            vendorName: "通义千问",
            modelId: "qwen3.7-plus"
          },
          audio: {
            vendorName: "CosyVoice",
            modelId: "cosyvoice-v2"
          },
          video: {
            vendorName: "通义万相 / Wan",
            modelId: "wan2.7-t2v",
            apiKey: "sk-secret"
          }
        }
      });

      assert.equal(job.status, "queued");
      assert.equal(job.prompt, "一只布偶猫追小鸟");
      assert.equal(job.videoType, "pet");
      assert.equal(job.duration, 10);
      assert.equal(job.modelVendor, "通义万相 / Wan");
      assert.equal(job.modelId, "wan2.7-t2v");
      assert.equal(job.targetVideoSeconds, 10);
      assert.equal(job.mainModelVendor, "通义千问");
      assert.equal(job.mainModelId, "qwen3.7-plus");
      assert.equal(job.audioModelVendor, "CosyVoice");
      assert.equal(job.audioModelId, "cosyvoice-v2");
      assert.equal(job.videoModelVendor, "通义万相 / Wan");
      assert.equal(job.videoModelId, "wan2.7-t2v");
      assert.equal(job.request.modelConfig.video.apiKey, undefined);

      const startedAt = "2026-06-30T10:00:00.000Z";
      const completedAt = "2026-06-30T10:02:18.000Z";
      store.updateJob(job.id, {
        status: "succeeded",
        mode: "external-video",
        providerTaskId: "task-123",
        publicUrl: "/outputs/cat.mp4",
        downloadUrl: "/outputs/cat.mp4",
        startedAt,
        completedAt,
        result: { video: { publicUrl: "/outputs/cat.mp4" } }
      });
      store.close();

      const reopened = createJobStore(dbPath);
      const saved = reopened.getJob(job.id);
      assert.equal(saved.status, "succeeded");
      assert.equal(saved.providerTaskId, "task-123");
      assert.equal(saved.publicUrl, "/outputs/cat.mp4");
      assert.equal(saved.generationElapsedMs, 138000);
      assert.equal(saved.elapsedMs, 138000);
      assert.equal(saved.startedAt, startedAt);
      assert.equal(saved.completedAt, completedAt);
      assert.equal(saved.mainModelId, "qwen3.7-plus");
      assert.equal(saved.audioModelId, "cosyvoice-v2");
      assert.equal(saved.videoModelId, "wan2.7-t2v");
      assert.deepEqual(saved.result.video, { publicUrl: "/outputs/cat.mp4" });
      assert.equal(JSON.stringify(saved.request).includes("sk-secret"), false);
      assert.equal(reopened.listJobs()[0].id, job.id);
      reopened.close();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
