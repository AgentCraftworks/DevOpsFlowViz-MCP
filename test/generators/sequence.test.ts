import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generateSequenceDiagram } from "../../src/generators/sequence.js";

describe("generateSequenceDiagram", () => {
  it("generates sequenceDiagram header", () => {
    const result = generateSequenceDiagram({
      actors: [{ name: "Alice" }],
      messages: [],
    });
    assert.ok(result.includes("sequenceDiagram"));
  });

  it("includes title when provided", () => {
    const result = generateSequenceDiagram({
      actors: [{ name: "Alice" }],
      messages: [],
      title: "Handoff Flow",
    });
    assert.ok(result.includes("title Handoff Flow"));
  });

  it("declares participants", () => {
    const result = generateSequenceDiagram({
      actors: [{ name: "Alice" }, { name: "Bob" }],
      messages: [],
    });
    assert.ok(result.includes("participant Alice as Alice"));
    assert.ok(result.includes("participant Bob as Bob"));
  });

  it("declares actors with actor type", () => {
    const result = generateSequenceDiagram({
      actors: [{ name: "User", type: "actor" }],
      messages: [],
    });
    assert.ok(result.includes("actor User as User"));
  });

  it("generates sync messages with ->> arrow", () => {
    const result = generateSequenceDiagram({
      actors: [{ name: "A" }, { name: "B" }],
      messages: [{ from: "A", to: "B", label: "request" }],
    });
    assert.ok(result.includes("A->>B: request"));
  });

  it("generates async messages with -->> arrow", () => {
    const result = generateSequenceDiagram({
      actors: [{ name: "A" }, { name: "B" }],
      messages: [{ from: "A", to: "B", label: "notify", type: "async" }],
    });
    assert.ok(result.includes("A-->>B: notify"));
  });

  it("generates notes", () => {
    const result = generateSequenceDiagram({
      actors: [{ name: "A" }, { name: "B" }],
      messages: [{ from: "A", to: "B", label: "SLA: 4h", type: "note" }],
    });
    assert.ok(result.includes("Note over A,B: SLA: 4h"));
  });

  it("sanitizes actor names with special chars", () => {
    const result = generateSequenceDiagram({
      actors: [{ name: "@security-scanner" }],
      messages: [],
    });
    assert.ok(result.includes("_security_scanner"));
    assert.ok(result.includes("as @security-scanner"));
  });

  it("models agent handoff flow", () => {
    const result = generateSequenceDiagram({
      title: "Security Review Handoff",
      actors: [
        { name: "Scanner", type: "participant" },
        { name: "Reviewer", type: "participant" },
        { name: "Deployer", type: "participant" },
      ],
      messages: [
        { from: "Scanner", to: "Reviewer", label: "create_handoff(3 vulns)" },
        { from: "Reviewer", to: "Reviewer", label: "accept_handoff", type: "sync" },
        { from: "Reviewer", to: "Deployer", label: "create_handoff(fixes ready)" },
      ],
    });
    assert.ok(result.includes("sequenceDiagram"));
    assert.ok(result.includes("Scanner"));
    assert.ok(result.includes("3 vulns"));
  });
});
