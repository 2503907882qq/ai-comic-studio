import { getVolcengineApiKey, hasLiveVideoProvider } from "@/lib/config";
import type { DraftScene } from "@/lib/providers/story-provider";
import type {
  ComicGenerationInput,
  StoryScene,
  VideoGenerationStatus,
} from "@/types/comic";

export interface VideoPromptDraft {
  id: string;
  videoPrompt: string;
}

export interface VideoTaskSnapshot {
  status: VideoGenerationStatus;
  taskId?: string;
  requestId?: string;
  videoUrl?: string;
  lastFrameUrl?: string;
  fileUrl?: string;
  errorMessage?: string;
  submittedAt?: string;
  updatedAt: string;
  completedAt?: string;
}

const MOCK_VIDEO_URL =
  "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";

function nowIso() {
  return new Date().toISOString();
}

function getVideoModel() {
  return process.env.VOLCENGINE_VIDEO_MODEL ?? "doubao-seedance-1-0-lite-t2v-250428";
}

function getVideoBaseUrl() {
  return (
    process.env.VOLCENGINE_VIDEO_BASE_URL ??
    "https://operator.las.cn-beijing.volces.com/api/v1"
  );
}

function getVideoRatio(input: ComicGenerationInput) {
  if (process.env.VOLCENGINE_VIDEO_RATIO) {
    return process.env.VOLCENGINE_VIDEO_RATIO;
  }

  return input.targetPlatform.includes("竖屏") ? "9:16" : "16:9";
}

function getVideoDuration(scene: DraftScene | StoryScene) {
  return Math.min(12, Math.max(5, Math.round(scene.durationSeconds)));
}

function buildMockPoster(scene: DraftScene | StoryScene) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280" viewBox="0 0 720 1280"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#190d38"/><stop offset="1" stop-color="#0a111f"/></linearGradient></defs><rect width="720" height="1280" fill="url(#g)"/><circle cx="560" cy="220" r="160" fill="rgba(180,120,255,0.25)"/><circle cx="180" cy="1020" r="220" fill="rgba(68,255,214,0.12)"/><text x="60" y="160" fill="#c8b6ff" font-size="28" font-family="Arial">Mock Video Preview</text><text x="60" y="270" fill="#ffffff" font-size="52" font-weight="700" font-family="Arial">${scene.title}</text><text x="60" y="360" fill="#cbd5e1" font-size="28" font-family="Arial">Seedance Mock Output</text><text x="60" y="430" fill="#f8fafc" font-size="24" font-family="Arial">${scene.shotType} / ${getVideoDuration(scene)}s</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function mapRemoteStatus(value: string | undefined): VideoGenerationStatus {
  switch (value) {
    case "queued":
    case "pending":
      return "submitted";
    case "running":
    case "processing":
      return "running";
    case "succeeded":
    case "completed":
      return "completed";
    case "failed":
    case "cancelled":
    case "canceled":
    case "expired":
      return "failed";
    default:
      return "running";
  }
}

function getErrorMessage(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    return "视频服务返回了无法识别的错误。";
  }

  const record = payload as Record<string, unknown>;
  const message =
    typeof record.message === "string"
      ? record.message
      : typeof record.error === "string"
        ? record.error
        : typeof record.msg === "string"
          ? record.msg
          : null;

  return message ?? "视频任务执行失败。";
}

export function isLiveVideoGenerationEnabled() {
  return hasLiveVideoProvider();
}

export function getVideoProviderLabel() {
  return "火山引擎 Seedance";
}

export function getInitialVideoSceneState(scene: StoryScene): StoryScene {
  return {
    ...scene,
    videoProvider: getVideoProviderLabel(),
    videoMode: isLiveVideoGenerationEnabled() ? "live" : "mock",
    videoStatus: "pending",
    videoTaskId: undefined,
    videoUrl: undefined,
    videoLastFrameUrl: undefined,
    videoFileUrl: undefined,
    videoError: undefined,
    videoSubmittedAt: undefined,
    videoUpdatedAt: undefined,
    videoCompletedAt: undefined,
  };
}

export async function buildVideoPrompts(
  scenes: DraftScene[],
  input: ComicGenerationInput,
): Promise<VideoPromptDraft[]> {
  return scenes.map((scene) => ({
    id: scene.id,
    videoPrompt: `为 ${scene.title} 生成 ${getVideoDuration(scene)} 秒短视频镜头，画幅 ${getVideoRatio(input)}，镜头语言为 ${scene.shotType}，保留 ${input.visualStyle} 的风格一致性，强调 ${input.tone}，人物情绪逐步升级，结尾保留悬念。`,
  }));
}

export function materializeMockVideoScene(scene: StoryScene): StoryScene {
  const timestamp = nowIso();

  return {
    ...scene,
    videoProvider: getVideoProviderLabel(),
    videoMode: "mock",
    videoStatus: "completed",
    videoTaskId: scene.videoTaskId ?? `mock-${scene.id}`,
    videoUrl: MOCK_VIDEO_URL,
    videoLastFrameUrl: buildMockPoster(scene),
    videoFileUrl: MOCK_VIDEO_URL,
    videoError: undefined,
    videoSubmittedAt: scene.videoSubmittedAt ?? timestamp,
    videoUpdatedAt: timestamp,
    videoCompletedAt: timestamp,
  };
}

export async function submitVideoGenerationTask(
  scene: StoryScene,
  input: ComicGenerationInput,
): Promise<VideoTaskSnapshot> {
  const apiKey = getVolcengineApiKey();
  if (!apiKey) {
    return {
      status: "completed",
      taskId: `mock-${scene.id}`,
      videoUrl: MOCK_VIDEO_URL,
      lastFrameUrl: buildMockPoster(scene),
      fileUrl: MOCK_VIDEO_URL,
      submittedAt: nowIso(),
      updatedAt: nowIso(),
      completedAt: nowIso(),
    };
  }

  const response = await fetch(`${getVideoBaseUrl()}/contents/generations/tasks`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: getVideoModel(),
      content: [
        {
          type: "text",
          text: scene.videoPrompt,
        },
      ],
      ratio: getVideoRatio(input),
      duration: getVideoDuration(scene),
      resolution: process.env.VOLCENGINE_VIDEO_RESOLUTION ?? "720p",
      watermark: false,
      return_last_frame: true,
    }),
  });

  const payload = (await response.json().catch(() => null)) as
    | {
        id?: string;
      }
    | null;

  if (!response.ok || !payload?.id) {
    throw new Error(getErrorMessage(payload));
  }

  const submittedAt = nowIso();

  return {
    status: "submitted",
    taskId: payload.id,
    requestId: payload.id,
    submittedAt,
    updatedAt: submittedAt,
  };
}

export async function pollVideoGenerationTask(
  taskId: string,
): Promise<VideoTaskSnapshot> {
  const apiKey = getVolcengineApiKey();
  if (!apiKey) {
    throw new Error("未配置视频服务 API Key。");
  }

  const response = await fetch(
    `${getVideoBaseUrl()}/contents/generations/tasks/${taskId}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    },
  );

  const payload = (await response.json().catch(() => null)) as
    | {
        id?: string;
        status?: string;
        content?: {
          video_url?: string | null;
          last_frame_url?: string | null;
          file_url?: string | null;
        };
      }
    | null;

  if (!response.ok || !payload) {
    throw new Error(getErrorMessage(payload));
  }

  const status = mapRemoteStatus(payload.status);
  const updatedAt = nowIso();

  return {
    status,
    taskId: payload.id ?? taskId,
    requestId: payload.id ?? taskId,
    videoUrl: payload.content?.video_url ?? undefined,
    lastFrameUrl: payload.content?.last_frame_url ?? undefined,
    fileUrl: payload.content?.file_url ?? undefined,
    updatedAt,
    completedAt: status === "completed" ? updatedAt : undefined,
    errorMessage: status === "failed" ? "视频生成失败，请检查火山引擎任务详情。" : undefined,
  };
}
