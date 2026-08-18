import type { InfrapadBlock } from "../api";
import { describe, expect, it } from "vitest";

import { blockContentToText, formatDate, prepareRevisions } from "../revisionHelpers";

// ---- helpers for building test blocks ----

function makeBlock(
  overrides: Partial<InfrapadBlock> & { type: string },
): InfrapadBlock {
  return {
    name: "docs/test-doc/blocks/1",
    blockNumber: 1,
    revisionNumber: 1,
    type: overrides.type,
    content: {},
    ...overrides,
  };
}

// ====================================================================
// blockContentToText
// ====================================================================

describe("blockContentToText", () => {
  describe("markdown blocks", () => {
    it("returns the raw text content", () => {
      const block = makeBlock({
        type: "markdown",
        content: { text: "# Hello\n\nSome **bold** text." },
      });
      expect(blockContentToText(block)).toBe("# Hello\n\nSome **bold** text.");
    });

    it("returns empty string when text field is missing", () => {
      const block = makeBlock({ type: "markdown", content: {} });
      expect(blockContentToText(block)).toBe("");
    });

    it("returns empty string when text is null", () => {
      const block = makeBlock({
        type: "markdown",
        content: { text: null },
      });
      expect(blockContentToText(block)).toBe("");
    });

    it("preserves multiline markdown with code blocks", () => {
      const md = [
        "## Findings",
        "",
        "```bash",
        "curl http://localhost:8080",
        "```",
        "",
        "- item 1",
        "- item 2",
      ].join("\n");
      const block = makeBlock({ type: "markdown", content: { text: md } });
      expect(blockContentToText(block)).toBe(md);
    });
  });

  describe("alerts_matcher blocks", () => {
    it("serializes to YAML with inline leaf arrays (flowLevel 3)", () => {
      const block = makeBlock({
        type: "alerts_matcher",
        content: {
          LabelsMatchers: [
            { endpoint: ["endpoint1"], name: ["MonitoredAppEndpointDown"] },
            { endpoint: ["endpoint2"], name: ["MonitoredAppEndpointDown"] },
          ],
          Since: "2026-08-17T13:38:49Z",
          Until: "2026-08-17T14:24:30Z",
        },
      });
      const result = blockContentToText(block);

      // Leaf arrays should be inline [val] style
      expect(result).toContain("[endpoint1]");
      expect(result).toContain("[endpoint2]");
      expect(result).toContain("[MonitoredAppEndpointDown]");

      // Top-level keys should be present
      expect(result).toContain("LabelsMatchers:");
      expect(result).toContain("Since:");
      expect(result).toContain("Until:");

      // Should not have trailing newline (trimEnd applied)
      expect(result).not.toMatch(/\n$/);
    });

    it("serializes alerts_matcher with Go zero time for Until", () => {
      const block = makeBlock({
        type: "alerts_matcher",
        content: {
          LabelsMatchers: [
            { endpoint: ["ep1"], name: ["SomeAlert"] },
          ],
          Since: "2026-08-17T13:38:49Z",
          Until: "0001-01-01T00:00:00Z",
        },
      });
      const result = blockContentToText(block);
      expect(result).toContain("Until:");
      expect(result).toContain("0001-01-01T00:00:00Z");
    });

    it("handles empty LabelsMatchers array", () => {
      const block = makeBlock({
        type: "alerts_matcher",
        content: {
          LabelsMatchers: [],
          Since: "2026-08-17T13:38:49Z",
        },
      });
      const result = blockContentToText(block);
      expect(result).toContain("LabelsMatchers: []");
      expect(result).toContain("Since:");
    });
  });

  describe("unknown / generic block types", () => {
    it("serializes unknown types to YAML", () => {
      const block = makeBlock({
        type: "custom_type",
        content: { key: "value", nested: { a: 1 } },
      });
      const result = blockContentToText(block);
      expect(result).toContain("key: value");
      expect(result).toContain("nested:");
      expect(result).toContain("a: 1");
    });

    it("serializes empty content to YAML", () => {
      const block = makeBlock({ type: "some_type", content: {} });
      const result = blockContentToText(block);
      expect(result).toBe("{}");
    });
  });
});

// ====================================================================
// formatDate
// ====================================================================

describe("formatDate", () => {
  it("returns an em-dash for undefined input", () => {
    expect(formatDate(undefined)).toBe("—");
  });

  it("returns an em-dash for empty string input", () => {
    expect(formatDate("")).toBe("—");
  });

  it("returns a formatted date string for valid ISO input", () => {
    const result = formatDate("2026-08-17T13:38:49Z");
    // The exact format depends on locale, but it should contain year and
    // some recognisable date components
    expect(result).toContain("2026");
    // Should not be the fallback em-dash
    expect(result).not.toBe("—");
  });

  it("formats different ISO timestamps distinctly", () => {
    const a = formatDate("2026-01-01T00:00:00Z");
    const b = formatDate("2026-12-31T23:59:59Z");
    expect(a).not.toBe(b);
  });
});

// ====================================================================
// prepareRevisions
// ====================================================================

describe("prepareRevisions", () => {
  it("returns empty array when only one revision exists", () => {
    const result = prepareRevisions({
      blocks: [makeBlock({ revisionNumber: 1, type: "markdown" })],
    });
    expect(result).toEqual([]);
  });

  it("returns empty array when response has no blocks", () => {
    const result = prepareRevisions({ blocks: [] });
    expect(result).toEqual([]);
  });

  it("sorts revisions in ascending order by revisionNumber", () => {
    const result = prepareRevisions({
      blocks: [
        makeBlock({ revisionNumber: 3, type: "markdown" }),
        makeBlock({ revisionNumber: 1, type: "markdown" }),
        makeBlock({ revisionNumber: 2, type: "markdown" }),
      ],
    });
    expect(result).toHaveLength(3);
    expect(result.map((r) => r.revisionNumber)).toEqual([1, 2, 3]);
  });

  it("includes all revisions (including current) when more than one exists", () => {
    const result = prepareRevisions({
      blocks: [
        makeBlock({ revisionNumber: 1, type: "alerts_matcher" }),
        makeBlock({ revisionNumber: 2, type: "alerts_matcher" }),
      ],
    });
    expect(result).toHaveLength(2);
    expect(result[0].revisionNumber).toBe(1);
    expect(result[1].revisionNumber).toBe(2);
  });

  it("does not mutate the input array", () => {
    const original = [
      makeBlock({ revisionNumber: 2, type: "markdown" }),
      makeBlock({ revisionNumber: 1, type: "markdown" }),
    ];
    const copy = [...original];
    prepareRevisions({ blocks: original });
    // Original should remain in its unsorted order
    expect(original[0].revisionNumber).toBe(copy[0].revisionNumber);
    expect(original[1].revisionNumber).toBe(copy[1].revisionNumber);
  });
});
