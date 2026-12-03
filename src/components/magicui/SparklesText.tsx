"use client";

import type { ReactNode } from "react";

export function SparklesText({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <span className={`text-[var(--accent-text)] ${className}`}>{children}</span>;
}
