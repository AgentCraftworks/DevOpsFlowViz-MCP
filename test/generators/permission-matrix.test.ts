import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generatePermissionMatrix } from "../../src/generators/permission-matrix.js";

describe("generatePermissionMatrix", () => {
  const basicInput = {
    levels: [
      { name: "Observer", level: 1 },
      { name: "Advisor", level: 2 },
      { name: "Peer Programmer", level: 3 },
    ],
    tiers: [
      { name: "T1 Read-Only", actions: ["view_file", "list_branches"] },
      { name: "T2 Comment", actions: ["post_comment", "add_label"] },
      { name: "T3 Modify", actions: ["edit_file", "create_branch", "create_issue"] },
    ],
  };

  it("generates graph LR header", () => {
    const result = generatePermissionMatrix(basicInput);
    assert.ok(result.includes("graph LR"));
  });

  it("creates Levels subgraph", () => {
    const result = generatePermissionMatrix(basicInput);
    assert.ok(result.includes('subgraph Levels["Permission Levels"]'));
    assert.ok(result.includes("Level 1"));
    assert.ok(result.includes("Observer"));
  });

  it("creates Tiers subgraph", () => {
    const result = generatePermissionMatrix(basicInput);
    assert.ok(result.includes('subgraph Tiers["Action Tiers"]'));
    assert.ok(result.includes("T1 Read-Only"));
    assert.ok(result.includes("2 actions"));
  });

  it("connects levels to tiers", () => {
    const result = generatePermissionMatrix(basicInput);
    assert.ok(result.includes("L1 -->|unlocks| T1"));
    assert.ok(result.includes("L2 -->|unlocks| T2"));
    assert.ok(result.includes("L3 -->|unlocks| T3"));
  });

  it("shows action summary in tier nodes", () => {
    const result = generatePermissionMatrix(basicInput);
    // T3 has 3 actions, should show all
    assert.ok(result.includes("edit_file, create_branch, create_issue"));
  });

  it("truncates long action lists", () => {
    const result = generatePermissionMatrix({
      levels: [{ name: "Admin", level: 1 }],
      tiers: [
        {
          name: "All Actions",
          actions: ["a", "b", "c", "d", "e"],
        },
      ],
    });
    assert.ok(result.includes("+2 more"));
  });

  it("includes environment caps when provided", () => {
    const result = generatePermissionMatrix({
      ...basicInput,
      caps: [
        { env: "staging", max_level: 2 },
        { env: "production", max_level: 1 },
      ],
    });
    assert.ok(result.includes('subgraph Caps["Environment Caps"]'));
    assert.ok(result.includes("staging"));
    assert.ok(result.includes("production"));
    assert.ok(result.includes("max: level 2"));
    assert.ok(result.includes("max: level 1"));
  });

  it("draws dashed lines from caps to levels", () => {
    const result = generatePermissionMatrix({
      ...basicInput,
      caps: [{ env: "production", max_level: 3 }],
    });
    assert.ok(result.includes("CAP_production -.->|cap| L3"));
  });

  it("omits caps section when not provided", () => {
    const result = generatePermissionMatrix(basicInput);
    assert.ok(!result.includes("Caps"));
  });

  it("sorts levels ascending", () => {
    const result = generatePermissionMatrix({
      levels: [
        { name: "High", level: 5 },
        { name: "Low", level: 1 },
        { name: "Mid", level: 3 },
      ],
      tiers: [{ name: "T1", actions: ["a"] }],
    });
    const lines = result.split("\n");
    const l1Index = lines.findIndex((l) => l.includes("Level 1"));
    const l3Index = lines.findIndex((l) => l.includes("Level 3"));
    const l5Index = lines.findIndex((l) => l.includes("Level 5"));
    assert.ok(l1Index < l3Index);
    assert.ok(l3Index < l5Index);
  });

  it("applies styling classDefs", () => {
    const result = generatePermissionMatrix(basicInput);
    assert.ok(result.includes("classDef levelNode"));
    assert.ok(result.includes("classDef tierNode"));
    assert.ok(result.includes("#1976d2")); // blue for levels
    assert.ok(result.includes("#7b1fa2")); // purple for tiers
  });

  it("models the AC engagement level system", () => {
    const result = generatePermissionMatrix({
      levels: [
        { name: "Observer", level: 1 },
        { name: "Advisor", level: 2 },
        { name: "Peer Programmer", level: 3 },
        { name: "Agent Team", level: 4 },
        { name: "Full Agent Team", level: 5 },
      ],
      tiers: [
        { name: "T1 Read-Only", actions: ["view_file", "list_branches"] },
        { name: "T2 Comment", actions: ["post_comment"] },
        { name: "T3 Modify", actions: ["edit_file", "create_branch"] },
        { name: "T4 Commit", actions: ["push_commit", "create_pr"] },
        { name: "T5 Merge/Deploy", actions: ["merge_pr", "deploy"] },
      ],
      caps: [
        { env: "dev", max_level: 5 },
        { env: "staging", max_level: 4 },
        { env: "production", max_level: 3 },
      ],
    });
    assert.ok(result.includes("Full Agent Team"));
    assert.ok(result.includes("T5 Merge/Deploy"));
    assert.ok(result.includes("CAP_production"));
  });
});
