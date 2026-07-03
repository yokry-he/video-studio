import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { generateExternalVideo, getVideoRequestDuration } from "../lib/videoGenerator.mjs";

const storyboard = {
  title: "测试视频",
  prompt: "一只猫在阳光下追逐小鸟",
  duration: 12,
  videoType: "pet",
  visualTheme: "pet-natural",
  scenes: [
    {
      title: "阳光下的小猫",
      voiceover: "小猫先晒太阳，然后看见小鸟。",
      visual: {
        character: "布偶猫",
        lottieAction: "抬头追逐",
        stickers: ["阳光", "小鸟"]
      }
    }
  ]
};

describe("video request duration", () => {
  it("passes the selected page duration through to Wan text-to-video", () => {
    assert.equal(getVideoRequestDuration(36), 36);
    assert.equal(getVideoRequestDuration(48), 48);
    assert.equal(getVideoRequestDuration(90), 90);
  });

  it("keeps a sane fallback when the page duration is invalid", () => {
    assert.equal(getVideoRequestDuration(""), 8);
    assert.equal(getVideoRequestDuration(-4), 8);
  });

  it("creates and polls a Zhipu CogVideoX-Flash task", async () => {
    const calls = [];
    const outputsDir = await mkdtemp(path.join(tmpdir(), "cogvideox-output-"));
    const fetcher = async (url, init = {}) => {
      calls.push({
        url: String(url),
        method: init.method || "GET",
        body: init.body ? JSON.parse(init.body) : null,
        authorization: init.headers?.Authorization || ""
      });

      if (String(url).endsWith("/videos/generations")) {
        return jsonResponse({
          id: "zhipu-task-1",
          request_id: "request-1",
          task_status: "PROCESSING"
        });
      }

      if (String(url).includes("/async-result/zhipu-task-1")) {
        return jsonResponse({
          id: "zhipu-task-1",
          request_id: "request-1",
          task_status: "SUCCESS",
          video_result: [
            {
              url: "https://example.com/generated-video.mp4"
            }
          ]
        });
      }

      if (String(url) === "https://example.com/generated-video.mp4") {
        return binaryResponse("fake-video");
      }

      throw new Error(`Unexpected fetch: ${url}`);
    };

    try {
      const result = await generateExternalVideo(
        storyboard,
        {
          video: {
            vendorId: "zhipu-video",
            vendorName: "智谱 CogVideoX",
            baseUrl: "https://open.bigmodel.cn/api/paas/v4",
            modelId: "cogvideox-flash",
            apiKey: "test-api-key"
          }
        },
        outputsDir,
        {
          fetcher,
          delay: async () => {}
        }
      );

      assert.equal(result.provider, "智谱 CogVideoX");
      assert.equal(result.modelId, "cogvideox-flash");
      assert.equal(result.taskId, "zhipu-task-1");
      assert.equal(result.sourceUrl, "https://example.com/generated-video.mp4");
      assert.match(result.publicUrl, /^\/outputs\/.+\.mp4$/);
      assert.equal(calls[0].url, "https://open.bigmodel.cn/api/paas/v4/videos/generations");
      assert.equal(calls[0].authorization, "Bearer test-api-key");
      assert.deepEqual(calls[0].body, {
        model: "cogvideox-flash",
        prompt: calls[0].body.prompt,
        quality: "speed",
        with_audio: true,
        size: "1920x1080",
        fps: 30,
        duration: 10
      });
      assert.equal(calls[1].url, "https://open.bigmodel.cn/api/paas/v4/async-result/zhipu-task-1");
    } finally {
      await rm(outputsDir, { recursive: true, force: true });
    }
  });
});

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json"
    }
  });
}

function binaryResponse(value) {
  return new Response(Buffer.from(value), {
    status: 200,
    headers: {
      "Content-Type": "video/mp4"
    }
  });
}
