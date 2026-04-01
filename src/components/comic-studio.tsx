"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session, SupabaseClient, User } from "@supabase/supabase-js";

import { getSupabaseBrowserClient } from "@/lib/client/supabase-browser";
import type {
  AutomationLogEntry,
  AutomationProjectRecord,
  AutomationProjectSummary,
  AutomationState,
  ComicGenerationInput,
  ComicProjectResult,
  ImageGenerationStatus,
  ProviderState,
  StoryScene,
} from "@/types/comic";

const defaultInput: ComicGenerationInput = {
  title: "失控直播间",
  genre: "都市悬疑",
  tone: "高能反转",
  audience: "抖音短剧用户",
  visualStyle: "霓虹赛博 + 动漫分镜",
  episodeLength: 55,
  targetPlatform: "短视频竖屏",
  storySeed:
    "一名濒临失业的女编导意外接入会预测爆款舆情的神秘系统，却发现每次流量暴涨都伴随着现实中的失踪事件。",
};

const videoBoardEnabled = process.env.NEXT_PUBLIC_ENABLE_VIDEO_BOARD === "1";

interface ComicStudioProps {
  authConfig: {
    supabaseUrl: string;
    supabaseAnonKey: string;
  };
}

interface AuthPanelState {
  email: string;
  password: string;
  mode: "sign-in" | "sign-up";
  isSubmitting: boolean;
  message: string | null;
}

function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

function Field({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  type?: "text" | "number" | "password";
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm text-slate-300">{label}</span>
      <input
        className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 outline-none transition focus:border-violet-300/45"
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function SceneImageStatusChip({ status }: { status: ImageGenerationStatus }) {
  const labels: Record<ImageGenerationStatus, string> = {
    pending: "待出图",
    submitted: "已提交",
    running: "生成中",
    completed: "已出图",
    failed: "失败",
  };

  const styles =
    status === "completed"
      ? "border-emerald-300/20 bg-emerald-300/10 text-emerald-100"
      : status === "running" || status === "submitted"
        ? "border-amber-300/20 bg-amber-300/10 text-amber-100"
        : status === "failed"
          ? "border-rose-300/20 bg-rose-300/10 text-rose-100"
          : "border-white/10 bg-white/5 text-slate-300";

  return <span className={`rounded-full border px-3 py-1 text-xs ${styles}`}>{labels[status]}</span>;
}

function BoardModeChip({
  label,
  mode,
}: {
  label: string;
  mode: "live" | "mock";
}) {
  const styles =
    mode === "live"
      ? "border-emerald-300/20 bg-emerald-300/10 text-emerald-100"
      : "border-amber-300/20 bg-amber-300/10 text-amber-100";

  return (
    <span className={`rounded-full border px-3 py-1 text-xs ${styles}`}>
      {label} · {mode === "live" ? "已开通" : "待开通"}
    </span>
  );
}

function BoardTabButton({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={`rounded-full px-4 py-2 text-sm transition ${
        active
          ? "bg-white text-slate-950"
          : "border border-white/10 bg-white/5 text-slate-300 hover:border-violet-300/30"
      }`}
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  );
}

function SceneJumpButton({
  active,
  scene,
  onClick,
}: {
  active: boolean;
  scene: StoryScene;
  onClick: () => void;
}) {
  return (
    <button
      className={`min-w-40 rounded-2xl border px-4 py-3 text-left transition ${
        active
          ? "border-violet-300/35 bg-violet-300/10"
          : "border-white/8 bg-white/[0.03] hover:border-violet-300/20"
      }`}
      onClick={onClick}
      type="button"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs uppercase tracking-[0.22em] text-slate-400">
          Scene {scene.order.toString().padStart(2, "0")}
        </span>
        <SceneImageStatusChip status={scene.imageStatus} />
      </div>
      <p className="mt-3 line-clamp-1 text-sm font-medium text-white">{scene.title}</p>
    </button>
  );
}

function RailButton({
  active,
  label,
}: {
  active?: boolean;
  label: string;
}) {
  return (
    <button
      className={`w-full rounded-2xl px-3 py-3 text-left text-sm transition ${
        active
          ? "border border-violet-300/30 bg-violet-300/12 text-white"
          : "border border-transparent bg-white/[0.03] text-slate-400 hover:border-violet-300/20 hover:text-white"
      }`}
      type="button"
    >
      {label}
    </button>
  );
}

function CompactImagePreview({ scene }: { scene: StoryScene }) {
  return (
    <article className="rounded-[1.6rem] border border-emerald-300/12 bg-[linear-gradient(180deg,rgba(8,25,21,0.88),rgba(7,10,17,0.96))] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-emerald-200/70">
            Scene {scene.order.toString().padStart(2, "0")}
          </p>
          <h4 className="mt-2 text-xl font-semibold text-white">{scene.title}</h4>
        </div>
        <SceneImageStatusChip status={scene.imageStatus} />
      </div>

      {scene.imageUrl ? (
        <img
          alt={`${scene.title} 生成图片`}
          className="mt-4 h-80 w-full rounded-2xl border border-white/8 bg-black/30 object-cover"
          src={scene.imageUrl}
        />
      ) : (
        <div className="mt-4 flex h-80 items-center justify-center rounded-2xl border border-dashed border-white/10 bg-black/20 text-sm text-slate-400">
          图片生成中
        </div>
      )}

      <div className="mt-4 grid gap-3">
        <div className="rounded-2xl border border-white/8 bg-black/20 p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-400">镜头描述</p>
          <p className="mt-2 text-sm leading-7 text-slate-200">{scene.summary}</p>
        </div>
        <div className="rounded-2xl border border-white/8 bg-black/20 p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-400">出图提示词</p>
          <p className="mt-2 line-clamp-6 text-sm leading-7 text-slate-200">{scene.imagePrompt}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-slate-200">
          {scene.imageProvider}
        </span>
        <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-slate-200">
          {scene.imageMode}
        </span>
        {scene.imageUrl ? (
          <a
            className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-slate-100 transition hover:border-violet-300/30"
            href={scene.imageUrl}
            rel="noreferrer"
            target="_blank"
          >
            打开图片
          </a>
        ) : null}
      </div>
    </article>
  );
}

function CompactVideoPreview({ scene }: { scene: StoryScene }) {
  return (
    <article className="rounded-[1.6rem] border border-amber-300/12 bg-[linear-gradient(180deg,rgba(28,18,7,0.86),rgba(8,10,17,0.96))] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-amber-100/70">
            Scene {scene.order.toString().padStart(2, "0")}
          </p>
          <h4 className="mt-2 text-xl font-semibold text-white">{scene.title}</h4>
        </div>
        <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-200">
          {scene.videoMode}
        </div>
      </div>

      <div className="mt-4 flex h-80 items-center justify-center rounded-2xl border border-dashed border-white/10 bg-black/20 text-center text-sm leading-7 text-slate-400">
        当前视频能力未开通
        <br />
        这里先展示镜头规划与视频提示词
      </div>

      <div className="mt-4 grid gap-3">
        <div className="rounded-2xl border border-white/8 bg-black/20 p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-400">镜头描述</p>
          <p className="mt-2 text-sm leading-7 text-slate-200">{scene.summary}</p>
        </div>
        <div className="rounded-2xl border border-white/8 bg-black/20 p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-400">视频提示词</p>
          <p className="mt-2 line-clamp-6 text-sm leading-7 text-slate-200">{scene.videoPrompt}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-slate-200">
          {scene.videoProvider}
        </span>
        <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-slate-200">
          {scene.videoMode}
        </span>
      </div>
    </article>
  );
}

function ImageSceneCard({ scene }: { scene: StoryScene }) {
  return (
    <article className="panel glow-frame rounded-3xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-violet-200/70">
            Scene {scene.order.toString().padStart(2, "0")}
          </p>
          <h3 className="mt-2 text-xl font-semibold text-white">{scene.title}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-sm text-slate-200">
            {scene.shotType} · {scene.durationSeconds}s
          </div>
          <SceneImageStatusChip status={scene.imageStatus} />
        </div>
      </div>

      <p className="mt-4 text-sm leading-7 text-slate-300">{scene.summary}</p>

      <div className="mt-4 grid gap-3 text-sm md:grid-cols-[0.8fr_1.2fr]">
        <div className="rounded-2xl border border-white/8 bg-black/20 p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-violet-200/70">旁白 / 台词</p>
          <p className="mt-2 leading-7 text-slate-200">{scene.narration}</p>
        </div>
        <div className="rounded-2xl border border-white/8 bg-black/20 p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-emerald-200/70">出图提示词</p>
          <p className="mt-2 leading-7 text-slate-200">{scene.imagePrompt}</p>
          <div className="mt-4 grid gap-2 text-sm text-slate-300">
            <p>提供方：{scene.imageProvider}</p>
            <p>模式：{scene.imageMode}</p>
            <p>任务 ID：{scene.imageTaskId ?? "待创建"}</p>
            <p>状态：{scene.imageStatus}</p>
          </div>
          {scene.imageError ? (
            <div className="mt-4 rounded-2xl border border-rose-300/20 bg-rose-300/10 px-4 py-3 text-sm text-rose-100">
              {scene.imageError}
            </div>
          ) : null}
        </div>
      </div>

      {scene.imageUrl ? (
        <div className="mt-4 rounded-2xl border border-white/8 bg-black/20 p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-cyan-100/70">图片结果</p>
          <img
            alt={`${scene.title} 生成图片`}
            className="mt-4 max-h-[28rem] w-full rounded-2xl border border-white/8 bg-black/40 object-cover"
            src={scene.imageUrl}
          />
          <div className="mt-4 flex flex-wrap gap-3 text-sm">
            <a
              className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-slate-100 transition hover:border-violet-300/30"
              href={scene.imageUrl}
              rel="noreferrer"
              target="_blank"
            >
              打开图片
            </a>
            {scene.imageFileUrl ? (
              <a
                className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-slate-100 transition hover:border-violet-300/30"
                href={scene.imageFileUrl}
                rel="noreferrer"
                target="_blank"
              >
                下载原图
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </article>
  );
}

function VideoSceneCard({ scene }: { scene: StoryScene }) {
  return (
    <article className="rounded-3xl border border-white/8 bg-black/20 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-violet-200/70">
            Scene {scene.order.toString().padStart(2, "0")}
          </p>
          <h3 className="mt-2 text-xl font-semibold text-white">{scene.title}</h3>
        </div>
        <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-sm text-slate-200">
          {scene.shotType} · {scene.durationSeconds}s
        </div>
      </div>

      <p className="mt-4 text-sm leading-7 text-slate-300">{scene.summary}</p>

      <div className="mt-4 rounded-2xl border border-white/8 bg-white/4 p-4 text-sm">
        <p className="text-xs uppercase tracking-[0.18em] text-amber-100/70">视频提示词</p>
        <p className="mt-2 leading-7 text-slate-200">{scene.videoPrompt}</p>
        <div className="mt-4 grid gap-2 text-sm text-slate-300 sm:grid-cols-2">
          <p>提供方：{scene.videoProvider}</p>
          <p>模式：{scene.videoMode}</p>
          <p>任务 ID：{scene.videoTaskId ?? "待开通"}</p>
          <p>状态：{scene.videoStatus}</p>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-dashed border-white/10 bg-white/[0.03] p-4 text-sm text-slate-300">
        {scene.videoMode === "live"
          ? "视频能力开通后，这里会展示生成结果和下载入口。"
          : "当前视频板块还没有申请可用 key，先保留提示词与镜头规划，后续接入后可直接升级为真实生成。"}
      </div>
    </article>
  );
}

function StepStatusChip({ status }: { status: AutomationState["steps"][number]["status"] }) {
  const styles =
    status === "completed"
      ? "border-emerald-300/20 bg-emerald-300/10 text-emerald-100"
      : status === "running"
        ? "border-violet-300/20 bg-violet-300/10 text-violet-100"
        : status === "failed"
          ? "border-rose-300/20 bg-rose-300/10 text-rose-100"
          : "border-white/10 bg-white/5 text-slate-300";

  return <span className={`rounded-full border px-3 py-1 text-xs ${styles}`}>{status}</span>;
}

function ProjectStatusChip({ status }: { status: AutomationProjectSummary["status"] }) {
  const styles =
    status === "completed"
      ? "border-emerald-300/20 bg-emerald-300/10 text-emerald-100"
      : status === "running"
        ? "border-amber-300/20 bg-amber-300/10 text-amber-100"
        : status === "failed"
          ? "border-rose-300/20 bg-rose-300/10 text-rose-100"
          : "border-white/10 bg-white/5 text-slate-300";

  return <span className={`rounded-full border px-3 py-1 text-xs ${styles}`}>{status}</span>;
}

function QuickMetaPill({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-full border border-white/8 bg-white/4 px-3 py-2 text-sm text-slate-200">
      <span className="text-slate-400">{label}</span>
      <span className="ml-2 text-white">{value}</span>
    </div>
  );
}

function AuthCard({
  enabled,
  user,
  state,
  onChange,
  onSubmit,
  onToggleMode,
  onSignOut,
}: {
  enabled: boolean;
  user: User | null;
  state: AuthPanelState;
  onChange: (field: "email" | "password", value: string) => void;
  onSubmit: () => void;
  onToggleMode: () => void;
  onSignOut: () => void;
}) {
  if (!enabled) {
    return (
      <div className="rounded-[1.5rem] border border-white/8 bg-black/20 p-4">
        <p className="text-xs uppercase tracking-[0.18em] text-slate-400">登录状态</p>
        <p className="mt-3 text-sm leading-7 text-slate-300">
          当前未配置 Supabase Auth，系统会先以匿名会话隔离项目。
        </p>
      </div>
    );
  }

  if (user) {
    return (
      <div className="rounded-[1.5rem] border border-white/8 bg-black/20 p-4">
        <p className="text-xs uppercase tracking-[0.18em] text-slate-400">登录状态</p>
        <p className="mt-3 text-sm text-white">{user.email}</p>
        <p className="mt-2 text-sm leading-7 text-slate-300">
          现在会优先按你的登录账号隔离项目和生成记录。
        </p>
        <button
          className="mt-4 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-100 transition hover:border-violet-300/30"
          onClick={onSignOut}
          type="button"
        >
          退出登录
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-[1.5rem] border border-white/8 bg-black/20 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs uppercase tracking-[0.18em] text-slate-400">登录</p>
        <button
          className="text-sm text-violet-200 transition hover:text-white"
          onClick={onToggleMode}
          type="button"
        >
          {state.mode === "sign-in" ? "去注册" : "去登录"}
        </button>
      </div>

      <div className="mt-4 grid gap-3">
        <Field label="邮箱" value={state.email} onChange={(value) => onChange("email", value)} />
        <Field
          label="密码"
          value={state.password}
          onChange={(value) => onChange("password", value)}
          type="password"
        />
      </div>

      <button
        className="mt-4 rounded-full bg-[linear-gradient(135deg,#f0e1ff_0%,#b58cff_45%,#7b5cff_100%)] px-5 py-2 text-sm font-semibold text-slate-950 transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-70"
        disabled={state.isSubmitting}
        onClick={onSubmit}
        type="button"
      >
        {state.isSubmitting
          ? "提交中..."
          : state.mode === "sign-in"
            ? "登录账号"
            : "注册账号"}
      </button>

      <p className="mt-3 text-xs leading-6 text-slate-400">
        {state.mode === "sign-in"
          ? "登录后，项目会按账号隔离。"
          : "如果 Supabase 开启邮箱确认，注册后需要先去邮箱确认。"}
      </p>

      {state.message ? (
        <div className="mt-3 rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3 text-sm text-slate-200">
          {state.message}
        </div>
      ) : null}
    </div>
  );
}

function LogsPanel({ logs }: { logs: AutomationLogEntry[] }) {
  if (!logs.length) {
    return null;
  }

  return (
    <details className="rounded-[1.75rem] border border-white/8 bg-black/20 p-5">
      <summary className="cursor-pointer list-none text-xs uppercase tracking-[0.22em] text-violet-200/70">
        运行日志
      </summary>
      <div className="mt-4 grid gap-3">
        {logs
          .slice()
          .reverse()
          .map((log) => (
            <div
              key={`${log.at}-${log.message}`}
              className="rounded-2xl border border-white/8 bg-white/4 px-4 py-3"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-white">{log.message}</span>
                <span className="text-xs text-slate-400">{formatTimestamp(log.at)}</span>
              </div>
            </div>
          ))}
      </div>
    </details>
  );
}

function ResultPanel({ result }: { result: ComicProjectResult }) {
  const [boardTab, setBoardTab] = useState<"image" | "video">("image");
  const [selectedSceneId, setSelectedSceneId] = useState<string>(result.scenes[0]?.id ?? "");
  const imageBoardMode = result.providerState.image.includes("live") ? "live" : "mock";
  const videoBoardMode = result.providerState.video.includes("live") ? "live" : "mock";
  const selectedScene =
    result.scenes.find((scene) => scene.id === selectedSceneId) ?? result.scenes[0] ?? null;

  useEffect(() => {
    setSelectedSceneId(result.scenes[0]?.id ?? "");
  }, [result.projectTitle, result.scenes]);

  if (!selectedScene) {
    return null;
  }

  return (
    <div className="grid gap-4">
      <div className="rounded-[1.7rem] border border-white/8 bg-black/20 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-violet-200/70">预览工作台</p>
            <h3 className="mt-2 text-2xl font-semibold text-white">{result.projectTitle}</h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <BoardTabButton
              active={boardTab === "image"}
              label="图片"
              onClick={() => setBoardTab("image")}
            />
            {videoBoardEnabled ? (
              <BoardTabButton
                active={boardTab === "video"}
                label="视频"
                onClick={() => setBoardTab("video")}
              />
            ) : null}
          </div>
        </div>

        <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
          {result.scenes.map((scene) => (
            <SceneJumpButton
              key={scene.id}
              active={scene.id === selectedScene.id}
              scene={scene}
              onClick={() => setSelectedSceneId(scene.id)}
            />
          ))}
        </div>

        <div className="mt-4">
          {boardTab === "image" ? (
            <CompactImagePreview scene={selectedScene} />
          ) : (
            <CompactVideoPreview scene={selectedScene} />
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-[1.5rem] border border-white/8 bg-black/20 p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-400">项目摘要</p>
          <p className="mt-3 text-sm leading-7 text-slate-200">{result.logline}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <QuickMetaPill label="单集" value={result.episodeTitle} />
            <QuickMetaPill label="镜头" value={result.scenes.length} />
          </div>
        </div>

        <div className="rounded-[1.5rem] border border-white/8 bg-black/20 p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-400">当前能力</p>
          <div className="mt-3 grid gap-2 text-sm">
            <div className="flex items-center justify-between rounded-2xl bg-white/[0.04] px-3 py-3">
              <span className="text-slate-400">故事生成</span>
              <span className="text-white">{result.providerState.story}</span>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-white/[0.04] px-3 py-3">
              <span className="text-slate-400">图片生成</span>
              <span className="text-white">{result.providerState.image}</span>
            </div>
            {videoBoardEnabled ? (
              <div className="flex items-center justify-between rounded-2xl bg-white/[0.04] px-3 py-3">
                <span className="text-slate-400">视频生成</span>
                <span className="text-white">{result.providerState.video}</span>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

async function requestJson<T>(
  url: string,
  options?: RequestInit & {
    accessToken?: string | null;
  },
): Promise<T> {
  const headers = new Headers(options?.headers);
  if (options?.accessToken) {
    headers.set("Authorization", `Bearer ${options.accessToken}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
    cache: "no-store",
  });
  const payload = (await response.json()) as T | { error?: string };

  if (!response.ok) {
    throw new Error(
      typeof payload === "object" && payload && "error" in payload && payload.error
        ? payload.error
        : "请求失败，请稍后重试。",
    );
  }

  return payload as T;
}

async function getJson<T>(url: string, accessToken?: string | null): Promise<T> {
  return requestJson<T>(url, { accessToken });
}

async function getSessionAccessToken(client: SupabaseClient | null) {
  if (!client) {
    return null;
  }

  const { data } = await client.auth.getSession();
  return data.session?.access_token ?? null;
}

interface HealthPayload {
  providerState: ProviderState;
}

export function ComicStudio({ authConfig }: ComicStudioProps) {
  const authEnabled = Boolean(authConfig.supabaseUrl && authConfig.supabaseAnonKey);
  const [supabaseClient] = useState<SupabaseClient | null>(() =>
    authEnabled
      ? getSupabaseBrowserClient(authConfig.supabaseUrl, authConfig.supabaseAnonKey)
      : null,
  );
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [authState, setAuthState] = useState<AuthPanelState>({
    email: "",
    password: "",
    mode: "sign-in",
    isSubmitting: false,
    message: null,
  });
  const [form, setForm] = useState(defaultInput);
  const [projects, setProjects] = useState<AutomationProjectSummary[]>([]);
  const [activeProject, setActiveProject] = useState<AutomationProjectRecord | null>(null);
  const [providerStatus, setProviderStatus] = useState<ProviderState | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeResult = activeProject?.result ?? null;
  const activeStatus = activeProject?.automation.status ?? "queued";
  const imageBoardMode = providerStatus?.image.includes("live") ? "live" : "mock";
  const videoBoardMode = providerStatus?.video.includes("live") ? "live" : "mock";

  useEffect(() => {
    if (!supabaseClient) {
      return;
    }

    void (async () => {
      const { data } = await supabaseClient.auth.getSession();
      setAuthUser(data.session?.user ?? null);
      setAccessToken(data.session?.access_token ?? null);
    })();

    const {
      data: { subscription },
    } = supabaseClient.auth.onAuthStateChange((_event, session: Session | null) => {
      setAuthUser(session?.user ?? null);
      setAccessToken(session?.access_token ?? null);
    });

    return () => subscription.unsubscribe();
  }, [supabaseClient]);

  const refreshProjects = useCallback(async (focusProjectId?: string, tokenOverride?: string | null) => {
    const currentToken = tokenOverride ?? accessToken;
    try {
      const health = await getJson<HealthPayload>("/api/health", currentToken);
      setProviderStatus(health.providerState);
    } catch {
      setProviderStatus(null);
    }

    const payload = await getJson<{ projects: AutomationProjectSummary[] }>(
      "/api/projects",
      currentToken,
    );
    setProjects(payload.projects);

    const targetProjectId = focusProjectId ?? activeProject?.projectId;
    if (targetProjectId) {
      const detail = await getJson<AutomationProjectRecord>(
        `/api/projects/${targetProjectId}`,
        currentToken,
      );
      setActiveProject(detail);
    } else if (payload.projects[0]) {
      const detail = await getJson<AutomationProjectRecord>(
        `/api/projects/${payload.projects[0].projectId}`,
        currentToken,
      );
      setActiveProject(detail);
    } else {
      setActiveProject(null);
    }
  }, [accessToken, activeProject?.projectId]);

  useEffect(() => {
    void (async () => {
      try {
        await refreshProjects();
      } catch {
        setError("初始化项目历史失败，请刷新重试。");
      } finally {
        setIsLoadingProjects(false);
      }
    })();
  }, [refreshProjects]);

  useEffect(() => {
    if (!activeProject || activeStatus !== "running") {
      return;
    }

    const timer = window.setTimeout(() => {
      void refreshProjects(activeProject.projectId);
    }, 900);

    return () => window.clearTimeout(timer);
  }, [activeProject, activeStatus, refreshProjects]);

  const handleAuthSubmit = async () => {
    if (!supabaseClient) {
      return;
    }

    setAuthState((current) => ({ ...current, isSubmitting: true, message: null }));
    try {
      if (authState.mode === "sign-in") {
        const { error } = await supabaseClient.auth.signInWithPassword({
          email: authState.email.trim(),
          password: authState.password,
        });
        if (error) {
          throw error;
        }
      } else {
        const { error } = await supabaseClient.auth.signUp({
          email: authState.email.trim(),
          password: authState.password,
        });
        if (error) {
          throw error;
        }
      }

      const token = await getSessionAccessToken(supabaseClient);
      setAccessToken(token);
      setAuthState((current) => ({
        ...current,
        isSubmitting: false,
        message:
          current.mode === "sign-in"
            ? "登录成功，项目已切换到你的账号视图。"
            : "注册请求已提交，请根据 Supabase 配置完成邮箱确认或直接登录。",
      }));
      await refreshProjects(undefined, token);
    } catch (authError) {
      setAuthState((current) => ({
        ...current,
        isSubmitting: false,
        message: authError instanceof Error ? authError.message : "认证失败，请稍后重试。",
      }));
    }
  };

  const handleSignOut = async () => {
    if (!supabaseClient) {
      return;
    }

    await supabaseClient.auth.signOut();
    setAccessToken(null);
    setAuthUser(null);
    setProjects([]);
    setActiveProject(null);
    setAuthState((current) => ({
      ...current,
      message: "已退出登录，当前会回到匿名会话。",
    }));
    await refreshProjects(undefined, null);
  };

  const handleAuthFieldChange = (field: "email" | "password", value: string) => {
    setAuthState((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const toggleAuthMode = () => {
    setAuthState((current) => ({
      ...current,
      mode: current.mode === "sign-in" ? "sign-up" : "sign-in",
      message: null,
    }));
  };

  const handleGenerate = async () => {
    setError(null);
    setIsGenerating(true);

    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(form),
      });

      const payload = (await response.json()) as
        | AutomationProjectRecord
        | { error?: string };

      if (!response.ok || "error" in payload) {
        throw new Error(
          "error" in payload && payload.error
            ? payload.error
            : "自动化项目启动失败，请稍后重试。",
        );
      }

      const projectRecord = payload as AutomationProjectRecord;
      setActiveProject(projectRecord);
      await refreshProjects(projectRecord.projectId);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "启动自动化失败，请检查服务状态。",
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-[1500px] px-4 py-5 sm:px-6">
      <div className="grid gap-4 xl:grid-cols-[110px_minmax(0,1fr)_440px]">
        <aside className="panel sticky top-5 flex h-[calc(100vh-2.5rem)] flex-col rounded-[2rem] p-3">
          <div className="rounded-[1.4rem] border border-violet-300/18 bg-violet-300/10 px-3 py-4 text-center">
            <p className="text-xs uppercase tracking-[0.32em] text-violet-200/70">AI</p>
            <p className="mt-2 text-lg font-semibold text-white">漫剧</p>
          </div>

          <div className="mt-4 grid gap-2">
            <RailButton active label="创作台" />
            <RailButton label="图片" />
            {videoBoardEnabled ? <RailButton label="视频" /> : null}
            <RailButton label="项目" />
          </div>

          <div className="mt-6">
            <p className="px-2 text-xs uppercase tracking-[0.22em] text-slate-500">最近项目</p>
            <div className="mt-3 grid gap-2">
              {projects.length ? (
                projects.slice(0, 5).map((project) => (
                  <button
                    key={project.projectId}
                    className={`rounded-2xl border px-3 py-3 text-left text-xs transition ${
                      activeProject?.projectId === project.projectId
                        ? "border-violet-300/30 bg-violet-300/10 text-white"
                        : "border-white/8 bg-white/[0.03] text-slate-400 hover:border-violet-300/20"
                    }`}
                    onClick={() => {
                      void refreshProjects(project.projectId);
                    }}
                    type="button"
                  >
                    <p className="line-clamp-2 leading-5">{project.projectTitle}</p>
                  </button>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-white/10 px-3 py-4 text-xs text-slate-500">
                  暂无项目
                </div>
              )}
            </div>
          </div>

          <div className="mt-auto rounded-[1.4rem] border border-white/8 bg-white/[0.03] p-3">
            <p className="text-xs text-slate-500">状态</p>
            <div className="mt-3 grid gap-2">
              <BoardModeChip label="Seedream" mode={imageBoardMode} />
              {videoBoardEnabled ? (
                <BoardModeChip label="Seedance" mode={videoBoardMode} />
              ) : null}
            </div>
          </div>
        </aside>

        <section className="grid gap-4">
          <div className="panel rounded-[2rem] px-5 py-4 sm:px-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-sm uppercase tracking-[0.32em] text-violet-200/70">AI Comic Studio</p>
                <h1 className="mt-2 text-3xl font-semibold text-white sm:text-4xl">
                  输入一句设定，直接开始生成
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <QuickMetaPill label="模式" value="创作工作台" />
                <QuickMetaPill label="项目数" value={projects.length} />
                <button
                  className="rounded-full border border-white/10 bg-black/20 px-4 py-2 text-sm text-slate-200 transition hover:border-violet-300/30"
                  onClick={() => {
                    void refreshProjects();
                  }}
                  type="button"
                >
                  刷新
                </button>
              </div>
            </div>
          </div>

          <div className="panel glow-frame relative overflow-hidden rounded-[2rem] p-6 sm:p-8">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(181,140,255,0.18),transparent_26%),radial-gradient(circle_at_bottom_left,rgba(116,242,206,0.08),transparent_24%)]" />
            <div className="relative">
              <div className="flex flex-wrap items-center gap-2">
                <BoardTabButton active label="文生图片" onClick={() => undefined} />
                {videoBoardEnabled ? (
                  <BoardTabButton active={false} label="文生视频" onClick={() => undefined} />
                ) : null}
              </div>

              <div className="mt-6">
                <Field
                  label="项目标题"
                  value={form.title}
                  onChange={(value) => setForm((current) => ({ ...current, title: value }))}
                />
              </div>

              <label className="mt-4 block">
                <span className="mb-2 block text-sm text-slate-300">主提示词</span>
                <textarea
                  className="min-h-56 w-full rounded-[1.8rem] border border-white/10 bg-black/20 px-6 py-6 text-base leading-8 outline-none transition focus:border-violet-300/45"
                  value={form.storySeed}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, storySeed: event.target.value }))
                  }
                />
              </label>

              <div className="mt-4 flex flex-wrap gap-2">
                <QuickMetaPill label="题材" value={form.genre} />
                <QuickMetaPill label="调性" value={form.tone} />
                <QuickMetaPill label="风格" value={form.visualStyle} />
                <QuickMetaPill label="平台" value={form.targetPlatform} />
              </div>

              <details className="mt-4 rounded-[1.5rem] border border-white/8 bg-black/20 p-4">
                <summary className="cursor-pointer list-none text-sm text-slate-200">
                  高级设置
                </summary>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <Field
                    label="题材"
                    value={form.genre}
                    onChange={(value) => setForm((current) => ({ ...current, genre: value }))}
                  />
                  <Field
                    label="调性"
                    value={form.tone}
                    onChange={(value) => setForm((current) => ({ ...current, tone: value }))}
                  />
                  <Field
                    label="画面风格"
                    value={form.visualStyle}
                    onChange={(value) =>
                      setForm((current) => ({ ...current, visualStyle: value }))
                    }
                  />
                  <Field
                    label="目标平台"
                    value={form.targetPlatform}
                    onChange={(value) =>
                      setForm((current) => ({ ...current, targetPlatform: value }))
                    }
                  />
                  <Field
                    label="受众"
                    value={form.audience}
                    onChange={(value) => setForm((current) => ({ ...current, audience: value }))}
                  />
                  <Field
                    label="单集时长（秒）"
                    value={form.episodeLength}
                    type="number"
                    onChange={(value) =>
                      setForm((current) => ({ ...current, episodeLength: Number(value) }))
                    }
                  />
                </div>
              </details>

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <button
                  className="rounded-full bg-[linear-gradient(135deg,#f0e1ff_0%,#b58cff_45%,#7b5cff_100%)] px-7 py-3 text-sm font-semibold text-slate-950 transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-70"
                  disabled={isGenerating}
                  onClick={() => {
                    void handleGenerate();
                  }}
                  type="button"
                >
                  {isGenerating ? "创建中..." : "立即生成"}
                </button>

                <span className="text-sm text-slate-400">
                  生成后会自动拆分镜头、出图并写回项目库
                </span>
              </div>

              {activeProject ? (
                <div className="mt-6 rounded-[1.5rem] border border-white/8 bg-black/20 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-white">{activeProject.projectTitle}</p>
                      <p className="mt-1 text-sm text-slate-400">{activeProject.automation.currentStage}</p>
                    </div>
                    <ProjectStatusChip status={activeProject.automation.status} />
                  </div>
                  <div className="mt-4 h-2 rounded-full bg-white/6">
                    <div
                      className="h-2 rounded-full bg-[linear-gradient(90deg,#8d6bff,#74f2ce)]"
                      style={{ width: `${activeProject.automation.progressPercent}%` }}
                    />
                  </div>
                </div>
              ) : null}

              {error ? (
                <div className="mt-4 rounded-2xl border border-rose-300/20 bg-rose-300/10 px-4 py-3 text-sm text-rose-100">
                  {error}
                </div>
              ) : null}
            </div>
          </div>

          <LogsPanel logs={activeProject?.automation.logs ?? []} />
        </section>

        <aside className="panel glow-frame sticky top-5 h-[calc(100vh-2.5rem)] overflow-y-auto rounded-[2rem] p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm uppercase tracking-[0.3em] text-violet-200/70">预览区</p>
              <h2 className="mt-2 text-2xl font-semibold text-white">当前创作结果</h2>
            </div>
            {isLoadingProjects ? <span className="text-sm text-slate-400">加载中...</span> : null}
          </div>

          <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
            {projects.length ? (
              projects.slice(0, 8).map((project) => (
                <button
                  key={project.projectId}
                  className={`min-w-44 rounded-[1.2rem] border px-3 py-3 text-left transition ${
                    activeProject?.projectId === project.projectId
                      ? "border-violet-300/30 bg-violet-300/10"
                      : "border-white/8 bg-black/20 hover:border-violet-300/20"
                  }`}
                  onClick={() => {
                    void refreshProjects(project.projectId);
                  }}
                  type="button"
                >
                  <p className="line-clamp-1 text-sm font-semibold text-white">{project.projectTitle}</p>
                  <p className="mt-2 text-xs text-slate-400">{project.progressPercent}%</p>
                </button>
              ))
            ) : null}
          </div>

          <div className="mt-5">
            <AuthCard
              enabled={authEnabled}
              user={authUser}
              state={authState}
              onChange={handleAuthFieldChange}
              onSubmit={() => {
                void handleAuthSubmit();
              }}
              onToggleMode={toggleAuthMode}
              onSignOut={() => {
                void handleSignOut();
              }}
            />
          </div>

          <div className="mt-5">
            {activeProject ? (
              <div className="rounded-[1.5rem] border border-white/8 bg-black/20 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm text-slate-400">当前项目</p>
                    <p className="mt-1 text-lg font-semibold text-white">{activeProject.projectTitle}</p>
                  </div>
                  <ProjectStatusChip status={activeProject.automation.status} />
                </div>
                <p className="mt-3 text-sm text-slate-400">{activeProject.automation.currentStage}</p>
              </div>
            ) : null}
          </div>

          <div className="mt-5">
            {activeResult ? (
              <ResultPanel result={activeResult as ComicProjectResult} />
            ) : (
              <div className="rounded-[1.5rem] border border-dashed border-violet-300/20 bg-black/15 px-6 py-12 text-center">
                <p className="text-lg text-slate-200">还没有预览结果</p>
                <p className="mt-2 text-sm leading-7 text-slate-400">
                  左侧输入设定后，右边会像创作工具一样实时承接生成结果。
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
