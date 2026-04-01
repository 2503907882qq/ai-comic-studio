# 图片正式版上线指南

这套项目最适合直接部署到 Vercel。

官方文档：
- Vercel 部署方式支持 `Git` 和 `Vercel CLI`：[Deploying to Vercel](https://vercel.com/docs/deployments)
- Vercel 环境变量设置：[Environment Variables](https://vercel.com/docs/projects/environment-variables)
- Supabase Next.js 服务端认证参考：[Supabase Next.js Auth](https://supabase.com/docs/guides/auth/server-side/creating-a-client?queryGroups=framework&framework=nextjs)

## 1. 先把 Supabase 初始化完

在 Supabase Dashboard 里完成这两步：

1. 打开 `SQL Editor`
2. 执行 [supabase/schema.sql](D:/2026/AI漫剧生成系统/supabase/schema.sql)

再到：
- `Authentication -> Providers -> Email`

把邮箱登录打开。

如果这一步没做，线上会出现这些现象：
- `/api/health` 不是 `Supabase Storage ready`
- 项目仍回退到本地 mock 存储
- `automation_projects` REST 路径会报错

## 2. 在 Vercel 新建项目

有两种方式：

### 方式 A：Dashboard 导入 Git 仓库

适合已经把代码推到 GitHub / GitLab / Bitbucket。

### 方式 B：CLI 直接从本地部署

在项目根目录运行：

```bash
npm i -g vercel
vercel --prod
```

第一次执行时，Vercel 会要求登录并把当前目录绑定到一个 Vercel Project。

## 3. Vercel 需要配置的环境变量

至少配置这些：

```env
GLM_API_KEY=
GLM_MODEL=glm-5
GLM_API_BASE_URL=https://open.bigmodel.cn/api/paas/v4/chat/completions

VOLCENGINE_IMAGE_API_KEY=
VOLCENGINE_IMAGE_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
VOLCENGINE_IMAGE_ENDPOINT_ID=
VOLCENGINE_IMAGE_SIZE=1536x2560

SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_PROJECTS_TABLE=automation_projects
SUPABASE_STORAGE_BUCKET=comic-assets

NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=

NEXT_PUBLIC_ENABLE_VIDEO_BOARD=0
FORCE_MOCK_VIDEO_PROVIDER=1
CREATE_PROJECT_LIMIT=8
CREATE_PROJECT_WINDOW_MS=600000
```

说明：
- `SUPABASE_URL` 和 `SUPABASE_SERVICE_ROLE_KEY` 给服务端 API 用
- `SUPABASE_ANON_KEY` 给当前项目后端和页面初始化兜底
- `NEXT_PUBLIC_SUPABASE_URL` 和 `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` 给浏览器登录态更标准地使用
- 图片正式版建议保持 `NEXT_PUBLIC_ENABLE_VIDEO_BOARD=0`

最稳妥的填法是：
- `SUPABASE_URL` 和 `NEXT_PUBLIC_SUPABASE_URL` 填同一个值
- `SUPABASE_ANON_KEY` 和 `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` 填同一个值

## 4. 部署后验证

部署成功后先打开：

```text
https://你的域名/api/health
```

理想结果里应该至少有：

```json
{
  "providerState": {
    "story": "GLM live",
    "image": "Seedream live",
    "storage": "Supabase Storage ready",
    "auth": "Supabase Auth ready"
  }
}
```

然后再验证首页：
- 能打开创作台
- 能注册/登录
- 新建项目后能看到自己的项目列表
- 图片任务能进入真实生成链路

## 5. 公网域名

先用 Vercel 自动分配的域名即可，例如：

```text
https://your-project-name.vercel.app
```

后续如果要正式给用户使用，再到 Vercel 的 `Domains` 里绑定你自己的域名。

## 6. 当前已知上线前检查项

- 视频功能仍保持关闭
- 先确保图片链路稳定后再开放更多入口
- 你之前发过明文 key，正式上线前建议在 Supabase / 智谱 / 火山控制台全部轮换一次
