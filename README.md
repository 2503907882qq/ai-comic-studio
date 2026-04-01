# AI 漫剧生成系统

一个基于 Next.js App Router 的 AI 漫剧自动化生产系统，参考你给出的分层架构和 long-running harness 思路搭建：

- 前端工作台：故事输入、项目历史、阶段监控、结果预览
- 后端 API：`/api/pipeline`、`/api/projects`、`/api/health`
- 业务服务层：剧情拆分、角色卡生成、分镜与提示词编排
- 自动化编排：异步项目创建、阶段推进、轮询与日志
- Provider 抽象：可继续接入 OpenAI、智谱、火山引擎、Supabase

当前版本已经可以作为 `图片生成 beta` 使用：

- 默认开启图片创作主路径
- 视频入口默认关闭，避免用户误触未开通能力
- API 会为每个访问者写入匿名会话 cookie，用于隔离项目列表
- 创建项目接口带有基础限流，避免单机环境被连续刷爆
- 如果配置了 Supabase Auth，前端会显示邮箱密码登录入口，请求会按登录用户隔离项目

当 `GLM_API_KEY`、`VOLCENGINE_IMAGE_API_KEY` 或 `SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY` 配置完成后，系统会自动切换到真实故事模型、真实生图任务和真实数据库持久化。

## 启动

```bash
npm run dev
```

打开 [http://127.0.0.1:3000](http://127.0.0.1:3000)。

## 主要功能

- 输入项目标题和主提示词，可选展开高级设置
- 调用 `/api/projects` 创建自动化项目
- 自动轮询项目阶段，展示进度、角色卡、镜头卡和图片提示词
- 图片阶段支持真实任务提交，并回写图片地址用于前端预览
- 在前端展示当前用户自己的项目历史和结果面板
- 通过 `/api/health` 查看当前 provider 配置和自动化计数
- 保留 `/api/pipeline` 作为同步编排接口，便于调试和 smoke check

## 目录结构

```text
app-spec.md
feature-list.json
task.json
agent-progress.md
progress.txt
init.ps1
init.sh
.data/
  projects.json
playwright.config.ts
scripts/
  log-progress.mjs
  select-task.mjs
  smoke-check.ps1
  sync-task-state.mjs
  update-task-status.mjs
tests/
  app-flow.spec.ts
src/
  app/
    api/
      health/route.ts
      pipeline/route.ts
      projects/
    globals.css
    layout.tsx
    page.tsx
  components/
    comic-studio.tsx
  lib/
    config.ts
    server/
      project-store.ts
    services/comic-pipeline.ts
    services/automation-orchestrator.ts
  types/
    comic.ts
```

## 环境变量

复制 `.env.example` 为 `.env.local` 后按需填写：

```bash
AI_STORY_PROVIDER=mock
AI_IMAGE_PROVIDER=mock
AI_VIDEO_PROVIDER=mock
NEXT_PUBLIC_ENABLE_VIDEO_BOARD=0
OPENAI_API_KEY=
GLM_API_KEY=
GLM_MODEL=glm-5
GLM_API_BASE_URL=https://open.bigmodel.cn/api/paas/v4/chat/completions
VOLCENGINE_API_KEY=
VOLCENGINE_IMAGE_API_KEY=
VOLCENGINE_IMAGE_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
VOLCENGINE_IMAGE_ENDPOINT_ID=
VOLCENGINE_IMAGE_SIZE=1536x2560
CREATE_PROJECT_LIMIT=8
CREATE_PROJECT_WINDOW_MS=600000
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_PROJECTS_TABLE=automation_projects
SUPABASE_STORAGE_BUCKET=comic-assets
```

如果要接入 Supabase，可先执行 [schema.sql](D:/2026/AI漫剧生成系统/supabase/schema.sql) 创建 `automation_projects` 表。
表结构已经包含 `owner_id`，用于按登录用户或匿名会话隔离项目。
更完整的步骤在 [setup.md](D:/2026/AI漫剧生成系统/supabase/setup.md)。
如果要接真实图片，请至少配置 `VOLCENGINE_IMAGE_API_KEY` 和 `VOLCENGINE_IMAGE_ENDPOINT_ID`，系统会在“图片生成与结果落地”阶段提交 Seedream 生图任务，并把返回的图片地址直接展示在页面里。
如果准备先做图片正式版，建议保持 `NEXT_PUBLIC_ENABLE_VIDEO_BOARD=0`，让用户界面只聚焦图片能力。
如果要打开真实登录，请至少配置：

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- Supabase Auth 里的 Email/Password Provider

## Harness 工作流

参考 long-running agent harness 的做法，项目根目录新增了几个约束文件：

- `app-spec.md`：产品目标、架构边界和迭代规则
- `feature-list.json`：功能清单与通过状态
- `task.json`：任务选择视图，对应“步骤2：选择任务”
- `progress.txt`：追加式进度日志，对应“步骤5：记录进度”
- `agent-progress.md`：最近完成项、风险和下一步
- `init.ps1`：Windows 环境下的检查和 smoke test 入口
- `init.sh`：类 Unix 环境下的同等入口
- `playwright.config.ts` + `tests/`：浏览器测试入口
- `.data/projects.json`：本地项目库，保存自动化项目和结果

建议每轮开发先执行：

```bash
powershell -ExecutionPolicy Bypass -File .\init.ps1 -Check
powershell -ExecutionPolicy Bypass -File .\init.ps1 -Browser
powershell -ExecutionPolicy Bypass -File .\init.ps1 -Smoke
powershell -ExecutionPolicy Bypass -File .\init.ps1 -Verify
```

常用命令：

```bash
npm run task:next
npm run verify
npm run progress:log -- "完成了某个任务"
```

## 下一步建议

1. 把当前匿名会话隔离升级为真正的登录体系。
2. 把当前单机限流升级为 Redis / 网关级限流。
3. 接入 Supabase Storage，把图片做统一资产归档。
4. 增加 RLS / 权限策略和后台管理视角。
5. 需要时再重新接回真实视频生成链路。
