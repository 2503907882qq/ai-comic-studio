import { NextResponse } from "next/server";

import { getArchitectureState, getProviderState } from "@/lib/config";
import {
  attachAuthContext,
  authorizeGenerationRequest,
} from "@/lib/platform/auth-service";
import { listAutomationProjects } from "@/lib/services/automation-orchestrator";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authContext = await authorizeGenerationRequest(request);
  const projects = await listAutomationProjects(authContext.ownerId);

  const response = NextResponse.json({
    status: "ok",
    providerState: getProviderState(),
    architectureState: getArchitectureState(),
    automation: {
      projectCount: projects.length,
      runningCount: projects.filter((project) => project.status === "running").length,
      completedCount: projects.filter((project) => project.status === "completed").length,
    },
    timestamp: new Date().toISOString(),
  });

  return attachAuthContext(response, authContext, request);
}
