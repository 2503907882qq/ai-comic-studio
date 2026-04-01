import type { ArchitectureState, ProviderState } from "@/types/comic";
import {
  getSupabasePublishableKey,
  getSupabaseServiceRoleKey,
  getSupabaseUrl,
} from "@/lib/env";

export function hasLiveStoryProvider() {
  return !process.env.FORCE_MOCK_STORY_PROVIDER && Boolean(process.env.GLM_API_KEY);
}

export function getVolcengineApiKey() {
  return process.env.VOLCENGINE_VIDEO_API_KEY ?? process.env.VOLCENGINE_API_KEY ?? "";
}

export function hasLiveVideoProvider() {
  return !process.env.FORCE_MOCK_VIDEO_PROVIDER && Boolean(getVolcengineApiKey());
}

export function getVolcengineImageApiKey() {
  return process.env.VOLCENGINE_IMAGE_API_KEY ?? process.env.VOLCENGINE_API_KEY ?? "";
}

export function hasLiveImageProvider() {
  return !process.env.FORCE_MOCK_IMAGE_PROVIDER && Boolean(getVolcengineImageApiKey());
}

export function getProviderState(): ProviderState {
  const hasGlm = hasLiveStoryProvider();
  const hasSupabaseStorage = Boolean(getSupabaseUrl() && getSupabaseServiceRoleKey());
  const hasSupabaseAuth = Boolean(getSupabaseUrl() && getSupabasePublishableKey());
  const hasLiveVideo = hasLiveVideoProvider();
  const hasLiveImage = hasLiveImageProvider();

  return {
    story:
      process.env.AI_STORY_PROVIDER ??
      (hasGlm ? "GLM live" : "GLM mock"),
    image:
      process.env.AI_IMAGE_PROVIDER ??
      (hasLiveImage ? "Seedream live" : "Seedream mock"),
    video:
      process.env.AI_VIDEO_PROVIDER ??
      (hasLiveVideo ? "Seedance live" : "Seedance mock"),
    storage: hasSupabaseStorage ? "Supabase Storage ready" : "Local storage mock",
    auth: hasSupabaseAuth ? "Supabase Auth ready" : "Guest auth mock",
  };
}

export function getArchitectureState(): ArchitectureState {
  const providerState = getProviderState();

  return {
    frontend: "Next.js 用户界面 / 页面路由 / 组件库",
    api: "Next.js API Routes",
    serviceLayer: "Comic Pipeline Orchestrator",
    authService: providerState.auth === "Supabase Auth ready" ? "认证服务 · Supabase Auth" : "认证服务 · Guest Mock",
    database:
      providerState.storage === "Supabase Storage ready"
        ? "PostgreSQL · Supabase"
        : "PostgreSQL · Local Mock",
    objectStorage:
      providerState.storage === "Supabase Storage ready"
        ? "对象存储 · Supabase Storage"
        : "对象存储 · Local Mock",
    storyProvider: `智谱AI GLM · ${providerState.story}`,
    imageProvider: `火山引擎 Seedream · ${providerState.image}`,
    videoProvider: `火山引擎 Seedance · ${providerState.video}`,
  };
}
