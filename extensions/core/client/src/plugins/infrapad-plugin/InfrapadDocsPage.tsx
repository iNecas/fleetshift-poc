import { Content, PageSection, Title } from "@patternfly/react-core";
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
import { useMemo } from "react";

interface InfrapadDoc {
  id: string;
  title: string;
  status: string;
  owner: string;
  updatedAt: string;
}

const MOCK_DOCS: InfrapadDoc[] = [
  {
    id: "doc-001",
    title: "Cluster Networking Overview",
    status: "Published",
    owner: "alice",
    updatedAt: "2026-08-10T14:30:00Z",
  },
  {
    id: "doc-002",
    title: "Storage Configuration Guide",
    status: "Draft",
    owner: "bob",
    updatedAt: "2026-08-12T09:15:00Z",
  },
  {
    id: "doc-003",
    title: "Monitoring Stack Setup",
    status: "Published",
    owner: "carol",
    updatedAt: "2026-08-05T11:00:00Z",
  },
  {
    id: "doc-004",
    title: "Security Hardening Checklist",
    status: "In Review",
    owner: "dave",
    updatedAt: "2026-08-15T16:45:00Z",
  },
  {
    id: "doc-005",
    title: "Disaster Recovery Runbook",
    status: "Draft",
    owner: "eve",
    updatedAt: "2026-08-14T08:20:00Z",
  },
];

const columns: DataViewTh[] = ["Title", "Status", "Owner", "Last Updated"];

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

const InfrapadDocsPage = () => {
  const rows: DataViewTr[] = useMemo(
    () =>
      MOCK_DOCS.map((doc) => [
        doc.title,
        doc.status,
        doc.owner,
        formatDate(doc.updatedAt),
      ]),
    [],
  );

  return (
    <PageSection>
      <Title headingLevel="h1" className="pf-v6-u-mb-md">
        Infrapad
      </Title>
      <Content component="p" className="pf-v6-u-mb-lg">
        Infrastructure documentation managed by Infrapad.
      </Content>
      <DataView activeState={rows.length === 0 ? DataViewState.empty : undefined}>
        <DataViewToolbar />
        <DataViewTable
          aria-label="Infrapad documents"
          columns={columns}
          rows={rows}
        />
      </DataView>
    </PageSection>
  );
};

export default InfrapadDocsPage;
