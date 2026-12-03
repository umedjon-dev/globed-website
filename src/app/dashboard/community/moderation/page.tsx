"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { FullScreenLoader } from "@/components/ui";
import { useT } from "@/i18n";

/** Moderation moved to the admin panel (/admin/moderation); keep the old link working. */
export default function ModerationRedirect() {
  const router = useRouter();
  const { t } = useT();
  useEffect(() => {
    router.replace("/admin/moderation");
  }, [router]);
  return <FullScreenLoader label={t.adm.moved} />;
}
