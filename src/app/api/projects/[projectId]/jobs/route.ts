import { NextResponse } from "next/server";

import { getAutomationProject } from "@/lib/services/automation-orchestrator";
import {
  attachAuthContext,
  authorizeGenerationRequest,
} from "@/lib/platform/auth-service";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: RouteContext) {
  const authContext = await authorizeGenerationRequest(request);
  const { projectId } = await context.params;
  const project = await getAutomationProject(projectId, authContext.ownerId);

  if (!project) {
    const response = NextResponse.json({ error: "项目不存在。" }, { status: 404 });
    return attachAuthContext(response, authContext, request);
  }

  const response = NextResponse.json({
    projectId: project.projectId,
    status: project.automation.status,
    currentStage: project.automation.currentStage,
    progressPercent: project.automation.progressPercent,
    steps: project.automation.steps,
    logs: project.automation.logs,
  });

  return attachAuthContext(response, authContext, request);
}
