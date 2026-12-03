"use client";

import { useState } from "react";
import { RequirePerm } from "@/components/admin/AdminShell";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { Pagination } from "@/components/ui/dialogs";
import { Select } from "@/components/ui/select";
import { useT } from "@/i18n";
import { adminApi } from "@/lib/api";
import { errorText, useApi } from "@/lib/hooks";

const PAGE_SIZE = 30;
const ACTION_GROUPS = ["user.", "purchase.", "university.", "book.", "community."] as const;
const TYPES = ["user", "subscriptionpurchase", "university", "book", "tippost", "postreport", "studentverificationrequest"] as const;

function formatChanges(changes: Record<string, unknown>): string {
  return Object.entries(changes)
    .map(([k, v]) => {
      if (v && typeof v === "object" && "from" in (v as object) && "to" in (v as object)) {
        const c = v as { from: unknown; to: unknown };
        return `${k}: ${String(c.from)} → ${String(c.to)}`;
      }
      return `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`;
    })
    .join("; ");
}

function Audit() {
  const { t, formatDate } = useT();
  const a = t.adm.audit;
  const [action, setAction] = useState("");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const list = useApi(
    () => adminApi.auditLog({ action, target_type: type, page, page_size: PAGE_SIZE }),
    `admin-audit-${action}-${type}-${page}`
  );
  const groupLabel = (g: string) => a.groups[g.replace(".", "") as keyof typeof a.groups] ?? g;

  return (
    <section className="card min-w-0 overflow-hidden">
      <div className="table-toolbar">
        <div className="w-[200px] max-sm:w-[calc(50%-4px)]">
          <Select<string>
            size="sm"
            aria-label={a.action}
            value={action}
            onChange={(v) => {
              setAction(v);
              setPage(1);
            }}
            options={[{ value: "", label: a.anyAction }, ...ACTION_GROUPS.map((g) => ({ value: g, label: groupLabel(g) }))]}
          />
        </div>
        <div className="w-[200px] max-sm:w-[calc(50%-4px)]">
          <Select<string>
            size="sm"
            aria-label={a.type}
            value={type}
            onChange={(v) => {
              setType(v);
              setPage(1);
            }}
            options={[{ value: "", label: a.anyType }, ...TYPES.map((x) => ({ value: x, label: a.types[x] }))]}
          />
        </div>
      </div>
      {list.error && !list.data ? (
        <ErrorState message={errorText(list.error, t.common.errorGeneric)} onRetry={list.reload} />
      ) : (
        <div className="table-wrap">
          <table className="table table--compact">
            <thead>
              <tr>
                <th>{a.colTime}</th>
                <th>{a.colActor}</th>
                <th>{a.colAction}</th>
                <th>{a.colTarget}</th>
                <th>{a.colChanges}</th>
                <th>{a.colIp}</th>
              </tr>
            </thead>
            <tbody>
              {!list.data &&
                [0, 1, 2, 3].map((i) => (
                  <tr key={i}>
                    <td colSpan={6}>
                      <Skeleton text />
                    </td>
                  </tr>
                ))}
              {list.data?.results.map((e) => (
                <tr key={e.id}>
                  <td className="mono text-[12px] whitespace-nowrap">
                    {formatDate(e.created_at, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </td>
                  <td className="whitespace-nowrap">{e.actor?.email ?? "—"}</td>
                  <td>
                    <span className="pill pill--mono pill--sm">{e.action}</span>
                  </td>
                  <td className="min-w-[160px]">
                    <span className="t-caption block">{(a.types as Record<string, string>)[e.target_type] ?? e.target_type}</span>
                    <span className="block truncate-1 max-w-[240px]">{e.target_repr || e.target_id}</span>
                  </td>
                  <td className="text-[12.5px] min-w-[220px] max-w-[420px] [overflow-wrap:anywhere]">{formatChanges(e.changes) || "—"}</td>
                  <td className="mono text-[12px]">{e.ip_address ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.data && list.data.results.length === 0 && <EmptyState title={a.empty} />}
        </div>
      )}
      {list.data && <Pagination page={page} pageSize={PAGE_SIZE} count={list.data.count} onPage={setPage} />}
    </section>
  );
}

export default function AdminAuditPage() {
  return (
    <RequirePerm perm="audit.view">
      <Audit />
    </RequirePerm>
  );
}
