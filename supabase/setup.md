# Supabase 图片正式版接入说明

## 1. 开通能力

- 在 Supabase 项目里开启 `Email / Password` 登录
- 创建或确认存在 `automation_projects` 表
- 创建或确认存在 `comic-assets` bucket

## 2. 执行数据库脚本

在 Supabase SQL Editor 执行：

- [schema.sql](/D:/2026/AI漫剧生成系统/supabase/schema.sql)

这份脚本会完成：

- `automation_projects` 表结构
- `owner_id` 索引
- 项目表 RLS
- `comic-assets` bucket 初始化
- 资产目录按用户隔离的 storage policy

## 3. 配置环境变量

在 `.env.local` 里至少填写：

```env
SUPABASE_URL=你的项目URL
SUPABASE_ANON_KEY=你的匿名公钥
SUPABASE_SERVICE_ROLE_KEY=你的服务端密钥
SUPABASE_PROJECTS_TABLE=automation_projects
SUPABASE_STORAGE_BUCKET=comic-assets
NEXT_PUBLIC_ENABLE_VIDEO_BOARD=0
```

## 4. 启动验证

```powershell
npm run build
npm run start -- --hostname 127.0.0.1 --port 3000
```

然后验证：

- 首页右侧出现登录卡片
- 注册或登录成功后，项目列表切到当前账号视图
- 新建图片项目后，只能在当前账号下看到

## 5. 现阶段定位

这套接入是“图片正式版”的基础设施：

- 图片生成：正式开放
- 视频生成：继续关闭
- 用户体系：Supabase Auth
- 项目库：Supabase + owner 隔离
- 资产目录：按用户目录组织
