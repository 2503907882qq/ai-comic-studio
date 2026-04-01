import { hasLiveStoryProvider } from "@/lib/config";
import type {
  CharacterCard,
  ComicGenerationInput,
  ProviderArtifact,
} from "@/types/comic";

export interface DraftScene {
  id: string;
  order: number;
  title: string;
  summary: string;
  narration: string;
  shotType: string;
  durationSeconds: number;
}

export interface StoryboardDraft {
  logline: string;
  episodeTitle: string;
  characterDeck: CharacterCard[];
  scenes: DraftScene[];
  artifact: ProviderArtifact;
}

const shotTypes = ["远景开场", "中景对话", "特写压迫", "推镜揭示", "反打冲突", "情绪收束"];

const sceneMoods = [
  "把主角抛进失控环境，先交代她眼前的生存压力。",
  "让关键线索第一次出现，但不要完全解释清楚。",
  "制造一次公众层面的爆点，让角色必须继续追下去。",
  "把代价摆到台面上，让观众意识到系统并不只是工具。",
  "安排正反信息冲突，逼主角做一次高风险选择。",
  "最后用反转或钩子，把下一集的期待拉起来。",
];

const characterNames = ["林浅", "周燃", "程屿"];

function buildCharacters(input: ComicGenerationInput): CharacterCard[] {
  return [
    {
      name: characterNames[0],
      role: "主角 / 创作者",
      trait: `擅长观察情绪走势，正在被 ${input.genre} 的现实困境拖入更深的谜团。`,
    },
    {
      name: characterNames[1],
      role: "关键同伴 / 对照角色",
      trait: "嘴上冷静克制，行动上却总在最危险的节点替主角兜底。",
    },
    {
      name: characterNames[2],
      role: "隐藏对手 / 变量",
      trait: "看似提供答案，实则不断推动主角进入更高风险的流量场。",
    },
  ];
}

function buildSceneSummary(input: ComicGenerationInput, index: number): string {
  return `围绕“${input.storySeed}”展开第 ${index + 1} 个关键节点，${sceneMoods[index]} 这一段重点突出 ${input.tone} 的节奏感，并为 ${input.audience} 保留强钩子。`;
}

function buildScenes(input: ComicGenerationInput): DraftScene[] {
  const count = Math.max(4, Math.min(6, Math.round(input.episodeLength / 12)));
  const duration = Math.max(6, Math.round(input.episodeLength / count));

  return Array.from({ length: count }, (_, index) => {
    const order = index + 1;
    const sceneTitle =
      order === 1
        ? "流量异动"
        : order === count
          ? "直播间的回声"
          : `转折镜头 ${order}`;

    return {
      id: `scene-${order}`,
      order,
      title: sceneTitle,
      summary: buildSceneSummary(input, index),
      narration: `旁白聚焦 ${characterNames[0]} 的主观感受：她意识到这不是一次普通的内容爆发，而是现实与数据正在互相吞噬。`,
      shotType: shotTypes[index % shotTypes.length],
      durationSeconds: duration,
    };
  });
}

function stripJsonFence(value: string): string {
  return value
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function normalizeDraftScene(scene: Partial<DraftScene>, index: number, fallback: DraftScene) {
  return {
    id: `scene-${index + 1}`,
    order: index + 1,
    title: scene.title?.trim() || fallback.title,
    summary: scene.summary?.trim() || fallback.summary,
    narration: scene.narration?.trim() || fallback.narration,
    shotType: scene.shotType?.trim() || fallback.shotType,
    durationSeconds:
      typeof scene.durationSeconds === "number" && Number.isFinite(scene.durationSeconds)
        ? scene.durationSeconds
        : fallback.durationSeconds,
  };
}

async function generateStoryboardWithGlm(
  input: ComicGenerationInput,
): Promise<StoryboardDraft | null> {
  if (!hasLiveStoryProvider()) {
    return null;
  }

  const apiKey = process.env.GLM_API_KEY;
  if (!apiKey) {
    return null;
  }

  const endpoint =
    process.env.GLM_API_BASE_URL ??
    "https://open.bigmodel.cn/api/paas/v4/chat/completions";
  const model = process.env.GLM_MODEL ?? "glm-5";
  const fallbackScenes = buildScenes(input);

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.6,
      stream: false,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "你是专业的短剧分镜策划，请输出严格 JSON。字段必须包含 logline、episodeTitle、characterDeck、scenes。",
        },
        {
          role: "user",
          content: `请基于以下项目配置生成一集 AI 漫剧分镜 JSON：
标题：${input.title}
题材：${input.genre}
调性：${input.tone}
目标受众：${input.audience}
画面风格：${input.visualStyle}
单集时长：${input.episodeLength} 秒
目标平台：${input.targetPlatform}
故事设定：${input.storySeed}

要求：
1. 生成 4 到 6 个 scenes。
2. 每个 scene 包含 title、summary、narration、shotType、durationSeconds。
3. characterDeck 至少 3 个角色，每个角色包含 name、role、trait。
4. 所有输出必须是中文 JSON，不要解释。`,
        },
      ],
    }),
  });

  if (!response.ok) {
    return null;
  }

  const payload = (await response.json()) as {
    id?: string;
    choices?: Array<{
      message?: {
        content?: string;
      };
    }>;
  };

  const content = payload.choices?.[0]?.message?.content;
  if (!content) {
    return null;
  }

  try {
    const parsed = JSON.parse(stripJsonFence(content)) as {
      logline?: string;
      episodeTitle?: string;
      characterDeck?: CharacterCard[];
      scenes?: Array<Partial<DraftScene>>;
    };

    const normalizedScenes = (parsed.scenes ?? fallbackScenes)
      .slice(0, fallbackScenes.length)
      .map((scene, index) =>
        normalizeDraftScene(scene, index, fallbackScenes[index] ?? fallbackScenes[0]),
      );

    return {
      logline:
        parsed.logline?.trim() ||
        `${input.genre} × ${input.tone} 的 ${input.targetPlatform} 漫剧项目。`,
      episodeTitle: parsed.episodeTitle?.trim() || `第 1 集：${normalizedScenes[0]?.title ?? "开场"}`,
      characterDeck:
        parsed.characterDeck?.filter((character) => character.name && character.role) ||
        buildCharacters(input),
      scenes: normalizedScenes,
      artifact: {
        provider: "智谱AI GLM",
        mode: "live",
        model,
        requestId: payload.id,
      },
    };
  } catch {
    return null;
  }
}

export async function generateStoryboard(
  input: ComicGenerationInput,
): Promise<StoryboardDraft> {
  const liveDraft = await generateStoryboardWithGlm(input);
  if (liveDraft) {
    return liveDraft;
  }

  const scenes = buildScenes(input);

  return {
    logline: `${input.genre} × ${input.tone} 的 ${input.targetPlatform} 漫剧项目。主线围绕“${input.storySeed}”展开，通过 ${scenes.length} 个镜头完成一次高密度起承转合。`,
    episodeTitle: `第 1 集：${scenes[0]?.title ?? "开场"}`,
    characterDeck: buildCharacters(input),
    scenes,
    artifact: {
      provider: "智谱AI GLM",
      mode: "mock",
      model: "mock-storyboard-engine",
    },
  };
}
