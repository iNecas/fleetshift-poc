import {
  Alert,
  Content,
  Label,
  Spinner,
} from "@patternfly/react-core";
import { useEffect, useMemo, useState } from "react";

import type { InfrapadBlock } from "./api";
import { listBlockHistory } from "./api";
import { computeLineDiff, formatUnifiedDiff } from "./diffHelpers";
import type { UnifiedDiffLine } from "./diffHelpers";
import { blockContentToText, formatDate, prepareRevisions } from "./revisionHelpers";

// Re-export pure helpers so existing imports from this module keep working.
export { blockContentToText, formatDate, prepareRevisions } from "./revisionHelpers";

// ---- Components ----

/** Render block content in its textual/YAML form (for revision history). */
function RevisionTextContent({ block }: { block: InfrapadBlock }) {
  const text = blockContentToText(block);
  return <pre className="infrapad-revision-text-content">{text}</pre>;
}

/** Render a unified diff between two revisions with color-coded lines. */
function RevisionDiffContent({
  previous,
  current,
}: {
  previous: InfrapadBlock;
  current: InfrapadBlock;
}) {
  const diffLines = useMemo(() => {
    const oldText = blockContentToText(previous);
    const newText = blockContentToText(current);
    const diff = computeLineDiff(oldText, newText);
    return formatUnifiedDiff(diff);
  }, [previous, current]);

  return (
    <pre className="infrapad-revision-diff-content">
      {diffLines.map((line, i) => (
        <DiffLine key={i} line={line} />
      ))}
    </pre>
  );
}

/** Single line within a unified diff view. */
function DiffLine({ line }: { line: UnifiedDiffLine }) {
  const prefix =
    line.type === "added"
      ? "+"
      : line.type === "removed"
        ? "-"
        : line.type === "hunk-header"
          ? ""
          : " ";
  return (
    <span className={`infrapad-diff-line infrapad-diff-line--${line.type}`}>
      {prefix}{line.text}
    </span>
  );
}

/** Expandable revisions panel shown inside a block card. */
export default function BlockRevisionsPanel({
  docId,
  blockNumber,
}: {
  docId: string;
  blockNumber: number;
}) {
  const [revisions, setRevisions] = useState<InfrapadBlock[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    listBlockHistory(docId, blockNumber)
      .then((resp) => {
        if (!cancelled) {
          setRevisions(prepareRevisions(resp));
        }
      })
      .catch((err) => {
        if (!cancelled)
          setError(
            err instanceof Error ? err.message : "Failed to load history",
          );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [docId, blockNumber]);

  if (loading) {
    return (
      <div className="infrapad-revisions-loading">
        <Spinner size="md" /> Loading revisions…
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="danger" title={error} isInline isPlain />
    );
  }

  if (!revisions || revisions.length === 0) {
    return (
      <Content component="small" className="pf-v6-u-color-200">
        No previous revisions.
      </Content>
    );
  }

  return (
    <div className="infrapad-revisions-list">
      {revisions.map((rev, i) => (
        <div key={rev.revisionNumber} className="infrapad-revision-entry">
          <div className="infrapad-revision-header">
            <Label color="grey" isCompact>
              rev {rev.revisionNumber}
            </Label>
            <span className="infrapad-block-meta">
              {rev.createdAt && formatDate(rev.createdAt)}
              {rev.authorId && <> · {rev.authorId}</>}
            </span>
          </div>
          <div className="infrapad-revision-content">
            {i === 0 ? (
              <RevisionTextContent block={rev} />
            ) : (
              <RevisionDiffContent
                previous={revisions[i - 1]}
                current={rev}
              />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
