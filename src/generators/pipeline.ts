/**
 * Pipeline Diagram Generator
 *
 * Generates Mermaid flowcharts (graph TD) from CI/CD pipeline,
 * agent workflow, or deployment pipeline data.
 * Pure function: structured data in, Mermaid text out.
 */

import type { PipelineDiagramInput, StageStatus } from "../types.js";

const STATUS_COLORS: Record<StageStatus, { fill: string; stroke: string }> = {
  completed: { fill: "#d4edda", stroke: "#28a745" },
  active: { fill: "#fff3cd", stroke: "#ffc107" },
  pending: { fill: "#e2e3e5", stroke: "#6c757d" },
  failed: { fill: "#f8d7da", stroke: "#dc3545" },
  skipped: { fill: "#d1ecf1", stroke: "#17a2b8" },
};

function sanitizeId(name: string): string {
  return name.replace(/[^a-zA-Z0-9_]/g, "_");
}

export function generatePipelineDiagram(input: PipelineDiagramInput): string {
  const lines: string[] = [];

  if (input.title) {
    lines.push("---");
    lines.push(`title: ${input.title}`);
    lines.push("---");
  }

  lines.push("graph TD");

  // Stage nodes
  for (const stage of input.stages) {
    const id = sanitizeId(stage.name);
    const parts = [stage.name];
    if (stage.agent) parts.push(`(${stage.agent})`);
    if (stage.sla) parts.push(`SLA: ${stage.sla}`);
    const label = parts.join("<br/>");

    const status = stage.status ?? "pending";
    if (status === "failed") {
      lines.push(`    ${id}{{{"${label}"}}}`);
    } else {
      lines.push(`    ${id}("${label}")`);
    }
  }

  // Connections
  for (const conn of input.connections) {
    const fromId = sanitizeId(conn.from);
    const toId = sanitizeId(conn.to);
    if (conn.label) {
      lines.push(`    ${fromId} -->|${conn.label}| ${toId}`);
    } else {
      lines.push(`    ${fromId} --> ${toId}`);
    }
  }

  // Class assignments
  const usedStatuses = new Set<StageStatus>();
  for (const stage of input.stages) {
    const status = stage.status ?? "pending";
    usedStatuses.add(status);
    lines.push(`    class ${sanitizeId(stage.name)} status_${status}`);
  }

  // ClassDef styles
  for (const status of usedStatuses) {
    const colors = STATUS_COLORS[status];
    if (colors) {
      lines.push(
        `    classDef status_${status} fill:${colors.fill},stroke:${colors.stroke},stroke-width:2px,color:#000`,
      );
    }
  }

  return lines.join("\n");
}
