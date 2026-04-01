import { randomUUID } from "node:crypto";

import type { NextResponse } from "next/server";
import { cookies } from "next/headers";

const viewerCookieName = "comic_viewer";
const viewerCookieMaxAge = 60 * 60 * 24 * 30;

export interface ViewerSession {
  viewerId: string;
  isNew: boolean;
}

export async function getOrCreateViewerSession(): Promise<ViewerSession> {
  const cookieStore = await cookies();
  const existing = cookieStore.get(viewerCookieName)?.value;

  if (existing) {
    return {
      viewerId: existing,
      isNew: false,
    };
  }

  return {
    viewerId: randomUUID(),
    isNew: true,
  };
}

export function attachViewerCookie(
  response: NextResponse,
  session: ViewerSession,
  options?: {
    secure?: boolean;
  },
): NextResponse {
  if (!session.isNew) {
    return response;
  }

  response.cookies.set(viewerCookieName, session.viewerId, {
    httpOnly: true,
    sameSite: "lax",
    secure: options?.secure ?? process.env.NODE_ENV === "production",
    path: "/",
    maxAge: viewerCookieMaxAge,
  });

  return response;
}
