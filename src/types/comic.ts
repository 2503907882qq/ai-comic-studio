export interface ComicGenerationInput {
  title: string;
  genre: string;
  tone: string;
  audience: string;
  visualStyle: string;
  episodeLength: number;
  targetPlatform: string;
  storySeed: string;
}

export interface StoryScene {
  id: string;
  order: number;
  title: string;
  summary: string;
  narration: string;
  shotType: string;
  durationSeconds: number;
  imagePrompt: string;
  imageProvider: string;
  imageMode: "mock" | "live";
  imageStatus: ImageGenerationStatus;
  imageTaskId?: string;
  imageUrl?: string;
  imageFileUrl?: string;
  imageError?: string;
  imageSubmittedAt?: string;
  imageUpdatedAt?: string;
  imageCompletedAt?: string;
  videoPrompt: string;
  videoProvider: string;
  videoMode: "mock" | "live";
  videoStatus: VideoGenerationStatus;
  videoTaskId?: string;
  videoUrl?: string;
  videoLastFrameUrl?: string;
  videoFileUrl?: string;
  videoError?: string;
  videoSubmittedAt?: string;
  videoUpdatedAt?: string;
  videoCompletedAt?: string;
}

export type VideoGenerationStatus =
  | "pending"
  | "submitted"
  | "running"
  | "completed"
  | "failed";

export type ImageGenerationStatus =
  | "pending"
  | "submitted"
  | "running"
  | "completed"
  | "failed";

export interface ProviderArtifact {
  provider: string;
  mode: "mock" | "live";
  model?: string;
  requestId?: string;
  persistedTo?: string;
}

export interface CharacterCard {
  name: string;
  role: string;
  trait: string;
}

export interface ProviderState {
  story: string;
  image: string;
  video: string;
  storage: string;
  auth: string;
}

export interface ArchitectureState {
  frontend: string;
  api: string;
  serviceLayer: string;
  authService: string;
  database: string;
  objectStorage: string;
  storyProvider: string;
  imageProvider: string;
  videoProvider: string;
}

export interface PersistenceState {
  projectRecordId: string;
  assetBasePath: string;
  authMode: string;
}

export type AutomationStatus = "queued" | "running" | "completed" | "failed";
export type AutomationStepStatus = "pending" | "running" | "completed" | "failed";

export interface AutomationStep {
  id: string;
  label: string;
  provider: string;
  description: string;
  status: AutomationStepStatus;
  startedAt?: string;
  finishedAt?: string;
}

export interface AutomationLogEntry {
  at: string;
  level: "info" | "success" | "warning";
  message: string;
}

export interface AutomationState {
  status: AutomationStatus;
  currentStage: string;
  progressPercent: number;
  steps: AutomationStep[];
  logs: AutomationLogEntry[];
}

export interface ComicProjectResult {
  projectId: string;
  projectTitle: string;
  episodeTitle: string;
  logline: string;
  createdAt: string;
  providerState: ProviderState;
  architectureState: ArchitectureState;
  persistence: PersistenceState;
  providerArtifacts: ProviderArtifact[];
  characterDeck: CharacterCard[];
  scenes: StoryScene[];
}

export interface AutomationProjectRecord {
  projectId: string;
  ownerId: string;
  projectTitle: string;
  createdAt: string;
  updatedAt: string;
  input: ComicGenerationInput;
  automation: AutomationState;
  result: ComicProjectResult | null;
}

export interface AutomationProjectSummary {
  projectId: string;
  projectTitle: string;
  createdAt: string;
  updatedAt: string;
  status: AutomationStatus;
  currentStage: string;
  progressPercent: number;
}
