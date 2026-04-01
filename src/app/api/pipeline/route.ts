import { NextResponse } from "next/server";

import {
  buildComicProject,
  validateGenerationInput,
} from "@/lib/services/comic-pipeline";

export async function POST(request: Request) {
  const payload = await request.json().catch(() => null);
  const input = validateGenerationInput(payload);

  if (!input) {
    return NextResponse.json(
      {
        error: "请求参数不完整，请检查标题、题材、风格和故事设定。",
      },
      { status: 400 },
    );
  }

  const project = await buildComicProject(input, { request });
  return NextResponse.json(project);
}
