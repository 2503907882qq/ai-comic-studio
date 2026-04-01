import { getArchitectureState } from "@/lib/config";

export interface SavedProjectRecord {
  projectRecordId: string;
  database: string;
}

export async function saveProjectDraft(
  projectId: string,
  ownerId: string,
): Promise<SavedProjectRecord> {
  const architecture = getArchitectureState();

  return {
    projectRecordId: `record-${ownerId}-${projectId}`,
    database: architecture.database,
  };
}
