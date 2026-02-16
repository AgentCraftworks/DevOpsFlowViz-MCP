/**
 * State Machine Diagram Generator
 *
 * Generates Mermaid stateDiagram-v2 from state/transition data.
 * Pure function: structured state machine data in, Mermaid text out.
 */

import type { StateDiagramInput } from "../types.js";

function sanitizeId(name: string): string {
  return name.replace(/[^a-zA-Z0-9_]/g, "_");
}

export function generateStateDiagram(input: StateDiagramInput): string {
  const lines: string[] = [];

  if (input.title) {
    lines.push("---");
    lines.push(`title: ${input.title}`);
    lines.push("---");
  }

  lines.push("stateDiagram-v2");

  // State descriptions
  for (const state of input.states) {
    const id = sanitizeId(state.name);
    if (state.description) {
      lines.push(`    ${id}: ${state.name}`);
      lines.push(`    note right of ${id}: ${state.description}`);
    }
  }

  // Initial state transitions ([*] → state)
  for (const state of input.states) {
    if (state.type === "initial") {
      lines.push(`    [*] --> ${sanitizeId(state.name)}`);
    }
  }

  // State transitions
  for (const transition of input.transitions) {
    const from = sanitizeId(transition.from);
    const to = sanitizeId(transition.to);
    const parts: string[] = [];
    if (transition.trigger) parts.push(transition.trigger);
    if (transition.guard) parts.push(`[${transition.guard}]`);
    const label = parts.join(" ");

    if (label) {
      lines.push(`    ${from} --> ${to}: ${label}`);
    } else {
      lines.push(`    ${from} --> ${to}`);
    }
  }

  // Terminal state transitions (state → [*])
  for (const state of input.states) {
    if (state.type === "terminal") {
      lines.push(`    ${sanitizeId(state.name)} --> [*]`);
    }
  }

  return lines.join("\n");
}
