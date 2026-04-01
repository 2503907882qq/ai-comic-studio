import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { getSupabaseServerClient } from "@/lib/server/supabase-server";
import type {
  AutomationProjectRecord,
  AutomationProjectSummary,
} from "@/types/comic";

const dataDir = path.join(process.cwd(), ".data");
const projectsFile = path.join(dataDir, "projects.json");
const supabaseTable = process.env.SUPABASE_PROJECTS_TABLE ?? "automation_projects";

async function ensureStore() {
  await mkdir(dataDir, { recursive: true });

  try {
    await readFile(projectsFile, "utf8");
  } catch {
    await writeFile(projectsFile, "[]\n", "utf8");
  }
}

export async function readProjectStore(ownerId?: string): Promise<AutomationProjectRecord[]> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    try {
      let query = supabase
        .from(supabaseTable)
        .select("payload")
        .order("updated_at", { ascending: false });

      if (ownerId) {
        query = query.eq("owner_id", ownerId);
      }

      const { data, error } = await query;

      if (!error && data) {
        return data
          .map((row) => row.payload as AutomationProjectRecord)
          .filter(Boolean);
      }
    } catch {
      // Fall back to local JSON store when Supabase is not ready or table is missing.
    }
  }

  await ensureStore();
  const raw = await readFile(projectsFile, "utf8");
  return JSON.parse(raw) as AutomationProjectRecord[];
}

function filterProjectsByOwner(
  projects: AutomationProjectRecord[],
  ownerId?: string,
) {
  if (!ownerId) {
    return projects;
  }

  return projects.filter((project) => project.ownerId === ownerId);
}

export async function writeProjectStore(
  projects: AutomationProjectRecord[],
): Promise<void> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    try {
      const rows = projects.map((project) => ({
        id: project.projectId,
        owner_id: project.ownerId,
        title: project.projectTitle,
        status: project.automation.status,
        updated_at: project.updatedAt,
        payload: project,
      }));

      const { error } = await supabase.from(supabaseTable).upsert(rows);
      if (!error) {
        return;
      }
    } catch {
      // Fall back to local JSON store when Supabase is not ready or table is missing.
    }
  }

  await ensureStore();
  await writeFile(projectsFile, `${JSON.stringify(projects, null, 2)}\n`, "utf8");
}

export async function upsertProjectRecord(
  record: AutomationProjectRecord,
): Promise<AutomationProjectRecord> {
  const projects = await readProjectStore();
  const nextProjects = projects.some((project) => project.projectId === record.projectId)
    ? projects.map((project) =>
        project.projectId === record.projectId ? record : project,
      )
    : [record, ...projects];

  await writeProjectStore(nextProjects);
  return record;
}

export async function findProjectRecord(
  projectId: string,
  ownerId?: string,
): Promise<AutomationProjectRecord | null> {
  const projects = await readProjectStore(ownerId);
  return (
    projects.find(
      (project) =>
        project.projectId === projectId && (!ownerId || project.ownerId === ownerId),
    ) ?? null
  );
}

export async function listProjectSummaries(): Promise<AutomationProjectSummary[]> {
  const projects = await readProjectStore();

  return projects.map((project) => ({
    projectId: project.projectId,
    projectTitle: project.projectTitle,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    status: project.automation.status,
    currentStage: project.automation.currentStage,
    progressPercent: project.automation.progressPercent,
  }));
}

export async function listProjectsByOwner(
  ownerId?: string,
): Promise<AutomationProjectRecord[]> {
  const projects = await readProjectStore(ownerId);
  return filterProjectsByOwner(projects, ownerId);
}
