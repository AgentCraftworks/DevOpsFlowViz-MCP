import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generateStateDiagram } from "../../src/generators/state-machine.js";

describe("generateStateDiagram", () => {
  it("generates stateDiagram-v2 header", () => {
    const result = generateStateDiagram({
      states: [{ name: "idle" }],
      transitions: [],
    });
    assert.ok(result.includes("stateDiagram-v2"));
  });

  it("includes title when provided", () => {
    const result = generateStateDiagram({
      states: [{ name: "idle" }],
      transitions: [],
      title: "My FSM",
    });
    assert.ok(result.includes("title: My FSM"));
  });

  it("creates [*] for initial states", () => {
    const result = generateStateDiagram({
      states: [{ name: "start", type: "initial" }],
      transitions: [],
    });
    assert.ok(result.includes("[*] --> start"));
  });

  it("creates --> [*] for terminal states", () => {
    const result = generateStateDiagram({
      states: [{ name: "done", type: "terminal" }],
      transitions: [],
    });
    assert.ok(result.includes("done --> [*]"));
  });

  it("includes transition triggers", () => {
    const result = generateStateDiagram({
      states: [{ name: "A" }, { name: "B" }],
      transitions: [{ from: "A", to: "B", trigger: "submit" }],
    });
    assert.ok(result.includes("A --> B: submit"));
  });

  it("includes guard conditions", () => {
    const result = generateStateDiagram({
      states: [{ name: "A" }, { name: "B" }],
      transitions: [{ from: "A", to: "B", trigger: "go", guard: "isReady" }],
    });
    assert.ok(result.includes("[isReady]"));
  });

  it("generates transitions without labels", () => {
    const result = generateStateDiagram({
      states: [{ name: "A" }, { name: "B" }],
      transitions: [{ from: "A", to: "B" }],
    });
    assert.ok(result.includes("A --> B"));
    assert.ok(!result.includes("A --> B:"));
  });

  it("includes state descriptions as notes", () => {
    const result = generateStateDiagram({
      states: [{ name: "waiting", description: "5 items queued" }],
      transitions: [],
    });
    assert.ok(result.includes("note right of waiting: 5 items queued"));
  });

  it("models the AC handoff FSM correctly", () => {
    const result = generateStateDiagram({
      title: "Handoff FSM",
      states: [
        { name: "pending", type: "initial" },
        { name: "active" },
        { name: "completed", type: "terminal" },
        { name: "failed", type: "terminal" },
      ],
      transitions: [
        { from: "pending", to: "active", trigger: "accept" },
        { from: "active", to: "completed", trigger: "complete" },
        { from: "active", to: "failed", trigger: "error" },
        { from: "pending", to: "failed", trigger: "sla_expired" },
      ],
    });
    assert.ok(result.includes("[*] --> pending"));
    assert.ok(result.includes("completed --> [*]"));
    assert.ok(result.includes("failed --> [*]"));
    assert.ok(result.includes("pending --> active: accept"));
    assert.ok(result.includes("active --> completed: complete"));
  });
});
