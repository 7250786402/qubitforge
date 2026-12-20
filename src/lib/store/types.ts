export type SimulationType = "portfolio" | "route" | "allocation" | "scheduling";

export interface SavedSimulation {
  id: string;
  title: string;
  problemType: SimulationType;
  seed: number;
  parameters: Record<string, unknown>;
  resultSummary: Record<string, number | string | boolean>;
  resultPayload: Record<string, unknown>;
  origin: "local_simulation";
  createdAt: string;
}

export interface BookmarkedBlock {
  id: string;
  height: number;
  hash: string;
  miner: string;
  difficulty: number;
  finality: string;
  note: string;
  createdAt: string;
}

export interface ResearchNote {
  id: string;
  title: string;
  content: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SavedReport {
  id: string;
  title: string;
  reportType: "network_snapshot" | "solver_comparison" | "difficulty_analysis";
  source: string;
  generatedAt: string;
  metrics: Record<string, number | string | null>;
  rows: Array<Record<string, number | string | null>>;
}

export interface ActivityEvent {
  id: string;
  action:
    | "simulation_saved"
    | "simulation_deleted"
    | "block_bookmarked"
    | "bookmark_removed"
    | "note_created"
    | "note_updated"
    | "note_deleted"
    | "report_saved"
    | "report_deleted"
    | "store_cleared";
  label: string;
  targetHref?: string;
  createdAt: string;
}

export interface QubitForgeStore {
  version: 1;
  simulations: SavedSimulation[];
  bookmarks: BookmarkedBlock[];
  notes: ResearchNote[];
  reports: SavedReport[];
  activities: ActivityEvent[];
}
