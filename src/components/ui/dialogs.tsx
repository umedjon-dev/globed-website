"use client";

import { AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Modal, Spinner } from "@/components/ui";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

/** Confirmation dialog (alertdialog). `danger` styles the confirm button red. Optional text input (reason). */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  danger,
  onClose,
  onConfirm,
  input,
  children,
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  onClose: () => void;
  /** Receives the text of the optional input. Throwing keeps the dialog open. */
  onConfirm: (text: string) => Promise<void> | void;
  input?: { label: string; placeholder?: string; required?: boolean; maxLength?: number };
  children?: ReactNode;
}) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const blocked = Boolean(input?.required && !text.trim());
  return (
    <Modal open={open} onClose={() => !busy && onClose()} label={title} alert className={cn(danger && "modal--danger")}>
      <form
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (blocked) return;
          setBusy(true);
          try {
            await onConfirm(text.trim());
            setText("");
          } catch {
            /* caller shows the error */
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="modal__head !justify-start !mb-0">
          {danger && (
            <span className="modal__icon shrink-0">
              <AlertTriangle strokeWidth={1.9} aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="t-h3">{title}</h2>
            {description && <p className="t-small sec2 mt-1">{description}</p>}
          </div>
        </div>
        {children}
        {input && (
          <label className="field">
            <span className="field-label">{input.label}</span>
            <textarea
              className="textarea"
              rows={3}
              value={text}
              maxLength={input.maxLength ?? 255}
              placeholder={input.placeholder}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
        )}
        <div className="modal__foot !mt-1">
          <button type="button" className="btn-chunky btn-chunky--ghost" onClick={onClose} disabled={busy}>
            {t.common.cancel}
          </button>
          <button
            type="submit"
            className={cn("btn-chunky", danger ? "btn-chunky--danger" : "btn-chunky--primary")}
            disabled={busy || blocked}
            aria-busy={busy}
          >
            {busy && <Spinner />}
            {confirmLabel ?? t.ui.confirm.yes}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** Page-number pagination (DESIGN_SYSTEM §10). */
export function Pagination({
  page,
  pageSize,
  count,
  onPage,
}: {
  page: number;
  pageSize: number;
  count: number;
  onPage: (p: number) => void;
}) {
  const { t, f } = useT();
  const pages = Math.max(1, Math.ceil(count / pageSize));
  if (count === 0) return null;
  const nums: (number | "…")[] = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== "…") nums.push("…");
  }
  return (
    <nav className="pagination" aria-label={f(t.ui.pagination.page, { n: page, m: pages })}>
      <span className="mono">{f(t.ui.pagination.total, { n: count })}</span>
      <div className="pagination__pages">
        <button type="button" aria-label={t.ui.pagination.prev} disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft className="w-4 h-4 mx-auto" aria-hidden="true" />
        </button>
        {nums.map((n, i) =>
          n === "…" ? (
            <span key={`e${i}`} className="min-w-[24px] grid place-items-center" aria-hidden="true">
              …
            </span>
          ) : (
            <button key={n} type="button" aria-current={n === page ? "page" : undefined} onClick={() => onPage(n)}>
              {n}
            </button>
          )
        )}
        <button type="button" aria-label={t.ui.pagination.next} disabled={page >= pages} onClick={() => onPage(page + 1)}>
          <ChevronRight className="w-4 h-4 mx-auto" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
