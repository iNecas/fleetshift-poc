import { PluginLink } from "@fleetshift/common";
import {
  Alert,
  Bullseye,
  Button,
  Content,
  EmptyState,
  EmptyStateBody,
  Label,
  PageSection,
  Spinner,
  Title,
  Tooltip,
} from "@patternfly/react-core";
import { SyncAltIcon } from "@patternfly/react-icons";
import {
  DataView,
  DataViewState,
} from "@patternfly/react-data-view/dist/dynamic/DataView";
import {
  DataViewTable,
  type DataViewTh,
  type DataViewTr,
} from "@patternfly/react-data-view/dist/dynamic/DataViewTable";
import { DataViewToolbar } from "@patternfly/react-data-view/dist/dynamic/DataViewToolbar";
import { useCallback, useEffect, useMemo, useState } from "react";

import { type InfrapadDoc, listDocs } from "./api";

const columns: DataViewTh[] = ["Title", "Status", "Namespace", "Created"];

function formatDate(iso?: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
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
    default:
      return "blue";
  }
}

const InfrapadDocsPage = () => {
  const [docs, setDocs] = useState<InfrapadDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDocs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await listDocs();
      setDocs(resp.docs ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to fetch documents",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDocs();
  }, [fetchDocs]);

  const rows: DataViewTr[] = useMemo(
    () =>
      docs.map((doc) => {
        // Extract doc ID from resource name "docs/{id}"
        const docId = doc.name.replace(/^docs\//, "");
        return [
          <PluginLink
            key="title"
            scope="infrapad-plugin"
            module="InfrapadDocsModule"
            to={docId}
          >
            <strong>{doc.title}</strong>
          </PluginLink>,
          <Label key="status" color={statusColor(doc.status)} isCompact>
            {doc.status}
          </Label>,
          doc.namespace || "—",
          formatDate(doc.createdAt),
        ];
      }),
    [docs],
  );

  if (loading) {
    return (
      <Bullseye>
        <Spinner />
      </Bullseye>
    );
  }

  return (
    <PageSection>
      <Title headingLevel="h1" className="pf-v6-u-mb-md">
        Infrapad
      </Title>
      <Content component="p" className="pf-v6-u-mb-lg">
        Infrastructure documentation managed by Infrapad.
      </Content>

      {error && (
        <Alert
          variant="warning"
          title={error}
          isInline
          className="pf-v6-u-mb-md"
          actionClose={
            <Button variant="plain" onClick={fetchDocs}>
              Retry
            </Button>
          }
        />
      )}

      {!error && docs.length === 0 ? (
        <EmptyState titleText="No documents" headingLevel="h2">
          <EmptyStateBody>
            No infrastructure documents found. Create one via the Infrapad CLI.
          </EmptyStateBody>
          <Button variant="primary" onClick={fetchDocs}>
            Refresh
          </Button>
        </EmptyState>
      ) : (
        <DataView
          activeState={rows.length === 0 ? DataViewState.empty : undefined}
        >
          <DataViewToolbar
            actions={
              <Tooltip content="Refresh documents">
                <Button
                  variant="plain"
                  aria-label="Refresh documents"
                  onClick={fetchDocs}
                >
                  <SyncAltIcon />
                </Button>
              </Tooltip>
            }
          />
          <DataViewTable
            aria-label="Infrapad documents"
            columns={columns}
            rows={rows}
          />
        </DataView>
      )}
    </PageSection>
  );
};

export default InfrapadDocsPage;
