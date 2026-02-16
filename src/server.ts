#!/usr/bin/env node
/**
 * DevOps Flow Viz — MCP Server
 *
 * Exposes 6 tools for generating Mermaid diagrams from DevOps workflow data:
 *   4 generic generators (pure functions, no network)
 *   2 AgentCraftworks integrations (fetch from REST API)
 *
 * Transport: stdio (standard MCP pattern)
 * Usage: node --import tsx src/server.ts
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

import { generatePipelineDiagram } from "./generators/pipeline.js";
import { generateStateDiagram } from "./generators/state-machine.js";
import { generateSequenceDiagram } from "./generators/sequence.js";
import { generatePermissionMatrix } from "./generators/permission-matrix.js";
import {
  visualizeACHandoffs,
  visualizeACEngagement,
} from "./integrations/agentcraftworks.js";

import type {
  PipelineDiagramInput,
  StateDiagramInput,
  SequenceDiagramInput,
  PermissionMatrixInput,
  ACHandoffsInput,
  ACEngagementInput,
} from "./types.js";

// ─── Server instance ────────────────────────────────────────────────────────

const server = new Server(
  {
    name: "devops-flow-viz",
    version: "0.1.0",
  },
  {
    capabilities: {
      tools: {},
    },
  },
);

// ─── Tool definitions ───────────────────────────────────────────────────────

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "generate_pipeline_diagram",
        description:
          "Generate a Mermaid flowchart (graph TD) from CI/CD pipeline, agent workflow, or deployment pipeline data. Returns Mermaid text with color-coded status.",
        inputSchema: {
          type: "object" as const,
          properties: {
            stages: {
              type: "array" as const,
              items: {
                type: "object" as const,
                properties: {
                  name: {
                    type: "string" as const,
                    description: "Stage name",
                  },
                  status: {
                    type: "string" as const,
                    enum: ["pending", "active", "completed", "failed", "skipped"],
                    description: "Current status",
                  },
                  agent: {
                    type: "string" as const,
                    description: "Agent or service responsible",
                  },
                  sla: {
                    type: "string" as const,
                    description: "SLA deadline or duration",
                  },
                },
                required: ["name"],
              },
              description: "Pipeline stages",
            },
            connections: {
              type: "array" as const,
              items: {
                type: "object" as const,
                properties: {
                  from: {
                    type: "string" as const,
                    description: "Source stage name",
                  },
                  to: {
                    type: "string" as const,
                    description: "Target stage name",
                  },
                  label: {
                    type: "string" as const,
                    description: "Edge label",
                  },
                },
                required: ["from", "to"],
              },
              description: "Connections between stages",
            },
            title: {
              type: "string" as const,
              description: "Diagram title",
            },
          },
          required: ["stages", "connections"],
        },
      },
      {
        name: "generate_state_diagram",
        description:
          "Generate a Mermaid stateDiagram-v2 from state machine data. Use for handoff FSMs, deployment state machines, approval workflows.",
        inputSchema: {
          type: "object" as const,
          properties: {
            states: {
              type: "array" as const,
              items: {
                type: "object" as const,
                properties: {
                  name: {
                    type: "string" as const,
                    description: "State name",
                  },
                  type: {
                    type: "string" as const,
                    enum: ["initial", "normal", "terminal", "choice"],
                    description: "State type",
                  },
                  description: {
                    type: "string" as const,
                    description: "State description (shown as note)",
                  },
                },
                required: ["name"],
              },
              description: "States in the machine",
            },
            transitions: {
              type: "array" as const,
              items: {
                type: "object" as const,
                properties: {
                  from: {
                    type: "string" as const,
                    description: "Source state",
                  },
                  to: {
                    type: "string" as const,
                    description: "Target state",
                  },
                  trigger: {
                    type: "string" as const,
                    description: "Transition trigger/event",
                  },
                  guard: {
                    type: "string" as const,
                    description: "Guard condition",
                  },
                },
                required: ["from", "to"],
              },
              description: "Transitions between states",
            },
            title: {
              type: "string" as const,
              description: "Diagram title",
            },
          },
          required: ["states", "transitions"],
        },
      },
      {
        name: "generate_sequence_diagram",
        description:
          "Generate a Mermaid sequenceDiagram from actor/message data. Use for agent-to-agent handoff flows, API call chains, review workflows.",
        inputSchema: {
          type: "object" as const,
          properties: {
            actors: {
              type: "array" as const,
              items: {
                type: "object" as const,
                properties: {
                  name: {
                    type: "string" as const,
                    description: "Actor/participant name",
                  },
                  type: {
                    type: "string" as const,
                    enum: ["participant", "actor"],
                    description: "Actor type",
                  },
                },
                required: ["name"],
              },
              description: "Diagram participants",
            },
            messages: {
              type: "array" as const,
              items: {
                type: "object" as const,
                properties: {
                  from: {
                    type: "string" as const,
                    description: "Sender name",
                  },
                  to: {
                    type: "string" as const,
                    description: "Receiver name",
                  },
                  label: {
                    type: "string" as const,
                    description: "Message label",
                  },
                  type: {
                    type: "string" as const,
                    enum: ["sync", "async", "reply", "note"],
                    description: "Message type",
                  },
                },
                required: ["from", "to", "label"],
              },
              description: "Messages between actors",
            },
            title: {
              type: "string" as const,
              description: "Diagram title",
            },
          },
          required: ["actors", "messages"],
        },
      },
      {
        name: "generate_permission_matrix",
        description:
          "Generate a Mermaid flowchart showing which permission levels unlock which action tiers, with environment cap overlays. Use for engagement level visualization, RBAC models, permission audit.",
        inputSchema: {
          type: "object" as const,
          properties: {
            levels: {
              type: "array" as const,
              items: {
                type: "object" as const,
                properties: {
                  name: {
                    type: "string" as const,
                    description: "Level name",
                  },
                  level: {
                    type: "number" as const,
                    description: "Numeric level",
                  },
                },
                required: ["name", "level"],
              },
              description: "Permission levels",
            },
            tiers: {
              type: "array" as const,
              items: {
                type: "object" as const,
                properties: {
                  name: {
                    type: "string" as const,
                    description: "Tier name",
                  },
                  actions: {
                    type: "array" as const,
                    items: { type: "string" as const },
                    description: "Actions in this tier",
                  },
                },
                required: ["name", "actions"],
              },
              description: "Action tiers",
            },
            caps: {
              type: "array" as const,
              items: {
                type: "object" as const,
                properties: {
                  env: {
                    type: "string" as const,
                    description: "Environment name",
                  },
                  max_level: {
                    type: "number" as const,
                    description: "Maximum allowed level",
                  },
                },
                required: ["env", "max_level"],
              },
              description: "Environment caps",
            },
          },
          required: ["levels", "tiers"],
        },
      },
      {
        name: "visualize_ac_handoffs",
        description:
          "Fetch handoff data from AgentCraftworks REST API and generate a Mermaid diagram. Produces a pipeline flowchart for active handoffs or a state diagram showing the handoff FSM with live counts. Requires the AC server to be running.",
        inputSchema: {
          type: "object" as const,
          properties: {
            base_url: {
              type: "string" as const,
              description:
                "AC API base URL (default: http://localhost:3000 or AC_BASE_URL env var)",
            },
            status: {
              type: "string" as const,
              description:
                "Filter by handoff status (pending, active, completed, failed)",
            },
            to_agent: {
              type: "string" as const,
              description: "Filter by receiving agent",
            },
            repository: {
              type: "string" as const,
              description: "Filter by repository (owner/repo)",
            },
          },
        },
      },
      {
        name: "visualize_ac_engagement",
        description:
          "Fetch autonomy dial and action tier data from AgentCraftworks REST API and generate a Mermaid permission matrix diagram showing levels, tiers, and environment caps. Requires the AC server to be running.",
        inputSchema: {
          type: "object" as const,
          properties: {
            base_url: {
              type: "string" as const,
              description:
                "AC API base URL (default: http://localhost:3000 or AC_BASE_URL env var)",
            },
            owner: {
              type: "string" as const,
              description: "Repository owner",
            },
            repo: {
              type: "string" as const,
              description: "Repository name",
            },
            show_actions: {
              type: "boolean" as const,
              description:
                "Include individual action names in tier boxes",
            },
          },
          required: ["owner", "repo"],
        },
      },
    ],
  };
});

// ─── Tool handler dispatch ──────────────────────────────────────────────────

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "generate_pipeline_diagram":
        return handleGeneratePipeline(
          args as unknown as PipelineDiagramInput,
        );

      case "generate_state_diagram":
        return handleGenerateStateDiagram(
          args as unknown as StateDiagramInput,
        );

      case "generate_sequence_diagram":
        return handleGenerateSequence(
          args as unknown as SequenceDiagramInput,
        );

      case "generate_permission_matrix":
        return handleGeneratePermissionMatrix(
          args as unknown as PermissionMatrixInput,
        );

      case "visualize_ac_handoffs":
        return await handleVisualizeACHandoffs(
          args as unknown as ACHandoffsInput,
        );

      case "visualize_ac_engagement":
        return await handleVisualizeACEngagement(
          args as unknown as ACEngagementInput,
        );

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : String(error);
    return {
      content: [{ type: "text" as const, text: `Error: ${message}` }],
      isError: true,
    };
  }
});

// ─── Tool handlers ──────────────────────────────────────────────────────────

function handleGeneratePipeline(
  args: PipelineDiagramInput,
): CallToolResult {
  const diagram = generatePipelineDiagram(args);
  return {
    content: [{ type: "text" as const, text: diagram }],
  };
}

function handleGenerateStateDiagram(
  args: StateDiagramInput,
): CallToolResult {
  const diagram = generateStateDiagram(args);
  return {
    content: [{ type: "text" as const, text: diagram }],
  };
}

function handleGenerateSequence(
  args: SequenceDiagramInput,
): CallToolResult {
  const diagram = generateSequenceDiagram(args);
  return {
    content: [{ type: "text" as const, text: diagram }],
  };
}

function handleGeneratePermissionMatrix(
  args: PermissionMatrixInput,
): CallToolResult {
  const diagram = generatePermissionMatrix(args);
  return {
    content: [{ type: "text" as const, text: diagram }],
  };
}

async function handleVisualizeACHandoffs(
  args: ACHandoffsInput,
): Promise<CallToolResult> {
  const diagram = await visualizeACHandoffs(args);
  return {
    content: [{ type: "text" as const, text: diagram }],
  };
}

async function handleVisualizeACEngagement(
  args: ACEngagementInput,
): Promise<CallToolResult> {
  const diagram = await visualizeACEngagement(args);
  return {
    content: [{ type: "text" as const, text: diagram }],
  };
}

// ─── Exports (for testing) ──────────────────────────────────────────────────

export {
  server,
  handleGeneratePipeline,
  handleGenerateStateDiagram,
  handleGenerateSequence,
  handleGeneratePermissionMatrix,
  handleVisualizeACHandoffs,
  handleVisualizeACEngagement,
};

// ─── Main entrypoint ────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("DevOps Flow Viz MCP server running on stdio");
}

// Graceful shutdown
process.on("SIGINT", () => {
  void server.close();
  process.exit(0);
});

process.on("SIGTERM", () => {
  void server.close();
  process.exit(0);
});

// Only run main if this is the entrypoint (not imported for tests)
const isMainModule =
  typeof process.argv[1] === "string" &&
  process.argv[1].includes("server");

if (isMainModule) {
  main().catch((error: unknown) => {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`MCP server failed to start: ${msg}`);
    process.exit(1);
  });
}
