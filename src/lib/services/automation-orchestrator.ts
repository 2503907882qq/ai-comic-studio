import {
  findProjectRecord,
  listProjectsByOwner,
  upsertProjectRecord,
} from "@/lib/server/project-store";
import {
  getImageProviderLabel,
  isLiveImageGenerationEnabled,
  materializeMockImageScene,
  submitImageGenerationTask,
} from "@/lib/providers/image-provider";
import { buildComicProject, validateGenerationInput } from "@/lib/services/comic-pipeline";
import type {
  AutomationLogEntry,
  AutomationProjectRecord,
  AutomationProjectSummary,
  AutomationState,
  AutomationStep,
  StoryScene,
} from "@/types/comic";

const STEP_DURATION_MS = Number(process.env.AUTOMATION_STEP_MS ?? 800);
const MOCK_IMAGE_SCENE_MS = Number(process.env.MOCK_IMAGE_SCENE_MS ?? 800);

const pipelineBlueprint = [
  {
    id: "storyboard",
    label: "故事拆分与分镜生成",
    provider: "智谱AI GLM",
    description: "根据故事设定生成 logline、角色卡和分镜草案。",
  },
  {
    id: "image-prompts",
    label: "图片提示词编排",
    provider: "火山引擎 Seedream",
    description: "为每个镜头整理图片生成提示词。",
  },
  {
    id: "image-generation",
    label: "图片生成与结果落地",
    provider: "火山引擎 Seedream",
    description: "提交图片任务，并回写图片地址。",
  },
  {
    id: "persistence",
    label: "项目入库与结果持久化",
    provider: "Supabase / Local Store",
    description: "把完整结果与图片地址写回项目记录。",
  },
];

function nowIso() {
  return new Date().toISOString();
}

function buildInitialSteps(createdAt: string): AutomationStep[] {
  return pipelineBlueprint.map((step, index) => ({
    ...step,
    status: index === 0 ? "running" : "pending",
    startedAt: index === 0 ? createdAt : undefined,
  }));
}

function buildInitialLogs(projectTitle: string): AutomationLogEntry[] {
  return [
    {
      at: nowIso(),
      level: "info",
      message: `项目“${projectTitle}”已入队，等待自动化编排开始。`,
    },
  ];
}

function buildInitialAutomation(projectTitle: string, createdAt: string): AutomationState {
  return {
    status: "running",
    currentStage: pipelineBlueprint[0].label,
    progressPercent: 5,
    steps: buildInitialSteps(createdAt),
    logs: buildInitialLogs(projectTitle),
  };
}

function buildProjectId() {
  return `proj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function summarizeProject(record: AutomationProjectRecord): AutomationProjectSummary {
  return {
    projectId: record.projectId,
    projectTitle: record.projectTitle,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    status: record.automation.status,
    currentStage: record.automation.currentStage,
    progressPercent: record.automation.progressPercent,
  };
}

function appendLogIfMissing(
  logs: AutomationLogEntry[],
  message: string,
  level: AutomationLogEntry["level"],
): AutomationLogEntry[] {
  return logs.some((entry) => entry.message === message)
    ? logs
    : [...logs, { at: nowIso(), level, message }];
}

function patchStep(step: AutomationStep, updates: Partial<AutomationStep>): AutomationStep {
  return {
    ...step,
    ...updates,
  };
}

function applyImageSnapshot(
  scene: StoryScene,
  snapshot: {
    status: StoryScene["imageStatus"];
    taskId?: string;
    imageUrl?: string;
    fileUrl?: string;
    errorMessage?: string;
    submittedAt?: string;
    updatedAt: string;
    completedAt?: string;
  },
): StoryScene {
  return {
    ...scene,
    imageProvider: getImageProviderLabel(),
    imageMode: isLiveImageGenerationEnabled() ? "live" : "mock",
    imageStatus: snapshot.status,
    imageTaskId: snapshot.taskId ?? scene.imageTaskId,
    imageUrl: snapshot.imageUrl ?? scene.imageUrl,
    imageFileUrl: snapshot.fileUrl ?? scene.imageFileUrl,
    imageError: snapshot.errorMessage,
    imageSubmittedAt: snapshot.submittedAt ?? scene.imageSubmittedAt,
    imageUpdatedAt: snapshot.updatedAt,
    imageCompletedAt: snapshot.completedAt ?? scene.imageCompletedAt,
  };
}

async function ensureProjectResult(
  record: AutomationProjectRecord,
): Promise<AutomationProjectRecord> {
  if (record.result) {
    return record;
  }

  const result = await buildComicProject(record.input, {
    projectId: record.projectId,
    createdAt: record.createdAt,
  });

  let logs = record.automation.logs;
  logs = appendLogIfMissing(logs, `${pipelineBlueprint[0].label}已完成。`, "success");
  logs = appendLogIfMissing(logs, `${pipelineBlueprint[1].label}已完成。`, "success");
  logs = appendLogIfMissing(
    logs,
    isLiveImageGenerationEnabled()
      ? "已切换到真实图片生成链路，开始提交 Seedream 生图任务。"
      : "未配置真实图片密钥，当前使用 mock 图片承载预览。",
    "info",
  );

  const updatedAt = nowIso();

  return {
    ...record,
    updatedAt,
    result,
    automation: {
      ...record.automation,
      status: "running",
      currentStage: pipelineBlueprint[2].label,
      progressPercent: 55,
      logs,
      steps: record.automation.steps.map((step, index) => {
        if (index < 2) {
          return patchStep(step, {
            status: "completed",
            startedAt: step.startedAt ?? updatedAt,
            finishedAt: step.finishedAt ?? updatedAt,
          });
        }

        if (index === 2) {
          return patchStep(step, {
            status: "running",
            startedAt: step.startedAt ?? updatedAt,
          });
        }

        return patchStep(step, { status: "pending" });
      }),
    },
  };
}

function buildFailedRecord(
  record: AutomationProjectRecord,
  message: string,
): AutomationProjectRecord {
  const updatedAt = nowIso();
  const logs = appendLogIfMissing(record.automation.logs, message, "warning");

  return {
    ...record,
    updatedAt,
    automation: {
      ...record.automation,
      status: "failed",
      currentStage: "图片生成失败",
      progressPercent: Math.max(record.automation.progressPercent, 65),
      logs,
      steps: record.automation.steps.map((step, index) => {
        if (index < 2) {
          return patchStep(step, { status: "completed" });
        }

        if (index === 2) {
          return patchStep(step, {
            status: "failed",
            startedAt: step.startedAt ?? updatedAt,
          });
        }

        return patchStep(step, { status: "pending" });
      }),
    },
  };
}

function getMockReadyCount(record: AutomationProjectRecord) {
  const elapsed = Date.now() - new Date(record.createdAt).getTime();
  const warmup = STEP_DURATION_MS * 2;
  if (elapsed <= warmup) {
    return 0;
  }

  return Math.max(0, Math.floor((elapsed - warmup) / MOCK_IMAGE_SCENE_MS));
}

function advanceMockScenes(record: AutomationProjectRecord): AutomationProjectRecord {
  if (!record.result) {
    return record;
  }

  const readyCount = getMockReadyCount(record);
  let logs = record.automation.logs;

  const scenes: StoryScene[] = record.result.scenes.map((scene, index) => {
    if (index < readyCount) {
      if (scene.imageStatus !== "completed") {
        logs = appendLogIfMissing(logs, `镜头《${scene.title}》图片已落地。`, "success");
      }

      return materializeMockImageScene(scene);
    }

    if (index === readyCount && scene.imageStatus === "pending") {
      logs = appendLogIfMissing(
        logs,
        `镜头《${scene.title}》正在生成 mock 图片预览。`,
        "info",
      );

      return {
        ...scene,
        imageStatus: "running" as const,
        imageTaskId: scene.imageTaskId ?? `mock-${scene.id}`,
        imageSubmittedAt: scene.imageSubmittedAt ?? nowIso(),
        imageUpdatedAt: nowIso(),
      };
    }

    return scene;
  });

  return {
    ...record,
    updatedAt: nowIso(),
    result: {
      ...record.result,
      scenes,
    },
    automation: {
      ...record.automation,
      logs,
    },
  };
}

async function advanceLiveScenes(
  record: AutomationProjectRecord,
): Promise<AutomationProjectRecord> {
  if (!record.result) {
    return record;
  }

  let logs = record.automation.logs;
  const scenes = [...record.result.scenes];

  for (let index = 0; index < scenes.length; index += 1) {
    const scene = scenes[index];
    if (scene.imageStatus === "completed") {
      continue;
    }

    try {
      const snapshot = await submitImageGenerationTask(scene, record.input);
      scenes[index] = applyImageSnapshot(scene, snapshot);
      logs = appendLogIfMissing(
        logs,
        `镜头《${scene.title}》图片已生成。`,
        "success",
      );
    } catch (error) {
      return buildFailedRecord(
        {
          ...record,
          result: {
            ...record.result,
            scenes,
          },
          automation: {
            ...record.automation,
            logs,
          },
        },
        error instanceof Error
          ? `图片任务提交失败：${error.message}`
          : "图片任务提交失败，请检查图片服务配置。",
      );
    }
  }

  return {
    ...record,
    updatedAt: nowIso(),
    result: {
      ...record.result,
      scenes,
    },
    automation: {
      ...record.automation,
      logs,
    },
  };
}

function finalizeAutomation(record: AutomationProjectRecord): AutomationProjectRecord {
  if (!record.result) {
    return record;
  }

  const sceneCount = Math.max(1, record.result.scenes.length);
  const completedSceneCount = record.result.scenes.filter(
    (scene) => scene.imageStatus === "completed",
  ).length;
  const failedScene = record.result.scenes.find((scene) => scene.imageStatus === "failed");
  const allCompleted = completedSceneCount === sceneCount;
  const updatedAt = nowIso();

  let logs = record.automation.logs;
  let status: AutomationState["status"] = record.automation.status;
  let currentStage = pipelineBlueprint[2].label;

  const steps = record.automation.steps.map((step, index) => {
    if (index < 2) {
      return patchStep(step, {
        status: "completed",
        finishedAt: step.finishedAt ?? updatedAt,
      });
    }

    if (index === 2) {
      if (failedScene || status === "failed") {
        status = "failed";
        currentStage = "图片生成失败";
        return patchStep(step, {
          status: "failed",
          startedAt: step.startedAt ?? updatedAt,
        });
      }

      if (allCompleted) {
        return patchStep(step, {
          status: "completed",
          startedAt: step.startedAt ?? updatedAt,
          finishedAt: step.finishedAt ?? updatedAt,
        });
      }

      return patchStep(step, {
        status: "running",
        startedAt: step.startedAt ?? updatedAt,
      });
    }

    if (allCompleted && status !== "failed") {
      status = "completed";
      currentStage = "自动化编排已完成";
      logs = appendLogIfMissing(logs, "所有图片任务已完成，结果已落地。", "success");
      return patchStep(step, {
        status: "completed",
        startedAt: step.startedAt ?? updatedAt,
        finishedAt: step.finishedAt ?? updatedAt,
      });
    }

    return patchStep(step, { status: "pending" });
  });

  const imageRatio = completedSceneCount / sceneCount;
  const progressPercent =
    status === "completed"
      ? 100
      : status === "failed"
        ? Math.max(record.automation.progressPercent, Math.round(55 + imageRatio * 30))
        : Math.min(96, Math.round(55 + imageRatio * 35));

  return {
    ...record,
    updatedAt,
    automation: {
      ...record.automation,
      status,
      currentStage,
      progressPercent,
      steps,
      logs,
    },
  };
}

export async function createAutomationProject(
  payload: unknown,
  ownerId: string,
): Promise<AutomationProjectRecord | null> {
  const input = validateGenerationInput(payload);
  if (!input) {
    return null;
  }

  const createdAt = nowIso();
  const record: AutomationProjectRecord = {
    projectId: buildProjectId(),
    ownerId,
    projectTitle: input.title,
    createdAt,
    updatedAt: createdAt,
    input,
    automation: buildInitialAutomation(input.title, createdAt),
    result: null,
  };

  await upsertProjectRecord(record);
  return record;
}

export async function advanceAutomationProject(
  record: AutomationProjectRecord,
): Promise<AutomationProjectRecord> {
  if (record.automation.status === "completed" && record.result) {
    return record;
  }

  if (record.automation.status === "failed") {
    return record;
  }

  let nextRecord = await ensureProjectResult(record);
  nextRecord = isLiveImageGenerationEnabled()
    ? await advanceLiveScenes(nextRecord)
    : advanceMockScenes(nextRecord);
  nextRecord = finalizeAutomation(nextRecord);

  await upsertProjectRecord(nextRecord);
  return nextRecord;
}

export async function getAutomationProject(
  projectId: string,
  ownerId: string,
): Promise<AutomationProjectRecord | null> {
  const record = await findProjectRecord(projectId, ownerId);
  if (!record) {
    return null;
  }

  return advanceAutomationProject(record);
}

export async function listAutomationProjects(
  ownerId?: string,
): Promise<AutomationProjectSummary[]> {
  const records = await listProjectsByOwner(ownerId);
  const advancedRecords = await Promise.all(records.map(advanceAutomationProject));

  return advancedRecords.map(summarizeProject);
}
