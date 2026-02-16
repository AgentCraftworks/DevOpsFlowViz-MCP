/**
 * AgentCraftworks REST API Integration
 *
 * Fetches live data from the AgentCraftworks API and feeds it
 * into the pure Mermaid generators.
 */

import type {
  ACHandoffsInput,
  ACEngagementInput,
  ACHandoffsResponse,
  ACHandoffStats,
  ACDialResponse,
  ACActionsResponse,
  StageStatus,
} from "../types.js";
import { generatePipelineDiagram } from "../generators/pipeline.js";
import { generateStateDiagram } from "../generators/state-machine.js";
import { generatePermissionMatrix } from "../generators/permission-matrix.js";

const DEFAULT_BASE_URL = "http://localhost:3000";

function getBaseUrl(override?: string): string {
  return override ?? process.env["AC_BASE_URL"] ?? DEFAULT_BASE_URL;
}

/**
 * Lightweight fetch wrapper for the AC REST API.
 * Throws descriptive errors when the API is unreachable.
 */
async function acFetch<T>(baseUrl: string, path: string): Promise<T> {
  const url = `${baseUrl}${path}`;
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Cannot reach AgentCraftworks API at ${baseUrl}. ` +
        `Ensure the server is running (npm -w typescript run dev). ` +
        `Error: ${message}`,
    );
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`AC API returned ${String(res.status)}: ${body}`);
  }

  return res.json() as Promise<T>;
}

/** Map AC handoff status strings to our StageStatus type */
function mapHandoffStatus(status: string): StageStatus {
  const mapping: Record<string, StageStatus> = {
    pending: "pending",
    active: "active",
    completed: "completed",
    failed: "failed",
  };
  return mapping[status] ?? "pending";
}

/**
 * Fetches handoff data from AC and generates a visualization.
 * - If handoffs exist: pipeline flowchart showing the handoff chain
 * - If no handoffs: state diagram showing the handoff FSM with live counts
 */
export async function visualizeACHandoffs(
  input: ACHandoffsInput,
): Promise<string> {
  const baseUrl = getBaseUrl(input.base_url);

  // Build query params
  const params = new URLSearchParams();
  if (input.status) params.set("status", input.status);
  if (input.to_agent) params.set("to_agent", input.to_agent);
  if (input.repository) params.set("repository", input.repository);

  const queryString = params.toString();
  const handoffsPath = `/api/handoffs${queryString ? `?${queryString}` : ""}`;

  // Fetch handoffs and stats in parallel
  const [handoffsData, statsData] = await Promise.all([
    acFetch<ACHandoffsResponse>(baseUrl, handoffsPath),
    acFetch<ACHandoffStats>(baseUrl, "/api/handoffs/stats"),
  ]);

  // If we have handoffs, generate a pipeline diagram
  if (handoffsData.handoffs.length > 0) {
    const stages = handoffsData.handoffs.map((h) => ({
      name: h.task.length > 40 ? h.task.substring(0, 37) + "..." : h.task,
      status: mapHandoffStatus(h.status),
      agent: h.to_agent ?? undefined,
      sla: h.sla_deadline
        ? new Date(h.sla_deadline).toLocaleString()
        : undefined,
    }));

    // Build connections between consecutive handoffs that share agents
    const connections: Array<{ from: string; to: string; label?: string }> = [];
    for (let i = 0; i < handoffsData.handoffs.length - 1; i++) {
      const current = handoffsData.handoffs[i]!;
      const next = handoffsData.handoffs[i + 1]!;
      if (current.to_agent && current.to_agent === next.from_agent) {
        connections.push({
          from: stages[i]!.name,
          to: stages[i + 1]!.name,
          label: `${current.to_agent} handoff`,
        });
      }
    }

    const slaRate = statsData.slaComplianceRate;
    return generatePipelineDiagram({
      title: `Handoffs (${String(handoffsData.count)} total, SLA: ${String(slaRate)}%)`,
      stages,
      connections,
    });
  }

  // Fallback: generate the handoff FSM state diagram with live counts
  const byStatus = statsData.byStatus;
  return generateStateDiagram({
    title: `Handoff State Machine (${String(statsData.total)} total)`,
    states: [
      { name: "pending", type: "initial", description: `${String(byStatus["pending"] ?? 0)} pending` },
      { name: "active", description: `${String(byStatus["active"] ?? 0)} active` },
      { name: "completed", type: "terminal", description: `${String(byStatus["completed"] ?? 0)} completed` },
      { name: "failed", type: "terminal", description: `${String(byStatus["failed"] ?? 0)} failed` },
    ],
    transitions: [
      { from: "pending", to: "active", trigger: "accept" },
      { from: "active", to: "completed", trigger: "complete" },
      { from: "active", to: "failed", trigger: "error" },
      { from: "pending", to: "failed", trigger: "sla_expired" },
    ],
  });
}

/**
 * Fetches autonomy dial data from AC and generates a permission matrix.
 */
export async function visualizeACEngagement(
  input: ACEngagementInput,
): Promise<string> {
  const baseUrl = getBaseUrl(input.base_url);

  // Fetch dial level and actions in parallel
  const [dialData, actionsData] = await Promise.all([
    acFetch<ACDialResponse>(
      baseUrl,
      `/api/dial/${encodeURIComponent(input.owner)}/${encodeURIComponent(input.repo)}`,
    ),
    acFetch<ACActionsResponse>(baseUrl, "/api/dial/actions"),
  ]);

  // Build levels from the 5-level engagement model
  const LEVEL_NAMES: Record<number, string> = {
    1: "Observer",
    2: "Advisor",
    3: "Peer Programmer",
    4: "Agent Team",
    5: "Full Agent Team",
  };

  const levels = Object.entries(LEVEL_NAMES).map(([num, name]) => ({
    name: dialData.dialLevel === Number(num) ? `>> ${name} <<` : name,
    level: Number(num),
  }));

  // Build tiers from the actions data
  const tiers = Object.entries(actionsData.tiers).map(([tierName, info]) => {
    // Gather actions for this tier
    const tierActions = Object.entries(actionsData.actions)
      .filter(([, t]) => t === tierName)
      .map(([action]) => action);

    return {
      name: `${tierName} ${info.name}`,
      actions: input.show_actions ? tierActions : tierActions.slice(0, 3),
    };
  });

  // Environment caps
  const caps = [
    { env: "dev", max_level: 5 },
    { env: "staging", max_level: 4 },
    { env: "production", max_level: 3 },
  ];

  return generatePermissionMatrix({ levels, tiers, caps });
}
