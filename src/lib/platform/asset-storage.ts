import { getArchitectureState } from "@/lib/config";

export interface AssetStorageReservation {
  assetBasePath: string;
  objectStorage: string;
}

export async function reserveProjectAssets(
  projectId: string,
  ownerId: string,
): Promise<AssetStorageReservation> {
  const architecture = getArchitectureState();
  const bucket = process.env.SUPABASE_STORAGE_BUCKET ?? "comic-assets";

  return {
    assetBasePath:
      architecture.objectStorage === "对象存储 · Supabase Storage"
        ? `${bucket}/${ownerId}/${projectId}`
        : `/projects/${ownerId}/${projectId}/assets`,
    objectStorage: architecture.objectStorage,
  };
}
