/**
 * Pure helper functions for the block revision history panel.
 * Extracted from BlockRevisionsPanel so they can be unit-tested
 * without pulling in React / PatternFly.
 */
import jsYaml from "js-yaml";

import type { InfrapadBlock, ListBlockHistoryResponse } from "./api";

// ---- Date formatting ----

export function formatDate(iso?: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ---- Textual / YAML serialization for revision history ----
// Follows the block-content serialization rules from docs/markdown-design.md:
//   - markdown blocks → raw markdown text (no wrapper)
//   - structured types (alerts_matcher, etc.) → YAML code-fence

/**
 * Serialize a block's content to the textual format used in the infrapad
 * markdown representation.  This is used in the revision history view as
 * preparation for a future diff view.
 */
export function blockContentToText(block: InfrapadBlock): string {
  if (block.type === "markdown") {
    return (block.content.text as string) ?? "";
  }
  // Structured types: serialize content to YAML.
  // flowLevel: 3 keeps leaf arrays (e.g. label values) inline [val]
  // while expanding top-level structure for readability.
  return jsYaml.dump(block.content, { flowLevel: 3, lineWidth: -1 }).trimEnd();
}

/**
 * Sort block history responses into chronological order and filter out
 * single-revision blocks (no history to display).
 */
export function prepareRevisions(resp: ListBlockHistoryResponse): InfrapadBlock[] {
  // If only one revision exists (the current one), treat as no history.
  // Otherwise show all revisions (including current) in chronological order
  // to prepare for future diff support between consecutive revisions.
  const all = resp.blocks
    .slice()
    .sort((a, b) => a.revisionNumber - b.revisionNumber);
  return all.length <= 1 ? [] : all;
}
