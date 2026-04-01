import { expect, test } from "@playwright/test";

test("renders automation system and completes a comic project", async ({ page }) => {
  const projectTitle = `夜雨直播间-${Date.now()}`;

  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "面向内容团队的 AI 漫剧自动化生产平台" }),
  ).toBeVisible();
  await expect(page.getByText("前端（Next.js）")).toBeVisible();
  await expect(page.getByText("后端（Next.js API）")).toBeVisible();
  await expect(page.getByText("Supabase / 基础设施")).toBeVisible();
  await expect(page.getByText("外部 AI 服务")).toBeVisible();

  const titleInput = page.getByRole("textbox", { name: "项目标题" });
  await titleInput.fill(projectTitle);
  await expect(titleInput).toHaveValue(projectTitle);

  const generateButton = page.getByRole("button", { name: "一键启动自动化生产" });
  await expect(generateButton).toBeEnabled();

  await generateButton.click();

  await expect(page.getByText("自动化阶段")).toBeVisible();
  await expect(
    page.locator("p").filter({ hasText: /^故事拆分与分镜生成$/ }).first(),
  ).toBeVisible();
  await expect(page.getByText("项目概要")).toBeVisible({ timeout: 10000 });
  await expect(page.getByRole("heading", { name: projectTitle }).last()).toBeVisible();
  await expect(page.getByText("运行拓扑", { exact: true })).toBeVisible();
  await expect(page.getByText("关键角色")).toBeVisible();
  await expect(page.getByRole("heading", { name: "流量异动" }).first()).toBeVisible();
  await expect(
    page.locator("p").filter({ hasText: /^图片生成与结果落地$/ }).first(),
  ).toBeVisible();
  await expect(page.getByText("图片结果").first()).toBeVisible({ timeout: 10000 });
  await expect(page.getByAltText(/生成图片/).first()).toBeVisible();
});
