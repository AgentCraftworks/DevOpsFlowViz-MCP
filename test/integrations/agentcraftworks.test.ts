import { describe, it, mock, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  visualizeACHandoffs,
  visualizeACEngagement,
} from "../../src/integrations/agentcraftworks.js";

// Mock fetch for all tests.
// Patterns are matched longest-first to avoid "/api/handoffs" matching before "/api/handoffs/stats".
function createMockFetch(responses: Record<string, unknown>) {
  const sortedPatterns = Object.keys(responses).sort((a, b) => b.length - a.length);
  return mock.fn(async (url: string | URL | Request) => {
    const urlStr = typeof url === "string" ? url : url.toString();

    for (const pattern of sortedPatterns) {
      if (urlStr.includes(pattern)) {
        return new Response(JSON.stringify(responses[pattern]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
    }

    return new Response("Not Found", { status: 404 });
  });
}

describe("visualizeACHandoffs", () => {
  beforeEach(() => {
    mock.restoreAll();
  });

  it("generates a pipeline diagram when handoffs exist", async () => {
    const mockFetchFn = createMockFetch({
      "/api/handoffs/stats": {
        total: 5,
        byStatus: { pending: 1, active: 2, completed: 2, failed: 0 },
        byPriority: { high: 3, medium: 2 },
        avgCompletionTime: 3600000,
        slaComplianceRate: 95,
      },
      "/api/handoffs": {
        handoffs: [
          {
            handoff_id: "h-1",
            from_agent: "scanner",
            to_agent: "reviewer",
            status: "active",
            task: "Review security findings",
            priority: "high",
            sla_deadline: "2026-02-17T00:00:00Z",
            created_at: "2026-02-16T00:00:00Z",
            repository_full_name: "org/repo",
          },
        ],
        count: 1,
      },
    });

    mock.method(globalThis, "fetch", mockFetchFn);

    const result = await visualizeACHandoffs({
      base_url: "http://test:3000",
    });

    assert.ok(result.includes("graph TD"));
    assert.ok(result.includes("Review security findings"));
    assert.ok(result.includes("reviewer"));
  });

  it("generates a state diagram when no handoffs exist", async () => {
    const mockFetchFn = createMockFetch({
      "/api/handoffs/stats": {
        total: 10,
        byStatus: { pending: 2, active: 3, completed: 4, failed: 1 },
        byPriority: {},
        avgCompletionTime: null,
        slaComplianceRate: 80,
      },
      "/api/handoffs": { handoffs: [], count: 0 },
    });

    mock.method(globalThis, "fetch", mockFetchFn);

    const result = await visualizeACHandoffs({
      base_url: "http://test:3000",
    });

    assert.ok(result.includes("stateDiagram-v2"));
    assert.ok(result.includes("pending"));
    assert.ok(result.includes("completed"));
    assert.ok(result.includes("2 pending"));
    assert.ok(result.includes("4 completed"));
  });

  it("passes query filters to the API", async () => {
    const fetchCalls: string[] = [];
    const mockFetchFn = mock.fn(async (url: string | URL | Request) => {
      const urlStr = typeof url === "string" ? url : url.toString();
      fetchCalls.push(urlStr);
      return new Response(
        JSON.stringify(
          urlStr.includes("/stats")
            ? { total: 0, byStatus: {}, byPriority: {}, avgCompletionTime: null, slaComplianceRate: 0 }
            : { handoffs: [], count: 0 },
        ),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    mock.method(globalThis, "fetch", mockFetchFn);

    await visualizeACHandoffs({
      base_url: "http://test:3000",
      status: "active",
      to_agent: "reviewer",
    });

    const handoffCall = fetchCalls.find((c) => c.includes("/api/handoffs?"));
    assert.ok(handoffCall);
    assert.ok(handoffCall.includes("status=active"));
    assert.ok(handoffCall.includes("to_agent=reviewer"));
  });

  it("throws descriptive error when API is unreachable", async () => {
    const mockFetchFn = mock.fn(async () => {
      throw new Error("ECONNREFUSED");
    });

    mock.method(globalThis, "fetch", mockFetchFn);

    await assert.rejects(
      () => visualizeACHandoffs({ base_url: "http://dead:3000" }),
      (err: Error) => {
        assert.ok(err.message.includes("Cannot reach AgentCraftworks API"));
        assert.ok(err.message.includes("ECONNREFUSED"));
        return true;
      },
    );
  });
});

describe("visualizeACEngagement", () => {
  beforeEach(() => {
    mock.restoreAll();
  });

  it("generates a permission matrix from dial data", async () => {
    const mockFetchFn = createMockFetch({
      "/api/dial/demo-org/demo-repo": {
        repoOwner: "demo-org",
        repoName: "demo-repo",
        dialLevel: 3,
        engagementLevel: "peer-programmer",
        updatedBy: "alice",
        isDefault: false,
      },
      "/api/dial/actions": {
        actions: {
          view_file: "T1",
          list_branches: "T1",
          post_comment: "T2",
          edit_file: "T3",
          create_pr: "T4",
          merge_pr: "T5",
        },
        tiers: {
          T1: { level: 1, name: "Read-Only", description: "View", requiredDialLevel: 1, actionCount: 2, sampleActions: [] },
          T2: { level: 2, name: "Comment", description: "Post", requiredDialLevel: 2, actionCount: 1, sampleActions: [] },
          T3: { level: 3, name: "Modify", description: "Edit", requiredDialLevel: 3, actionCount: 1, sampleActions: [] },
          T4: { level: 4, name: "Commit", description: "Push", requiredDialLevel: 4, actionCount: 1, sampleActions: [] },
          T5: { level: 5, name: "Merge/Deploy", description: "Merge", requiredDialLevel: 5, actionCount: 1, sampleActions: [] },
        },
        totalActions: 6,
      },
    });

    mock.method(globalThis, "fetch", mockFetchFn);

    const result = await visualizeACEngagement({
      base_url: "http://test:3000",
      owner: "demo-org",
      repo: "demo-repo",
    });

    assert.ok(result.includes("graph LR"));
    assert.ok(result.includes("Permission Levels"));
    assert.ok(result.includes("Action Tiers"));
    assert.ok(result.includes("Peer Programmer")); // current level highlighted
    assert.ok(result.includes("production"));
    assert.ok(result.includes("staging"));
  });

  it("highlights the current engagement level", async () => {
    const mockFetchFn = createMockFetch({
      "/api/dial/org/repo": {
        repoOwner: "org",
        repoName: "repo",
        dialLevel: 5,
        engagementLevel: "full-agent-team",
        updatedBy: null,
        isDefault: true,
      },
      "/api/dial/actions": {
        actions: { view_file: "T1" },
        tiers: {
          T1: { level: 1, name: "Read-Only", description: "", requiredDialLevel: 1, actionCount: 1, sampleActions: [] },
        },
        totalActions: 1,
      },
    });

    mock.method(globalThis, "fetch", mockFetchFn);

    const result = await visualizeACEngagement({
      base_url: "http://test:3000",
      owner: "org",
      repo: "repo",
    });

    // Level 5 should be highlighted with >> <<
    assert.ok(result.includes(">> Full Agent Team <<"));
  });
});
