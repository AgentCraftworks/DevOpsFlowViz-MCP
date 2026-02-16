# DevOps Flow Viz MCP Server

A Model Context Protocol (MCP) server that generates Mermaid diagrams from structured DevOps workflow data. Exposes 6 tools for visualizing CI/CD pipelines, state machines, sequence flows, and permission models.

## Tools

### Generic Generators (pure functions, no network)

| Tool | Output | Use Case |
|------|--------|----------|
| `generate_pipeline_diagram` | Mermaid `graph TD` flowchart | CI/CD pipelines, agent workflows, deployment flows |
| `generate_state_diagram` | Mermaid `stateDiagram-v2` | Handoff FSMs, deployment state machines |
| `generate_sequence_diagram` | Mermaid `sequenceDiagram` | Agent-to-agent flows, API call chains |
| `generate_permission_matrix` | Mermaid `graph LR` with subgraphs | Engagement levels, RBAC models |

### AgentCraftworks Integration (fetch from REST API)

| Tool | Output | Requires |
|------|--------|----------|
| `visualize_ac_handoffs` | Pipeline or state diagram from live handoff data | AC server running |
| `visualize_ac_engagement` | Permission matrix from dial/actions data | AC server running |

## Setup

```bash
npm install
```

## Usage

### As MCP Server (stdio)

```bash
node --import tsx src/server.ts
```

### In `.mcp.json`

```json
{
  "mcpServers": {
    "devops-flow-viz": {
      "command": "node",
      "args": ["--import", "tsx", "src/server.ts"],
      "cwd": "/path/to/DevOpsFlowViz-MCP",
      "env": {
        "AC_BASE_URL": "http://localhost:3000"
      }
    }
  }
}
```

## Development

```bash
npm test          # Run all 47 tests
npm run type-check  # TypeScript type checking
npm run build     # Build with esbuild
```

## Architecture

```
src/
├── server.ts             # MCP server (6 tools, stdio transport)
├── types.ts              # TypeScript interfaces
├── generators/           # Pure functions: data → Mermaid text
│   ├── pipeline.ts
│   ├── state-machine.ts
│   ├── sequence.ts
│   └── permission-matrix.ts
└── integrations/
    └── agentcraftworks.ts  # AC REST API → generators
```

Generators are **pure functions** — structured data in, Mermaid string out. Integration tools fetch from the AgentCraftworks REST API then call generators.

## License

MIT
