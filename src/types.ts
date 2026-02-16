/**
 * Type definitions for the DevOps Flow Viz MCP Server.
 *
 * Separated into:
 * - Generic generator input types (pure functions)
 * - AgentCraftworks integration types (REST API shapes)
 */

// ─── Generic Generator Input Types ──────────────────────────────────────────

/** Status of a pipeline stage */
export type StageStatus = "pending" | "active" | "completed" | "failed" | "skipped";

/** A stage in a pipeline diagram */
export interface PipelineStage {
  name: string;
  status?: StageStatus;
  agent?: string;
  sla?: string;
}

/** A connection between pipeline stages */
export interface PipelineConnection {
  from: string;
  to: string;
  label?: string;
}

/** Input for generate_pipeline_diagram */
export interface PipelineDiagramInput {
  stages: PipelineStage[];
  connections: PipelineConnection[];
  title?: string;
}

/** Type of a state in a state diagram */
export type StateType = "initial" | "normal" | "terminal" | "choice";

/** A state in a state diagram */
export interface StateDef {
  name: string;
  type?: StateType;
  description?: string;
}

/** A transition between states */
export interface StateTransition {
  from: string;
  to: string;
  trigger?: string;
  guard?: string;
}

/** Input for generate_state_diagram */
export interface StateDiagramInput {
  states: StateDef[];
  transitions: StateTransition[];
  title?: string;
}

/** Type of a sequence diagram actor */
export type ActorType = "participant" | "actor";

/** An actor in a sequence diagram */
export interface SequenceActor {
  name: string;
  type?: ActorType;
}

/** Type of a sequence message */
export type MessageType = "sync" | "async" | "reply" | "note";

/** A message in a sequence diagram */
export interface SequenceMessage {
  from: string;
  to: string;
  label: string;
  type?: MessageType;
}

/** Input for generate_sequence_diagram */
export interface SequenceDiagramInput {
  actors: SequenceActor[];
  messages: SequenceMessage[];
  title?: string;
}

/** A permission level */
export interface PermissionLevel {
  name: string;
  level: number;
}

/** A permission tier with its actions */
export interface PermissionTier {
  name: string;
  actions: string[];
}

/** An environment cap */
export interface EnvironmentCap {
  env: string;
  max_level: number;
}

/** Input for generate_permission_matrix */
export interface PermissionMatrixInput {
  levels: PermissionLevel[];
  tiers: PermissionTier[];
  caps?: EnvironmentCap[];
}

// ─── AgentCraftworks Integration Input Types ────────────────────────────────

/** Input for visualize_ac_handoffs */
export interface ACHandoffsInput {
  base_url?: string;
  status?: string;
  to_agent?: string;
  repository?: string;
}

/** Input for visualize_ac_engagement */
export interface ACEngagementInput {
  base_url?: string;
  owner: string;
  repo: string;
  show_actions?: boolean;
}

// ─── AgentCraftworks REST API Response Types ────────────────────────────────

/** Single handoff from GET /api/handoffs */
export interface ACHandoff {
  handoff_id: string;
  from_agent: string | null;
  to_agent: string | null;
  status: string;
  task: string;
  priority: string;
  sla_deadline: string | null;
  created_at: string;
  repository_full_name: string;
}

/** GET /api/handoffs response */
export interface ACHandoffsResponse {
  handoffs: ACHandoff[];
  count: number;
}

/** GET /api/handoffs/stats response */
export interface ACHandoffStats {
  total: number;
  byStatus: Record<string, number>;
  byPriority: Record<string, number>;
  avgCompletionTime: number | null;
  slaComplianceRate: number;
}

/** GET /api/dial/:owner/:repo response */
export interface ACDialResponse {
  repoOwner: string;
  repoName: string;
  dialLevel: number;
  engagementLevel: string;
  updatedBy: string | null;
  isDefault: boolean;
}

/** Tier info from GET /api/dial/actions */
export interface ACTierInfo {
  level: number;
  name: string;
  description: string;
  requiredDialLevel: number;
  actionCount: number;
  sampleActions: string[];
}

/** GET /api/dial/actions response */
export interface ACActionsResponse {
  actions: Record<string, string>;
  tiers: Record<string, ACTierInfo>;
  totalActions: number;
}
