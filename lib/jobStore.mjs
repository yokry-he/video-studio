import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const jsonColumns = new Set(["request", "storyboard", "result"]);

export function createJobStore(dbPath) {
  mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      status TEXT NOT NULL,
      title TEXT NOT NULL,
      prompt TEXT NOT NULL,
      video_type TEXT NOT NULL,
      duration INTEGER NOT NULL,
      model_vendor TEXT NOT NULL,
      model_id TEXT NOT NULL,
      main_model_vendor TEXT NOT NULL DEFAULT '',
      main_model_id TEXT NOT NULL DEFAULT '',
      audio_model_vendor TEXT NOT NULL DEFAULT '',
      audio_model_id TEXT NOT NULL DEFAULT '',
      video_model_vendor TEXT NOT NULL DEFAULT '',
      video_model_id TEXT NOT NULL DEFAULT '',
      target_video_seconds INTEGER NOT NULL DEFAULT 0,
      generation_elapsed_ms INTEGER NOT NULL DEFAULT 0,
      mode TEXT NOT NULL DEFAULT '',
      provider_task_id TEXT NOT NULL DEFAULT '',
      provider_status TEXT NOT NULL DEFAULT '',
      progress_message TEXT NOT NULL DEFAULT '',
      output_file TEXT NOT NULL DEFAULT '',
      public_url TEXT NOT NULL DEFAULT '',
      download_url TEXT NOT NULL DEFAULT '',
      error_message TEXT NOT NULL DEFAULT '',
      request_json TEXT NOT NULL DEFAULT '{}',
      storyboard_json TEXT NOT NULL DEFAULT '{}',
      result_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      started_at TEXT NOT NULL DEFAULT '',
      completed_at TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_jobs_created_at ON jobs(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
  `);
  migrateJobColumns(db);

  return {
    createJob(input) {
      const now = new Date().toISOString();
      const request = sanitizeRequest(input);
      const mainSlot = input?.modelConfig?.main || {};
      const audioSlot = input?.modelConfig?.audio || {};
      const videoSlot = input?.modelConfig?.video || {};
      const targetVideoSeconds = normalizeDuration(input?.duration);
      const job = {
        id: createJobId(),
        status: "queued",
        title: createTitle(input?.prompt),
        prompt: String(input?.prompt || "").trim(),
        videoType: String(input?.videoType || "auto"),
        duration: targetVideoSeconds,
        modelVendor: String(videoSlot.vendorName || videoSlot.vendorId || ""),
        modelId: String(videoSlot.modelId || ""),
        mainModelVendor: String(mainSlot.vendorName || mainSlot.vendorId || ""),
        mainModelId: String(mainSlot.modelId || ""),
        audioModelVendor: String(audioSlot.vendorName || audioSlot.vendorId || ""),
        audioModelId: String(audioSlot.modelId || ""),
        videoModelVendor: String(videoSlot.vendorName || videoSlot.vendorId || ""),
        videoModelId: String(videoSlot.modelId || ""),
        targetVideoSeconds,
        generationElapsedMs: 0,
        elapsedMs: 0,
        mode: "",
        providerTaskId: "",
        providerStatus: "",
        progressMessage: "任务已创建，等待后台执行。",
        outputFile: "",
        publicUrl: "",
        downloadUrl: "",
        errorMessage: "",
        request,
        storyboard: null,
        result: null,
        createdAt: now,
        updatedAt: now,
        startedAt: "",
        completedAt: ""
      };

      db.prepare(`
        INSERT INTO jobs (
          id, status, title, prompt, video_type, duration, model_vendor, model_id,
          main_model_vendor, main_model_id, audio_model_vendor, audio_model_id,
          video_model_vendor, video_model_id, target_video_seconds, generation_elapsed_ms,
          mode, provider_task_id, provider_status, progress_message,
          output_file, public_url, download_url, error_message,
          request_json, storyboard_json, result_json,
          created_at, updated_at, started_at, completed_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?,
          ?, ?, ?, ?
        )
      `).run(
        job.id,
        job.status,
        job.title,
        job.prompt,
        job.videoType,
        job.duration,
        job.modelVendor,
        job.modelId,
        job.mainModelVendor,
        job.mainModelId,
        job.audioModelVendor,
        job.audioModelId,
        job.videoModelVendor,
        job.videoModelId,
        job.targetVideoSeconds,
        job.generationElapsedMs,
        job.mode,
        job.providerTaskId,
        job.providerStatus,
        job.progressMessage,
        job.outputFile,
        job.publicUrl,
        job.downloadUrl,
        job.errorMessage,
        stringifyJson(job.request),
        stringifyJson(job.storyboard),
        stringifyJson(job.result),
        job.createdAt,
        job.updatedAt,
        job.startedAt,
        job.completedAt
      );

      return job;
    },

    updateJob(id, patch) {
      const current = this.getJob(id);
      if (!current) return null;

      const next = {
        ...current,
        ...normalizePatch(patch),
        updatedAt: new Date().toISOString()
      };
      const elapsedMs = next.completedAt ? calculateElapsedMs(next.startedAt, next.completedAt) : 0;
      if (elapsedMs > 0) {
        next.generationElapsedMs = elapsedMs;
      }

      db.prepare(`
        UPDATE jobs SET
          status = ?,
          title = ?,
          prompt = ?,
          video_type = ?,
          duration = ?,
          model_vendor = ?,
          model_id = ?,
          main_model_vendor = ?,
          main_model_id = ?,
          audio_model_vendor = ?,
          audio_model_id = ?,
          video_model_vendor = ?,
          video_model_id = ?,
          target_video_seconds = ?,
          generation_elapsed_ms = ?,
          mode = ?,
          provider_task_id = ?,
          provider_status = ?,
          progress_message = ?,
          output_file = ?,
          public_url = ?,
          download_url = ?,
          error_message = ?,
          request_json = ?,
          storyboard_json = ?,
          result_json = ?,
          updated_at = ?,
          started_at = ?,
          completed_at = ?
        WHERE id = ?
      `).run(
        next.status,
        next.title,
        next.prompt,
        next.videoType,
        next.duration,
        next.modelVendor,
        next.modelId,
        next.mainModelVendor,
        next.mainModelId,
        next.audioModelVendor,
        next.audioModelId,
        next.videoModelVendor,
        next.videoModelId,
        next.targetVideoSeconds,
        next.generationElapsedMs,
        next.mode,
        next.providerTaskId,
        next.providerStatus,
        next.progressMessage,
        next.outputFile,
        next.publicUrl,
        next.downloadUrl,
        next.errorMessage,
        stringifyJson(next.request),
        stringifyJson(next.storyboard),
        stringifyJson(next.result),
        next.updatedAt,
        next.startedAt,
        next.completedAt,
        id
      );

      return this.getJob(id);
    },

    getJob(id) {
      const row = db.prepare("SELECT * FROM jobs WHERE id = ?").get(String(id));
      return row ? rowToJob(row) : null;
    },

    listJobs(limit = 0) {
      const normalizedLimit = Number(limit) || 0;
      if (normalizedLimit > 0) {
        return db.prepare("SELECT * FROM jobs ORDER BY created_at DESC LIMIT ?").all(normalizedLimit).map(rowToJob);
      }
      return db.prepare("SELECT * FROM jobs ORDER BY created_at DESC").all().map(rowToJob);
    },

    close() {
      db.close();
    }
  };
}

function normalizePatch(patch = {}) {
  const normalized = { ...patch };
  for (const key of jsonColumns) {
    if (Object.hasOwn(normalized, key) && normalized[key] === undefined) {
      normalized[key] = null;
    }
  }
  if (normalized.startedAt && normalized.completedAt) {
    const startedAt = normalized.startedAt;
    const completedAt = normalized.completedAt;
    const elapsedMs = calculateElapsedMs(startedAt, completedAt);
    if (elapsedMs > 0) {
      normalized.generationElapsedMs = elapsedMs;
    }
  }
  return normalized;
}

function rowToJob(row) {
  const request = parseJson(row.request_json, {});
  const mainSlot = request?.modelConfig?.main || {};
  const audioSlot = request?.modelConfig?.audio || {};
  const videoSlot = request?.modelConfig?.video || {};
  const fixedElapsed = row.completed_at ? Number(row.generation_elapsed_ms || 0) : 0;
  const dynamicElapsed = calculateElapsedMs(row.started_at || row.created_at, row.completed_at);
  const elapsedMs = fixedElapsed || dynamicElapsed;

  return {
    id: row.id,
    status: row.status,
    title: row.title,
    prompt: row.prompt,
    videoType: row.video_type,
    duration: row.duration,
    modelVendor: row.model_vendor,
    modelId: row.model_id,
    mainModelVendor: row.main_model_vendor || mainSlot.vendorName || mainSlot.vendorId || "",
    mainModelId: row.main_model_id || mainSlot.modelId || "",
    audioModelVendor: row.audio_model_vendor || audioSlot.vendorName || audioSlot.vendorId || "",
    audioModelId: row.audio_model_id || audioSlot.modelId || "",
    videoModelVendor: row.video_model_vendor || videoSlot.vendorName || videoSlot.vendorId || row.model_vendor,
    videoModelId: row.video_model_id || videoSlot.modelId || row.model_id,
    targetVideoSeconds: row.target_video_seconds || row.duration || 0,
    generationElapsedMs: fixedElapsed,
    elapsedMs,
    mode: row.mode,
    providerTaskId: row.provider_task_id,
    providerStatus: row.provider_status,
    progressMessage: row.progress_message,
    outputFile: row.output_file,
    publicUrl: row.public_url,
    downloadUrl: row.download_url,
    errorMessage: row.error_message,
    request,
    storyboard: parseJson(row.storyboard_json, null),
    result: parseJson(row.result_json, null),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    startedAt: row.started_at,
    completedAt: row.completed_at
  };
}

function migrateJobColumns(db) {
  const existing = new Set(db.prepare("PRAGMA table_info(jobs)").all().map((column) => column.name));
  const columns = [
    ["main_model_vendor", "TEXT NOT NULL DEFAULT ''"],
    ["main_model_id", "TEXT NOT NULL DEFAULT ''"],
    ["audio_model_vendor", "TEXT NOT NULL DEFAULT ''"],
    ["audio_model_id", "TEXT NOT NULL DEFAULT ''"],
    ["video_model_vendor", "TEXT NOT NULL DEFAULT ''"],
    ["video_model_id", "TEXT NOT NULL DEFAULT ''"],
    ["target_video_seconds", "INTEGER NOT NULL DEFAULT 0"],
    ["generation_elapsed_ms", "INTEGER NOT NULL DEFAULT 0"]
  ];

  for (const [name, definition] of columns) {
    if (existing.has(name)) continue;
    db.exec(`ALTER TABLE jobs ADD COLUMN ${name} ${definition}`);
  }
}

function calculateElapsedMs(startedAt, completedAt) {
  if (!startedAt) return 0;
  const started = Date.parse(startedAt);
  if (!Number.isFinite(started)) return 0;
  const completed = completedAt ? Date.parse(completedAt) : Date.now();
  if (!Number.isFinite(completed) || completed < started) return 0;
  return completed - started;
}

function sanitizeRequest(input) {
  return JSON.parse(JSON.stringify(input || {}, (key, value) => {
    if (key === "apiKey") return undefined;
    return value;
  }));
}

function createJobId() {
  const random = Math.random().toString(36).slice(2, 8);
  return `job-${Date.now().toString(36)}-${random}`;
}

function createTitle(prompt) {
  const clean = String(prompt || "视频生成任务").trim().replace(/\s+/g, " ");
  return clean.slice(0, 36) || "视频生成任务";
}

function normalizeDuration(value) {
  const duration = Number(value);
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  return Math.round(duration);
}

function stringifyJson(value) {
  return JSON.stringify(value ?? null);
}

function parseJson(value, fallback) {
  try {
    const parsed = JSON.parse(value);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}
