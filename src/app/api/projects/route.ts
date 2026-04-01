import { NextResponse } from "next/server";

import {
  createAutomationProject,
  listAutomationProjects,
} from "@/lib/services/automation-orchestrator";
import {
  attachAuthContext,
  authorizeGenerationRequest,
} from "@/lib/platform/auth-service";
import { checkRateLimit } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authContext = await authorizeGenerationRequest(request);
  const projects = await listAutomationProjects(authContext.ownerId);
  const response = NextResponse.json({ projects });
  return attachAuthContext(response, authContext, request);
}

export async function POST(request: Request) {
  const authContext = await authorizeGenerationRequest(request);
  const forwardedFor = request.headers.get("x-forwarded-for") ?? "local";
  const rateLimit = checkRateLimit(`${authContext.ownerId}:${forwardedFor}`);

  if (!rateLimit.allowed) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((rateLimit.resetAt - Date.now()) / 1000),
    );
    const response = NextResponse.json(
      {
        error: "请求过于频繁，请稍后再试。",
      },
      {
        status: 429,
        headers: {
          "Retry-After": retryAfterSeconds.toString(),
        },
      },
    );
    return attachAuthContext(response, authContext, request);
  }

  const payload = await request.json().catch(() => null);
  const record = await createAutomationProject(payload, authContext.ownerId);

  if (!record) {
    const response = NextResponse.json(
      {
        error: "项目创建失败，请检查故事设定和基础参数是否完整。",
      },
      { status: 400 },
    );
    return attachAuthContext(response, authContext, request);
  }

  const response = NextResponse.json(record, { status: 201 });
  return attachAuthContext(response, authContext, request);
}
