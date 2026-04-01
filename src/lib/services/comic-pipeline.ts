import {
  getArchitectureState,
  getProviderState,
  hasLiveImageProvider,
  hasLiveVideoProvider,
} from "@/lib/config";
import {
  buildImagePrompts,
  getInitialImageSceneState,
} from "@/lib/providers/image-provider";
import { generateStoryboard } from "@/lib/providers/story-provider";
import {
  buildVideoPrompts,
  getInitialVideoSceneState,
} from "@/lib/providers/video-provider";
import { getSupabaseServiceRoleKey, getSupabaseUrl } from "@/lib/env";
import { authorizeGenerationRequest } from "@/lib/platform/auth-service";
import { reserveProjectAssets } from "@/lib/platform/asset-storage";
import { saveProjectDraft } from "@/lib/platform/project-repository";
import type {
  ComicGenerationInput,
  ComicProjectResult,
  StoryScene,
} from "@/types/comic";

export function validateGenerationInput(
  value: unknown,
): ComicGenerationInput | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const candidate = value as Record<string, unknown>;
  const textFields = [
    "title",
    "genre",
    "tone",
    "audience",
    "visualStyle",
    "targetPlatform",
    "storySeed",
  ] as const;

  for (const key of textFields) {
    if (typeof candidate[key] !== "string" || !candidate[key]?.toString().trim()) {
      return null;
    }
  }

  const episodeLength = Number(candidate.episodeLength);
  if (!Number.isFinite(episodeLength) || episodeLength < 20 || episodeLength > 180) {
    return null;
  }

  return {
    title: candidate.title as string,
    genre: candidate.genre as string,
    tone: candidate.tone as string,
    audience: candidate.audience as string,
    visualStyle: candidate.visualStyle as string,
    episodeLength,
    targetPlatform: candidate.targetPlatform as string,
    storySeed: candidate.storySeed as string,
  };
}

export async function buildComicProject(
  input: ComicGenerationInput,
  options?: {
    projectId?: string;
    createdAt?: string;
    request?: Request;
  },
): Promise<ComicProjectResult> {
  const projectId = options?.projectId ?? `proj-${Date.now()}`;
  const providerState = getProviderState();
  const architectureState = getArchitectureState();

  const authContext = await authorizeGenerationRequest(options?.request);
  const storyboard = await generateStoryboard(input);
  const imagePrompts = await buildImagePrompts(storyboard.scenes, input);
  const videoPrompts = await buildVideoPrompts(storyboard.scenes, input);
  const savedRecord = await saveProjectDraft(projectId, authContext.ownerId);
  const storageReservation = await reserveProjectAssets(projectId, authContext.ownerId);

  const scenes: StoryScene[] = storyboard.scenes
    .map(
      (scene): StoryScene => ({
        ...scene,
        imagePrompt:
          imagePrompts.find((prompt) => prompt.id === scene.id)?.imagePrompt ??
          "图片提示词暂未生成",
        imageProvider: "火山引擎 Seedream",
        imageMode: hasLiveImageProvider() ? "live" : "mock",
        imageStatus: "pending",
        videoPrompt:
          videoPrompts.find((prompt) => prompt.id === scene.id)?.videoPrompt ??
          "视频提示词暂未生成",
        videoProvider: "火山引擎 Seedance",
        videoMode: hasLiveVideoProvider() ? "live" : "mock",
        videoStatus: "pending",
      }),
    )
    .map(getInitialImageSceneState)
    .map(getInitialVideoSceneState);

  return {
    projectId,
    projectTitle: input.title,
    episodeTitle: storyboard.episodeTitle,
    logline: storyboard.logline,
    createdAt: options?.createdAt ?? new Date().toISOString(),
    providerState,
    architectureState,
    persistence: {
      projectRecordId: savedRecord.projectRecordId,
      assetBasePath: storageReservation.assetBasePath,
      authMode: authContext.authMode,
    },
    providerArtifacts: [
      storyboard.artifact,
      {
        provider: "火山引擎 Seedream",
        mode: hasLiveImageProvider() ? "live" : "mock",
        model:
          process.env.VOLCENGINE_IMAGE_ENDPOINT_ID ??
          process.env.VOLCENGINE_IMAGE_MODEL ??
          process.env.AI_IMAGE_PROVIDER ??
          "seedream-prompt-planner",
      },
      {
        provider: "火山引擎 Seedance",
        mode: hasLiveVideoProvider() ? "live" : "mock",
        model:
          process.env.VOLCENGINE_VIDEO_MODEL ??
          process.env.AI_VIDEO_PROVIDER ??
          "seedance-prompt-planner",
      },
      {
        provider: "项目存储",
        mode: getSupabaseServiceRoleKey() ? "live" : "mock",
        persistedTo:
          getSupabaseUrl() && getSupabaseServiceRoleKey()
            ? "supabase"
            : ".data/projects.json",
      },
    ],
    characterDeck: storyboard.characterDeck,
    scenes,
  };
}
