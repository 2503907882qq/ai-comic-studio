import type { NextResponse } from "next/server";

import { getProviderState } from "@/lib/config";
import { getSupabaseServerClient } from "@/lib/server/supabase-server";
import {
  attachViewerCookie,
  getOrCreateViewerSession,
} from "@/lib/server/viewer-session";

export interface AuthContext {
  ownerId: string;
  authMode: string;
  sessionId: string;
  email?: string;
  isAuthenticated: boolean;
  isNewViewer: boolean;
}

function getBearerToken(request?: Request) {
  const authorization = request?.headers.get("authorization") ?? "";
  if (!authorization.toLowerCase().startsWith("bearer ")) {
    return null;
  }

  return authorization.slice(7).trim() || null;
}

function shouldUseSecureViewerCookie(request?: Request) {
  if (process.env.NODE_ENV !== "production") {
    return false;
  }

  const forwardedProto = request?.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    return forwardedProto.toLowerCase() === "https";
  }

  if (!request) {
    return true;
  }

  const { hostname, protocol } = new URL(request.url);
  const isLocalHost =
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1";

  return !isLocalHost && protocol === "https:";
}

export async function authorizeGenerationRequest(
  request?: Request,
): Promise<AuthContext> {
  const providerState = getProviderState();
  const bearerToken = getBearerToken(request);
  const supabase = getSupabaseServerClient();

  if (bearerToken && supabase) {
    const { data, error } = await supabase.auth.getUser(bearerToken);
    if (!error && data.user) {
      return {
        ownerId: data.user.id,
        authMode: "supabase-user",
        sessionId: data.user.id,
        email: data.user.email,
        isAuthenticated: true,
        isNewViewer: false,
      };
    }
  }

  const viewer = await getOrCreateViewerSession();

  return {
    ownerId: viewer.viewerId,
    authMode:
      providerState.auth === "Supabase Auth ready" ? "anonymous-fallback" : "guest-session",
    sessionId: viewer.viewerId,
    isAuthenticated: false,
    isNewViewer: viewer.isNew,
  };
}

export function attachAuthContext(
  response: NextResponse,
  context: AuthContext,
  request?: Request,
): NextResponse {
  if (context.isAuthenticated) {
    return response;
  }

  return attachViewerCookie(response, {
    viewerId: context.ownerId,
    isNew: context.isNewViewer,
  }, {
    secure: shouldUseSecureViewerCookie(request),
  });
}
