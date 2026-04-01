import { getVolcengineImageApiKey, hasLiveImageProvider } from "@/lib/config";
import type { DraftScene } from "@/lib/providers/story-provider";
import type {
  ComicGenerationInput,
  ImageGenerationStatus,
  StoryScene,
} from "@/types/comic";

export interface ImagePromptDraft {
  id: string;
  imagePrompt: string;
}

export interface ImageTaskSnapshot {
  status: ImageGenerationStatus;
  taskId?: string;
  imageUrl?: string;
  fileUrl?: string;
  errorMessage?: string;
  submittedAt?: string;
  updatedAt: string;
  completedAt?: string;
}

function nowIso() {
  return new Date().toISOString();
}

function getImageModel() {
  return (
    process.env.VOLCENGINE_IMAGE_ENDPOINT_ID ??
    process.env.VOLCENGINE_IMAGE_MODEL ??
    "doubao-seedream-5-0-250821"
  );
}

function getImageApiBaseUrl() {
  return process.env.VOLCENGINE_IMAGE_BASE_URL ?? "https://ark.cn-beijing.volces.com/api/v3";
}

function getImageSize(input: ComicGenerationInput) {
  if (process.env.VOLCENGINE_IMAGE_SIZE) {
    return process.env.VOLCENGINE_IMAGE_SIZE;
  }

  return input.targetPlatform.includes("竖屏") ? "1536x2560" : "2048x2048";
}

function buildMockImage(scene: DraftScene | StoryScene) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="768" height="1280" viewBox="0 0 768 1280"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#13092f"/><stop offset="1" stop-color="#0b1220"/></linearGradient></defs><rect width="768" height="1280" fill="url(#g)"/><circle cx="590" cy="210" r="180" fill="rgba(168,85,247,0.22)"/><circle cx="180" cy="1040" r="200" fill="rgba(16,185,129,0.15)"/><text x="60" y="140" fill="#c4b5fd" font-size="30" font-family="Arial">Mock Image Preview</text><text x="60" y="260" fill="#fff" font-size="58" font-weight="700" font-family="Arial">${scene.title}</text><text x="60" y="350" fill="#cbd5e1" font-size="28" font-family="Arial">${scene.shotType}</text><text x="60" y="960" fill="#f8fafc" font-size="28" font-family="Arial">Seedream Mock Output</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function getErrorMessage(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    return "图片服务返回了无法识别的错误。";
  }

  const record = payload as Record<string, unknown>;
  if (typeof record.error === "string") {
    return record.error;
  }

  const nestedError =
    typeof record.error === "object" && record.error
      ? (record.error as Record<string, unknown>).message
      : null;

  if (typeof nestedError === "string") {
    return nestedError;
  }

  if (typeof record.message === "string") {
    return record.message;
  }

  return "图片生成失败。";
}

export function isLiveImageGenerationEnabled() {
  return hasLiveImageProvider();
}

export function getImageProviderLabel() {
  return "火山引擎 Seedream";
}

export function getInitialImageSceneState(scene: StoryScene): StoryScene {
  return {
    ...scene,
    imageProvider: getImageProviderLabel(),
    imageMode: isLiveImageGenerationEnabled() ? "live" : "mock",
    imageStatus: "pending",
    imageTaskId: undefined,
    imageUrl: undefined,
    imageFileUrl: undefined,
    imageError: undefined,
    imageSubmittedAt: undefined,
    imageUpdatedAt: undefined,
    imageCompletedAt: undefined,
  };
}

export async function buildImagePrompts(
  scenes: DraftScene[],
  input: ComicGenerationInput,
): Promise<ImagePromptDraft[]> {
  return scenes.map((scene) => ({
    id: scene.id,
    imagePrompt: `${input.visualStyle}，${input.genre} 氛围，${scene.title}，主角林浅，${scene.shotType} 构图，适合 ${input.targetPlatform}，高清叙事感海报，强戏剧光影，视觉冲击力强。`,
  }));
}

export function materializeMockImageScene(scene: StoryScene): StoryScene {
  const timestamp = nowIso();
  const url = buildMockImage(scene);

  return {
    ...scene,
    imageProvider: getImageProviderLabel(),
    imageMode: "mock",
    imageStatus: "completed",
    imageTaskId: scene.imageTaskId ?? `mock-${scene.id}`,
    imageUrl: url,
    imageFileUrl: url,
    imageError: undefined,
    imageSubmittedAt: scene.imageSubmittedAt ?? timestamp,
    imageUpdatedAt: timestamp,
    imageCompletedAt: timestamp,
  };
}

export async function submitImageGenerationTask(
  scene: StoryScene,
  input: ComicGenerationInput,
): Promise<ImageTaskSnapshot> {
  const apiKey = getVolcengineImageApiKey();
  if (!apiKey) {
    const timestamp = nowIso();
    return {
      status: "completed",
      taskId: `mock-${scene.id}`,
      imageUrl: buildMockImage(scene),
      fileUrl: buildMockImage(scene),
      submittedAt: timestamp,
      updatedAt: timestamp,
      completedAt: timestamp,
    };
  }

  const response = await fetch(`${getImageApiBaseUrl()}/images/generations`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: getImageModel(),
      prompt: scene.imagePrompt,
      size: getImageSize(input),
      response_format: "url",
    }),
  });

  const payload = (await response.json().catch(() => null)) as
    | {
        created?: number;
        data?: Array<{
          url?: string;
        }>;
      }
    | null;

  if (!response.ok || !payload?.data?.[0]?.url) {
    throw new Error(getErrorMessage(payload));
  }

  const timestamp = nowIso();

  return {
    status: "completed",
    taskId: `img-${scene.id}-${payload.created ?? Date.now()}`,
    imageUrl: payload.data[0].url,
    fileUrl: payload.data[0].url,
    submittedAt: timestamp,
    updatedAt: timestamp,
    completedAt: timestamp,
  };
}
