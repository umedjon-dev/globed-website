"use client";

import { Crown } from "lucide-react";

interface SubscriptionBadgeProps {
  isSubscribed: boolean;
}

export function SubscriptionBadge({ isSubscribed }: SubscriptionBadgeProps) {
  if (isSubscribed) {
    return (
      <span className="pro-badge">
        <Crown className="w-3.5 h-3.5" fill="currentColor" />
        PRO
      </span>
    );
  }
  return <span className="pill pill--sm">FREE</span>;
}
