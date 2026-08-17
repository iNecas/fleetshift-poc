import "./InfrapadDocDetailPage.css";

import { PluginLink } from "@fleetshift/common";
import {
  Alert,
  Breadcrumb,
  BreadcrumbItem,
  Bullseye,
  Button,
  Card,
  CardBody,
  CardHeader,
  Content,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  EmptyState,
  EmptyStateBody,
  EmptyStateFooter,
  Label,
  PageSection,
  Spinner,
  Title,
} from "@patternfly/react-core";
import DOMPurify from "dompurify";
import { marked } from "marked";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";

import type { InfrapadBlock, InfrapadDoc } from "./api";
import { getDoc, listBlockHistory } from "./api";

// ---- Helpers ----

function formatDate(iso?: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusColor(
  status: string,
): "blue" | "green" | "grey" | "orange" | "red" {
  switch (status) {
    case "active":
      return "green";
    case "archived":
      return "grey";
    case "published":
      return "green";
    case "progressing":
      return "blue";
    case "deleted":
      return "red";
    default:
      return "blue";
  }
}

function blockTypeLabel(type: string): string {
  switch (type) {
    case "markdown":
      return "Markdown";
    case "alerts_matcher":
      return "Alert Matcher";
    default:
      return type;
  }
}

// ---- Block renderers ----

/** Render markdown content as sanitized HTML. */
function MarkdownBlockContent({ text }: { text: string }) {
  const html = DOMPurify.sanitize(marked.parse(text) as string);
  return (
    <div
      className="infrapad-markdown-content"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/** Render an alerts_matcher block as structured data. */
function AlertsMatcherBlockContent({
  content,
}: {
  content: Record<string, unknown>;
}) {
  const matchers = content.LabelsMatchers as
    Array<Record<string, string[]>> | undefined;
  const since = content.Since as string | undefined;
  const until = content.Until as string | undefined;
  // "0001-01-01T00:00:00Z" is the Go zero time — treat as "ongoing"
  const isOngoing = !until || until.startsWith("0001-01-01");

  return (
    <DescriptionList isHorizontal isCompact>
      {matchers && matchers.length > 0 && (
        <DescriptionListGroup>
          <DescriptionListTerm>Matchers</DescriptionListTerm>
          <DescriptionListDescription>
            <div className="infrapad-alert-matchers">
              {matchers.map((m, i) => {
                const parts = Object.entries(m)
                  .map(([k, v]) => `${k}=${Array.isArray(v) ? v.join(",") : v}`)
                  .join(", ");
                return (
                  <Label
                    key={i}
                    color="blue"
                    isCompact
                    className="pf-v6-u-mr-xs pf-v6-u-mb-xs"
                  >
                    {parts}
                  </Label>
                );
              })}
            </div>
          </DescriptionListDescription>
        </DescriptionListGroup>
      )}
      <DescriptionListGroup>
        <DescriptionListTerm>Since</DescriptionListTerm>
        <DescriptionListDescription>
          {since ? formatDate(since) : "—"}
        </DescriptionListDescription>
      </DescriptionListGroup>
      <DescriptionListGroup>
        <DescriptionListTerm>Until</DescriptionListTerm>
        <DescriptionListDescription>
          {isOngoing ? (
            <Label color="orange" isCompact>
              Ongoing
            </Label>
          ) : (
            formatDate(until)
          )}
        </DescriptionListDescription>
      </DescriptionListGroup>
    </DescriptionList>
  );
}

/** Fallback renderer for unknown block types — show content as formatted JSON. */
function GenericBlockContent({
  content,
}: {
  content: Record<string, unknown>;
}) {
  return (
    <pre className="infrapad-json-content">
      {JSON.stringify(content, null, 2)}
    </pre>
  );
}

/** Render a single block's content based on its type. */
function renderBlockContent(block: InfrapadBlock) {
  switch (block.type) {
    case "markdown":
      return (
        <MarkdownBlockContent text={(block.content.text as string) ?? ""} />
      );
    case "alerts_matcher":
      return <AlertsMatcherBlockContent content={block.content} />;
    default:
      return <GenericBlockContent content={block.content} />;
  }
}

/** Expandable revisions panel shown inside a block card. */
function BlockRevisionsPanel({
  docId,
  blockNumber,
  currentRevision,
}: {
  docId: string;
  blockNumber: number;
  currentRevision: number;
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
          // API returns oldest-first; reverse so newest is on top.
          // Exclude the current revision — we're already showing it.
          const past = resp.blocks
            .filter((b) => b.revisionNumber !== currentRevision)
            .sort((a, b) => b.revisionNumber - a.revisionNumber);
          setRevisions(past);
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
  }, [docId, blockNumber, currentRevision]);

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
            {renderBlockContent(rev)}
          </div>
        </div>
      ))}
    </div>
  );
}

function BlockCard({ block, docId }: { block: InfrapadBlock; docId: string }) {
  const [showRevisions, setShowRevisions] = useState(false);

  return (
    <Card isCompact className="infrapad-block-card">
      <CardHeader
        className="infrapad-block-header"
        actions={{
          actions: (
            <span className="infrapad-block-meta">
              <Button
                variant="link"
                isInline
                size="sm"
                className="infrapad-rev-toggle"
                onClick={() => setShowRevisions((prev) => !prev)}
              >
                rev {block.revisionNumber}
                {showRevisions ? " ▾" : " ▸"}
              </Button>
              {block.createdAt && <> · {formatDate(block.createdAt)}</>}
              {block.authorId && <> · {block.authorId}</>}
            </span>
          ),
          hasNoOffset: true,
        }}
      >
        <div className="infrapad-block-header-left">
          <Label color="purple" isCompact>
            {blockTypeLabel(block.type)}
          </Label>
          <Label color="orange" isCompact>
            {block.type === "alerts_matcher"
              ? "automation: Incident Detector"
              : "AI agent: investigator"}
          </Label>
        </div>
      </CardHeader>
      <CardBody>{renderBlockContent(block)}</CardBody>
      {showRevisions && (
        <CardBody className="infrapad-revisions-panel">
          <Title headingLevel="h4" size="md" className="pf-v6-u-mb-sm">
            Revision History
          </Title>
          <BlockRevisionsPanel
            docId={docId}
            blockNumber={block.blockNumber}
            currentRevision={block.revisionNumber}
          />
        </CardBody>
      )}
    </Card>
  );
}

// ---- Page ----

export default function InfrapadDocDetailPage() {
  const { docId } = useParams<{ docId: string }>();
  const [doc, setDoc] = useState<InfrapadDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDoc = useCallback(async () => {
    if (!docId) return;
    setLoading(true);
    setError(null);
    try {
      const resp = await getDoc(docId);
      setDoc(resp.doc);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch document");
    } finally {
      setLoading(false);
    }
  }, [docId]);

  useEffect(() => {
    fetchDoc();
  }, [fetchDoc]);

  if (loading) {
    return (
      <Bullseye>
        <Spinner />
      </Bullseye>
    );
  }

  if (error || !doc) {
    return (
      <PageSection>
        <EmptyState titleText={error ?? "Document not found"} headingLevel="h1">
          <EmptyStateBody>
            The requested document could not be loaded.
          </EmptyStateBody>
          <EmptyStateFooter>
            <PluginLink scope="infrapad-plugin" module="InfrapadDocsModule">
              Back to Documents
            </PluginLink>
          </EmptyStateFooter>
        </EmptyState>
      </PageSection>
    );
  }

  const blocks = doc.blocks ?? [];

  return (
    <PageSection>
      <Breadcrumb className="pf-v6-u-mb-md">
        <BreadcrumbItem
          render={({ className, ariaCurrent }) => (
            <PluginLink
              scope="infrapad-plugin"
              module="InfrapadDocsModule"
              className={className}
              aria-current={ariaCurrent}
            >
              Documents
            </PluginLink>
          )}
        />
        <BreadcrumbItem isActive>{doc.title}</BreadcrumbItem>
      </Breadcrumb>

      <div className="infrapad-doc-header">
        <Title headingLevel="h1">{doc.title}</Title>
        <div className="infrapad-doc-meta pf-v6-u-mt-sm">
          <Label color={statusColor(doc.status)} isCompact>
            {doc.status}
          </Label>
          {doc.namespace && (
            <Label color="blue" isCompact>
              {doc.namespace}
            </Label>
          )}
          <Content component="small">
            Created {formatDate(doc.createdAt)}
          </Content>
        </div>
      </div>

      {error && (
        <Alert
          variant="warning"
          title={error}
          isInline
          className="pf-v6-u-mb-md"
          actionClose={
            <Button variant="plain" onClick={fetchDoc}>
              Retry
            </Button>
          }
        />
      )}

      <div className="infrapad-blocks-list">
        {blocks.length === 0 ? (
          <EmptyState titleText="No blocks" headingLevel="h3">
            <EmptyStateBody>
              This document has no content blocks yet.
            </EmptyStateBody>
          </EmptyState>
        ) : (
          blocks.map((block) => (
            <BlockCard key={block.blockNumber} block={block} docId={docId!} />
          ))
        )}
      </div>
    </PageSection>
  );
}
