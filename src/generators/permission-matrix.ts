/**
 * Permission Matrix Generator
 *
 * Generates a Mermaid flowchart (graph LR) showing which permission levels
 * unlock which action tiers, with optional environment cap overlays.
 * Pure function.
 */

import type { PermissionMatrixInput } from "../types.js";

function sanitizeId(name: string): string {
  return name.replace(/[^a-zA-Z0-9_]/g, "_");
}

export function generatePermissionMatrix(input: PermissionMatrixInput): string {
  const lines: string[] = [];

  lines.push("graph LR");

  // Sort levels ascending
  const sortedLevels = [...input.levels].sort((a, b) => a.level - b.level);

  // Level nodes (left column)
  lines.push('    subgraph Levels["Permission Levels"]');
  for (const level of sortedLevels) {
    lines.push(`        L${level.level}["Level ${level.level}<br/>${level.name}"]`);
  }
  lines.push("    end");

  // Tier nodes (right column)
  lines.push('    subgraph Tiers["Action Tiers"]');
  for (let i = 0; i < input.tiers.length; i++) {
    const tier = input.tiers[i]!;
    const actionSummary =
      tier.actions.length <= 3
        ? tier.actions.join(", ")
        : `${tier.actions.slice(0, 3).join(", ")} +${tier.actions.length - 3} more`;
    lines.push(
      `        T${i + 1}["${tier.name}<br/>(${tier.actions.length} actions)<br/>${actionSummary}"]`,
    );
  }
  lines.push("    end");

  // Connect levels to tiers (level i unlocks tier i)
  const maxConnections = Math.min(sortedLevels.length, input.tiers.length);
  for (let i = 0; i < maxConnections; i++) {
    const level = sortedLevels[i]!;
    lines.push(`    L${level.level} -->|unlocks| T${i + 1}`);
  }

  // Environment caps
  if (input.caps && input.caps.length > 0) {
    lines.push('    subgraph Caps["Environment Caps"]');
    for (const cap of input.caps) {
      lines.push(
        `        CAP_${sanitizeId(cap.env)}["${cap.env}<br/>max: level ${cap.max_level}"]`,
      );
    }
    lines.push("    end");

    // Dashed lines from caps to their max level
    for (const cap of input.caps) {
      lines.push(`    CAP_${sanitizeId(cap.env)} -.->|cap| L${cap.max_level}`);
    }
  }

  // Styles
  lines.push(
    "    classDef levelNode fill:#e3f2fd,stroke:#1976d2,stroke-width:2px,color:#000",
  );
  lines.push(
    "    classDef tierNode fill:#f3e5f5,stroke:#7b1fa2,stroke-width:2px,color:#000",
  );
  lines.push(
    "    classDef capNode fill:#fff3cd,stroke:#ffc107,stroke-width:2px,color:#000",
  );

  for (const level of sortedLevels) {
    lines.push(`    class L${level.level} levelNode`);
  }
  for (let i = 0; i < input.tiers.length; i++) {
    lines.push(`    class T${i + 1} tierNode`);
  }
  if (input.caps) {
    for (const cap of input.caps) {
      lines.push(`    class CAP_${sanitizeId(cap.env)} capNode`);
    }
  }

  return lines.join("\n");
}
