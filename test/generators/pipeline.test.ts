import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generatePipelineDiagram } from "../../src/generators/pipeline.js";

describe("generatePipelineDiagram", () => {
  it("generates a graph TD header", () => {
    const result = generatePipelineDiagram({
      stages: [{ name: "Build" }],
      connections: [],
    });
    assert.ok(result.includes("graph TD"));
  });

  it("includes title when provided", () => {
    const result = generatePipelineDiagram({
      stages: [{ name: "Build" }],
      connections: [],
      title: "My Pipeline",
    });
    assert.ok(result.includes("title: My Pipeline"));
  });

  it("omits title block when not provided", () => {
    const result = generatePipelineDiagram({
      stages: [{ name: "Build" }],
      connections: [],
    });
    assert.ok(!result.includes("---"));
  });

  it("includes all stage names", () => {
    const result = generatePipelineDiagram({
      stages: [
        { name: "Build", status: "completed" },
        { name: "Test", status: "active" },
        { name: "Deploy", status: "pending" },
      ],
      connections: [
        { from: "Build", to: "Test" },
        { from: "Test", to: "Deploy" },
      ],
    });
    assert.ok(result.includes("Build"));
    assert.ok(result.includes("Test"));
    assert.ok(result.includes("Deploy"));
  });

  it("includes connection labels", () => {
    const result = generatePipelineDiagram({
      stages: [{ name: "A" }, { name: "B" }],
      connections: [{ from: "A", to: "B", label: "on success" }],
    });
    assert.ok(result.includes("on success"));
  });

  it("generates connections without labels", () => {
    const result = generatePipelineDiagram({
      stages: [{ name: "A" }, { name: "B" }],
      connections: [{ from: "A", to: "B" }],
    });
    assert.ok(result.includes("A --> B"));
  });

  it("applies status-based classDef styles", () => {
    const result = generatePipelineDiagram({
      stages: [
        { name: "Build", status: "completed" },
        { name: "Deploy", status: "failed" },
      ],
      connections: [],
    });
    assert.ok(result.includes("classDef status_completed"));
    assert.ok(result.includes("classDef status_failed"));
    assert.ok(result.includes("#28a745")); // green for completed
    assert.ok(result.includes("#dc3545")); // red for failed
  });

  it("includes agent annotations", () => {
    const result = generatePipelineDiagram({
      stages: [{ name: "Review", agent: "@security-bot" }],
      connections: [],
    });
    assert.ok(result.includes("@security-bot"));
  });

  it("includes SLA annotations", () => {
    const result = generatePipelineDiagram({
      stages: [{ name: "Review", sla: "4h" }],
      connections: [],
    });
    assert.ok(result.includes("SLA: 4h"));
  });

  it("sanitizes special characters in stage names for IDs", () => {
    const result = generatePipelineDiagram({
      stages: [{ name: "build & test" }],
      connections: [],
    });
    // The ID should be sanitized but the label should contain the original name
    assert.ok(result.includes("build___test"));
    assert.ok(result.includes("build & test"));
  });

  it("defaults to pending status", () => {
    const result = generatePipelineDiagram({
      stages: [{ name: "Wait" }],
      connections: [],
    });
    assert.ok(result.includes("status_pending"));
  });
});
