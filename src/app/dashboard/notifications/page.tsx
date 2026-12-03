"use client";

import { Bell } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { NotificationRow, notificationHref } from "@/components/notifications";
import { EmptyState, ErrorState, PageHeader, SkeletonList, Spinner, Switch } from "@/components/ui";
import { useGamification } from "@/context/GamificationContext";
import { useT } from "@/i18n";
import { gamificationApi } from "@/lib/api";
import { errorText, usePaginated } from "@/lib/hooks";
import type { AppNotification } from "@/types/api";

export default function NotificationsPage() {
  const { t } = useT();
  const router = useRouter();
  const { patchSummary, summary } = useGamification();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const list = usePaginated<AppNotification>((page) => gamificationApi.notifications({ page, unread: unreadOnly }), `notifs-${unreadOnly}`);

  const open = (n: AppNotification) => {
    if (!n.is_read)
      gamificationApi
        .readNotification(n.id)
        .then((r) => patchSummary((s) => ({ ...s, notifications_unread: r.unread_count })))
        .catch(() => {});
    router.push(notificationHref(n));
  };

  const readAll = () =>
    gamificationApi
      .readAllNotifications()
      .then(() => {
        list.update((items) => items.map((n) => ({ ...n, is_read: true })));
        patchSummary((s) => ({ ...s, notifications_unread: 0 }));
      })
      .catch(() => {});

  return (
    <>
      <PageHeader
        title={t.notifications.title}
        icon={Bell}
        actions={
          <>
            <label className="flex items-center gap-2 t-small font-semibold">
              <Switch checked={unreadOnly} onChange={setUnreadOnly} label={t.notifications.unreadOnly} />
              {t.notifications.unreadOnly}
            </label>
            <button type="button" className="btn-chunky btn-chunky--secondary btn-chunky--sm" onClick={() => void readAll()} disabled={!summary?.notifications_unread}>
              {t.hud.markAllRead}
            </button>
          </>
        }
      />
      {list.loading ? (
        <SkeletonList rows={4} height={72} />
      ) : list.error ? (
        <div className="card">
          <ErrorState message={errorText(list.error, t.common.errorGeneric)} onRetry={list.reload} />
        </div>
      ) : list.items.length === 0 ? (
        <div className="card">
          <EmptyState icon={Bell} title={t.notifications.empty} description={t.notifications.emptyDesc} />
        </div>
      ) : (
        <div className="card overflow-hidden max-w-[760px]">
          {list.items.map((n) => (
            <NotificationRow key={n.id} n={n} onOpen={open} />
          ))}
        </div>
      )}
      {list.hasMore && (
        <button type="button" className="btn-chunky btn-chunky--secondary w-fit" onClick={list.loadMore} disabled={list.loadingMore}>
          {list.loadingMore ? <Spinner /> : t.common.loadMore}
        </button>
      )}
    </>
  );
}
