# AI 漫剧生成系统规格说明

## 1. 产品目标

本项目用于将一句故事设定逐步编排为可执行的 AI 漫剧项目，输出内容包括：

- 项目标题与单集标题
- 剧情摘要与角色卡
- 分镜卡列表
- 每个镜头的图片提示词与视频提示词
- 当前使用的故事、出图、视频、存储、鉴权 provider 状态

## 2. 当前阶段

当前版本为 MVP，优先把完整链路跑通，而不是一次接入所有真实模型。

已覆盖的最小链路：

1. 前端输入故事设定
2. API 接收参数并校验
3. 业务层生成 mock 漫剧项目
4. 前端展示项目概要、角色卡和镜头卡
5. 健康检查接口暴露 provider 状态

已覆盖的自动化链路：

1. 创建异步自动化项目
2. 本地项目库持久化项目和结果
3. 自动推进故事、图片、视频、持久化 4 个阶段
4. 前端轮询项目历史、当前阶段和运行日志
5. 浏览器自动化验证完整流程

## 3. 目标架构

### 前端层

- Next.js App Router
- 生成工作台
- 结果预览区域
- 后续可扩展项目列表与任务历史

### API 层

- `POST /api/pipeline`：接收故事生成请求
- `GET /api/health`：检查服务和 provider 配置状态
- `GET /api/projects`：返回项目历史
- `POST /api/projects`：创建自动化项目
- `GET /api/projects/:id`：返回项目详情
- `GET /api/projects/:id/jobs`：返回自动化阶段与日志
- 后续可扩展 `POST /api/image-jobs`
- 后续可扩展 `POST /api/video-jobs`

### 业务服务层

- 输入校验
- 剧情拆分
- 角色卡生成
- 分镜生成
- 图片提示词与视频提示词生成
- Provider 抽象与任务编排

### 数据与基础设施

- 本地 mock 运行
- 本地 `.data/projects.json` 项目库
- 后续可接 Supabase/PostgreSQL
- 后续可接对象存储
- 后续可接鉴权体系

### 当前真实接入能力

- 若配置 `GLM_API_KEY`，故事分镜阶段优先调用智谱 GLM 官方 chat completions 接口
- 若配置 `VOLCENGINE_IMAGE_API_KEY` 与 `VOLCENGINE_IMAGE_ENDPOINT_ID`，图片阶段会调用真实 Seedream 生图接口
- 若配置 `SUPABASE_URL` 与 `SUPABASE_SERVICE_ROLE_KEY`，项目库优先写入 Supabase
- 若外部服务不可用，则自动回退本地 mock，不中断整体流程

## 4. 非目标

当前阶段暂不包含：

- 多用户登录与权限系统
- 项目编辑器
- 计费、额度和配额管理
- 分布式任务队列

## 5. 长周期 Agent Harness 约束

参考 Anthropic 关于 long-running agent harness 的方法，本项目后续迭代遵守以下规则：

1. 每轮只推进一个可验证功能，不同时展开多项半成品改动。
2. `feature-list.json` 作为功能状态的唯一事实源，只更新 `passes` 状态和必要说明。
3. `task.json` 作为任务选择视图，负责显示当前应优先处理的任务。
4. `progress.txt` 作为追加式进度日志，记录完成项与阻塞原因。
5. `agent-progress.md` 记录最近完成项、阻塞点和下一步。
6. 每次继续开发前，先执行：
   - 查看 `app-spec.md`
   - 查看 `task.json`
   - 查看 `feature-list.json`
   - 查看 `progress.txt`
   - 查看 `agent-progress.md`
   - 运行 `init.ps1 -Check` 或 `npm run check`
7. 新功能只有在完成 `lint + build + browser test` 验证后，才能将 `passes` 改为 `true`。

## 6. 下一个阶段

下一阶段优先级：

1. 接真实故事模型 provider
2. 把本地项目库切换为 Supabase/PostgreSQL + Storage
3. 给真实图片任务增加重试、排队和对象存储归档
4. 需要时再扩回真实视频任务接口
