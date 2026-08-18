import {
  Alert,
  Content,
  Label,
  Spinner,
} from "@patternfly/react-core";
import { useEffect, useState } from "react";

import type { InfrapadBlock } from "./api";
import { listBlockHistory } from "./api";
import { blockContentToText, formatDate, prepareRevisions } from "./revisionHelpers";

// Re-export pure helpers so existing imports from this module keep working.
export { blockContentToText, formatDate, prepareRevisions } from "./revisionHelpers";

// ---- Components ----

/** Render block content in its textual/YAML form (for revision history). */
function RevisionTextContent({ block }: { block: InfrapadBlock }) {
  const text = blockContentToText(block);
  return <pre className="infrapad-revision-text-content">{text}</pre>;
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
      {revisions.map((rev) => (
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
            <RevisionTextContent block={rev} />
          </div>
        </div>
      ))}
    </div>
  );
}
