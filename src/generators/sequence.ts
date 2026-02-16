/**
 * Sequence Diagram Generator
 *
 * Generates Mermaid sequenceDiagram from actor/message data.
 * Pure function: structured sequence data in, Mermaid text out.
 */

import type { MessageType, SequenceDiagramInput } from "../types.js";

const ARROW_MAP: Record<MessageType, string> = {
  sync: "->>",
  async: "-->>",
  reply: "-->>",
  note: "->>",
};

function sanitizeId(name: string): string {
  return name.replace(/[^a-zA-Z0-9_]/g, "_");
}

export function generateSequenceDiagram(input: SequenceDiagramInput): string {
  const lines: string[] = [];

  lines.push("sequenceDiagram");

  if (input.title) {
    lines.push(`    title ${input.title}`);
  }

  // Declare actors/participants
  for (const actor of input.actors) {
    const type = actor.type === "actor" ? "actor" : "participant";
    const id = sanitizeId(actor.name);
    lines.push(`    ${type} ${id} as ${actor.name}`);
  }

  // Messages
  for (const msg of input.messages) {
    const from = sanitizeId(msg.from);
    const to = sanitizeId(msg.to);
    const msgType = msg.type ?? "sync";

    if (msgType === "note") {
      lines.push(`    Note over ${from},${to}: ${msg.label}`);
    } else {
      const arrow = ARROW_MAP[msgType] ?? "->>";
      lines.push(`    ${from}${arrow}${to}: ${msg.label}`);
    }
  }

  return lines.join("\n");
}
