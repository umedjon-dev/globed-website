"use client";

import { Check, Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { RequirePerm, useAdminOverview } from "@/components/admin/AdminShell";
import { EmptyState, ErrorState, Skeleton, Tabs } from "@/components/ui";
import { ConfirmDialog, Pagination } from "@/components/ui/dialogs";
import { useGamification } from "@/context/GamificationContext";
import { useT } from "@/i18n";
import { adminApi } from "@/lib/api";
import { errorText, useApi } from "@/lib/hooks";
import type { AdminPurchase, PurchaseStatus } from "@/types/api";

const PAGE_SIZE = 20;
const STATUS_CLASS: Record<PurchaseStatus, string> = {
  pending_payment: "status--pending",
  active: "status--active",
  expired: "",
  cancelled: "status--error",
};

function Purchases() {
  const { t, f, formatDate } = useT();
  const s = t.adm.subs;
  const { toast } = useGamification();
  const { reload: reloadOverview } = useAdminOverview();
  const [status, setStatus] = useState<PurchaseStatus>("pending_payment");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState<{ kind: "activate" | "reject"; p: AdminPurchase } | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);
  const list = useApi(
    () => adminApi.purchases({ status, search: q, page, page_size: PAGE_SIZE }),
    `admin-purchases-${status}-${q}-${page}`
  );

  const run = async (kind: "activate" | "reject", p: AdminPurchase, reason: string) => {
    try {
      if (kind === "activate") await adminApi.activatePurchase(p.id);
      else await adminApi.rejectPurchase(p.id, reason);
      toast("success", kind === "activate" ? s.activated : s.rejected);
      // the row leaves the current tab
      list.mutate((d) => (d ? { ...d, count: d.count - 1, results: d.results.filter((x) => x.id !== p.id) } : d));
      reloadOverview();
      setPending(null);
    } catch (err) {
      toast("error", errorText(err, t.common.errorGeneric));
      throw err;
    }
  };

  return (
    <section className="card min-w-0 overflow-hidden">
      <div className="px-3 pt-2">
        <Tabs<PurchaseStatus>
          value={status}
          label={t.adm.nav.subscriptions}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={(Object.keys(s.tabs) as PurchaseStatus[]).map((k) => ({ value: k, label: s.tabs[k] }))}
        />
      </div>
      <div className="table-toolbar">
        <div className="combobox flex-1 min-w-[200px] !max-w-[360px]">
          <Search aria-hidden="true" />
          <input
            className="combobox__input"
            type="search"
            value={search}
            placeholder={s.search}
            aria-label={s.search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>
      {list.error && !list.data ? (
        <ErrorState message={errorText(list.error, t.common.errorGeneric)} onRetry={list.reload} />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>{s.colUser}</th>
                <th>{s.colPlan}</th>
                <th className="num">{s.colAmount}</th>
                <th>{s.colRef}</th>
                <th>{s.colDate}</th>
                <th>{s.colStatus}</th>
                {status === "pending_payment" && <th className="table__actions" />}
              </tr>
            </thead>
            <tbody>
              {!list.data &&
                [0, 1, 2].map((i) => (
                  <tr key={i}>
                    <td colSpan={7}>
                      <Skeleton text />
                    </td>
                  </tr>
                ))}
              {list.data?.results.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="min-w-[180px]">
                      <Link href={`/u/${p.user.handle}`} className="font-semibold block truncate-1 max-w-[240px]">
                        {p.user.display_name || p.user.email}
                      </Link>
                      <span className="t-caption block truncate-1 max-w-[240px]">{p.user.email}</span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap">
                    <span className="pro-badge mr-2">PRO</span>
                    <span className="mono text-[12.5px]">{f(s.months, { n: p.months })}</span>
                  </td>
                  <td className="num">${p.price_usd}</td>
                  <td className="mono text-[12.5px]">{p.payment_reference || "—"}</td>
                  <td className="mono text-[12.5px] whitespace-nowrap">{formatDate(p.created_at)}</td>
                  <td>
                    <span className={`status ${STATUS_CLASS[p.status]}`}>{s.tabs[p.status]}</span>
                    {p.note && <span className="block t-caption max-w-[220px] truncate-1">{p.note}</span>}
                    {p.activated_by && <span className="block t-caption">{f(s.by, { who: p.activated_by })}</span>}
                  </td>
                  {status === "pending_payment" && (
                    <td className="table__actions">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          className="btn-chunky btn-chunky--primary btn-chunky--sm"
                          onClick={() => setPending({ kind: "activate", p })}
                        >
                          <Check /> {s.activate}
                        </button>
                        <button
                          type="button"
                          className="btn-chunky btn-chunky--danger-soft btn-chunky--sm"
                          onClick={() => setPending({ kind: "reject", p })}
                        >
                          <X /> {s.reject}
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {list.data && list.data.results.length === 0 && <EmptyState title={s.empty} />}
        </div>
      )}
      {list.data && <Pagination page={page} pageSize={PAGE_SIZE} count={list.data.count} onPage={setPage} />}
      {pending && (
        <ConfirmDialog
          open
          title={
            pending.kind === "activate"
              ? f(s.confirmActivate, { name: pending.p.user.display_name || pending.p.user.email })
              : `${s.reject}: ${pending.p.user.display_name || pending.p.user.email}`
          }
          danger={pending.kind === "reject"}
          confirmLabel={pending.kind === "activate" ? s.activate : s.reject}
          input={pending.kind === "reject" ? { label: s.reason, placeholder: s.reasonPh } : undefined}
          onClose={() => setPending(null)}
          onConfirm={(text) => run(pending.kind, pending.p, text)}
        />
      )}
    </section>
  );
}

export default function AdminSubscriptionsPage() {
  return (
    <RequirePerm perm="subscriptions.manage">
      <Purchases />
    </RequirePerm>
  );
}
