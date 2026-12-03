"use client";

import { BadgeCheck, Ban, Crown, MoreHorizontal, Search, ShieldOff, UserCheck, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { RequirePerm } from "@/components/admin/AdminShell";
import { Avatar, EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { ConfirmDialog, Pagination } from "@/components/ui/dialogs";
import { Select, type SelectOption } from "@/components/ui/select";
import { useAuth } from "@/context/AuthContext";
import { useGamification } from "@/context/GamificationContext";
import { useT } from "@/i18n";
import { adminApi } from "@/lib/api";
import { errorText, useApi } from "@/lib/hooks";
import type { AdminUser, AdminUserListParams, UserRole } from "@/types/api";

const PAGE_SIZE = 20;
const ROLES: UserRole[] = ["student", "moderator", "content_manager", "super_admin"];

type Pending =
  | { kind: "role"; user: AdminUser; role: UserRole }
  | { kind: "ban" | "unban" | "verify" | "unverify" | "revoke"; user: AdminUser }
  | { kind: "grant"; user: AdminUser };

function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

function RowMenu({ user, onAction, isSelf }: { user: AdminUser; onAction: (p: Pending) => void; isSelf: boolean }) {
  const { t } = useT();
  const u = t.adm.users;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const act = (p: Pending) => {
    setOpen(false);
    onAction(p);
  };
  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        className="btn-chunky btn-chunky--ghost btn-chunky--icon btn-chunky--sm"
        aria-label={u.more}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <MoreHorizontal strokeWidth={1.9} />
      </button>
      {open && (
        <div className="menu absolute right-0 top-[calc(100%+4px)] z-30 text-left" role="menu">
          {user.is_verified_student ? (
            <button type="button" role="menuitem" className="menu__item" onClick={() => act({ kind: "unverify", user })}>
              <ShieldOff /> {u.unverify}
            </button>
          ) : (
            <button type="button" role="menuitem" className="menu__item" onClick={() => act({ kind: "verify", user })}>
              <BadgeCheck /> {u.verify}
            </button>
          )}
          {user.is_subscribed ? (
            <button type="button" role="menuitem" className="menu__item" onClick={() => act({ kind: "revoke", user })}>
              <X /> {u.revokePro}
            </button>
          ) : (
            <button type="button" role="menuitem" className="menu__item" onClick={() => act({ kind: "grant", user })}>
              <Crown /> {u.grantPro}
            </button>
          )}
          {!isSelf && <div className="menu__sep" />}
          {!isSelf &&
            (user.is_active ? (
              <button type="button" role="menuitem" className="menu__item menu__item--danger" onClick={() => act({ kind: "ban", user })}>
                <Ban /> {u.ban}
              </button>
            ) : (
              <button type="button" role="menuitem" className="menu__item" onClick={() => act({ kind: "unban", user })}>
                <UserCheck /> {u.unban}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

function UsersTable() {
  const { t, f, formatDate, formatNumber } = useT();
  const u = t.adm.users;
  const { profile } = useAuth();
  const { toast } = useGamification();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<AdminUserListParams["role"]>("");
  const [tier, setTier] = useState<AdminUserListParams["tier"]>("");
  const [active, setActive] = useState<AdminUserListParams["is_active"]>("");
  const [verified, setVerified] = useState<AdminUserListParams["verified"]>("");
  const [ordering, setOrdering] = useState("-date_joined");
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState<Pending | null>(null);
  const [months, setMonths] = useState<string>("1");
  const q = useDebounced(search.trim());
  const params: AdminUserListParams = { search: q, role, tier, is_active: active, verified, ordering, page, page_size: PAGE_SIZE };
  const list = useApi(() => adminApi.users(params), `admin-users-${JSON.stringify(params)}`);

  // back to page 1 whenever a filter changes
  const setFilter = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setPage(1);
  };

  const roleOptions: SelectOption<UserRole>[] = ROLES.map((r) => ({ value: r, label: t.roles[r] ?? r }));
  const replaceRow = (row: AdminUser) => list.mutate((d) => (d ? { ...d, results: d.results.map((x) => (x.id === row.id ? row : x)) } : d));

  const run = async (p: Pending, text: string) => {
    try {
      let row: AdminUser;
      let msg: string;
      switch (p.kind) {
        case "role":
          row = await adminApi.updateUser(p.user.id, { role: p.role });
          msg = u.roleChanged;
          break;
        case "ban":
          row = await adminApi.updateUser(p.user.id, { is_active: false });
          msg = u.bannedOk;
          break;
        case "unban":
          row = await adminApi.updateUser(p.user.id, { is_active: true });
          msg = u.unbannedOk;
          break;
        case "verify":
          row = await adminApi.updateUser(p.user.id, { is_verified_student: true });
          msg = u.verifiedOk;
          break;
        case "unverify":
          row = await adminApi.updateUser(p.user.id, { is_verified_student: false });
          msg = u.unverifiedOk;
          break;
        case "grant": {
          const m = months.trim() ? Math.min(36, Math.max(1, Number(months))) : null;
          row = await adminApi.grantPro(p.user.id, m, text);
          msg = u.proGranted;
          break;
        }
        case "revoke":
          row = await adminApi.revokePro(p.user.id);
          msg = u.proRevoked;
          break;
      }
      replaceRow(row);
      toast("success", msg);
      setPending(null);
    } catch (err) {
      toast("error", errorText(err, t.common.errorGeneric));
      throw err;
    }
  };

  const nameOf = (x: AdminUser) => x.display_name || x.email;
  const dialog = (() => {
    if (!pending) return null;
    const name = nameOf(pending.user);
    switch (pending.kind) {
      case "role":
        return { title: f(u.confirmRole, { name, role: t.roles[pending.role] ?? pending.role }), danger: pending.role === "student" };
      case "ban":
        return { title: f(u.confirmBan, { name }), danger: true, confirm: u.ban };
      case "unban":
        return { title: f(u.confirmUnban, { name }), confirm: u.unban };
      case "verify":
        return { title: `${u.verify}: ${name}?`, confirm: u.verify };
      case "unverify":
        return { title: `${u.unverify}: ${name}?`, danger: true, confirm: u.unverify };
      case "revoke":
        return { title: f(u.confirmRevoke, { name }), danger: true, confirm: u.revokePro };
      case "grant":
        return { title: `${u.grantPro}: ${name}`, confirm: u.grantPro };
    }
  })();

  const sortable = (key: string, label: string) => {
    const state = ordering === key ? "ascending" : ordering === `-${key}` ? "descending" : "none";
    return (
      <th
        aria-sort={state}
        tabIndex={0}
        onClick={() => setFilter(setOrdering)(ordering === `-${key}` ? key : `-${key}`)}
        onKeyDown={(e) => e.key === "Enter" && setFilter(setOrdering)(ordering === `-${key}` ? key : `-${key}`)}
      >
        {label}
      </th>
    );
  };

  return (
    <section className="card min-w-0 overflow-hidden">
      <div className="table-toolbar">
        <div className="combobox flex-1 min-w-[200px] !max-w-[360px]">
          <Search aria-hidden="true" />
          <input
            className="combobox__input"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={u.search}
            aria-label={u.search}
          />
        </div>
        <div className="w-[170px] max-sm:w-[calc(50%-4px)]">
          <Select<string>
            size="sm"
            aria-label={u.role}
            value={role ?? ""}
            onChange={(v) => setFilter(setRole)(v as AdminUserListParams["role"])}
            options={[{ value: "", label: u.anyRole }, ...roleOptions]}
          />
        </div>
        <div className="w-[140px] max-sm:w-[calc(50%-4px)]">
          <Select<string>
            size="sm"
            aria-label={u.plan}
            value={tier ?? ""}
            onChange={(v) => setFilter(setTier)(v as AdminUserListParams["tier"])}
            options={[
              { value: "", label: u.anyPlan },
              { value: "pro", label: u.pro },
              { value: "free", label: u.free },
            ]}
          />
        </div>
        <div className="w-[150px] max-sm:w-[calc(50%-4px)]">
          <Select<string>
            size="sm"
            aria-label={u.status}
            value={active ?? ""}
            onChange={(v) => setFilter(setActive)(v as AdminUserListParams["is_active"])}
            options={[
              { value: "", label: u.anyStatus },
              { value: "true", label: u.active },
              { value: "false", label: u.banned },
            ]}
          />
        </div>
        <div className="w-[160px] max-sm:w-[calc(50%-4px)]">
          <Select<string>
            size="sm"
            aria-label={u.verification}
            value={verified ?? ""}
            onChange={(v) => setFilter(setVerified)(v as AdminUserListParams["verified"])}
            options={[
              { value: "", label: u.anyVerification },
              { value: "true", label: u.verifiedYes },
              { value: "false", label: u.verifiedNo },
            ]}
          />
        </div>
      </div>

      {list.error && !list.data ? (
        <ErrorState message={errorText(list.error, t.common.errorGeneric)} onRetry={list.reload} />
      ) : (
        <div className="table-wrap" aria-busy={list.loading}>
          <table className="table">
            <thead>
              <tr>
                {sortable("email", u.colUser)}
                <th>{u.colRole}</th>
                <th>{u.colStatus}</th>
                <th>{u.colPlan}</th>
                <th className="num">{u.colXp}</th>
                {sortable("date_joined", u.colJoined)}
                <th className="table__actions">
                  <span className="sr-only">{u.colActions}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {!list.data &&
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={7}>
                      <Skeleton text className="w-full" />
                    </td>
                  </tr>
                ))}
              {list.data?.results.map((x) => {
                const self = x.id === profile?.id;
                return (
                  <tr key={x.id} className={list.loading ? "opacity-60" : undefined}>
                    <td>
                      <div className="table__user">
                        <Avatar name={nameOf(x)} size="sm" src={x.avatar_url} />
                        <div className="min-w-0">
                          <Link href={`/u/${x.handle}`} className="block font-semibold truncate-1 max-w-[240px]">
                            {nameOf(x)}
                            {self && <span className="t-caption"> · {u.you}</span>}
                          </Link>
                          <span className="block t-caption truncate-1 max-w-[240px]">{x.email}</span>
                        </div>
                      </div>
                    </td>
                    <td className="min-w-[170px]">
                      <Select<UserRole>
                        size="sm"
                        aria-label={`${u.colRole}: ${nameOf(x)}`}
                        value={x.role}
                        disabled={self}
                        options={roleOptions}
                        onChange={(r) => r !== x.role && setPending({ kind: "role", user: x, role: r })}
                      />
                    </td>
                    <td>
                      <span className={`status ${x.is_active ? "status--active" : "status--banned"}`}>
                        {x.is_active ? u.active : u.banned}
                      </span>
                      {x.is_verified_student && (
                        <span className="verified-badge ml-2" title={u.verifiedYes}>
                          <BadgeCheck className="w-3.5 h-3.5" aria-label={u.verifiedYes} />
                        </span>
                      )}
                    </td>
                    <td>
                      {x.is_subscribed ? (
                        <span className="grid gap-0.5">
                          <span className="pro-badge w-fit">PRO</span>
                          <span className="t-caption">
                            {x.subscription_expires_at ? f(u.until, { date: formatDate(x.subscription_expires_at) }) : u.forever}
                          </span>
                        </span>
                      ) : (
                        <span className="t-caption">{u.free}</span>
                      )}
                    </td>
                    <td className="num">{formatNumber(x.total_xp)}</td>
                    <td className="mono text-[12.5px] whitespace-nowrap">{formatDate(x.date_joined)}</td>
                    <td className="table__actions">
                      <RowMenu user={x} isSelf={self} onAction={setPending} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {list.data && list.data.results.length === 0 && <EmptyState title={u.empty} />}
        </div>
      )}
      {list.data && <Pagination page={page} pageSize={PAGE_SIZE} count={list.data.count} onPage={setPage} />}

      {pending && dialog && (
        <ConfirmDialog
          open
          title={dialog.title}
          danger={dialog.danger}
          confirmLabel={dialog.confirm}
          onClose={() => setPending(null)}
          onConfirm={(text) => run(pending, text)}
          input={pending.kind === "grant" ? { label: u.note, placeholder: u.notePh } : undefined}
        >
          {pending.kind === "grant" && (
            <label className="field">
              <span className="field-label">{u.months}</span>
              <input
                className="input"
                type="number"
                min={1}
                max={36}
                value={months}
                onChange={(e) => setMonths(e.target.value)}
                inputMode="numeric"
              />
              <span className="field-hint">{u.monthsHint}</span>
            </label>
          )}
        </ConfirmDialog>
      )}
    </section>
  );
}

export default function AdminUsersPage() {
  return (
    <RequirePerm perm="users.manage">
      <UsersTable />
    </RequirePerm>
  );
}
