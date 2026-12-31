import type { ReactNode } from "react";
import { type BadgeTone, StatusBadge } from "@/components/ui/StatusBadge";

interface StatCardProps {
  label: string;
  value: string;
  helper?: string;
  badgeLabel?: string;
  badgeTone?: BadgeTone;
  icon?: ReactNode;
}

export function StatCard({
  label,
  value,
  helper,
  badgeLabel,
  badgeTone = "success",
  icon,
}: StatCardProps) {
  return (
    <article className="eco-card eco-card-interactive eco-animate-enter flex flex-col justify-between p-5">
      <div className="flex items-start justify-between gap-3">
        <p
          className="text-xs font-semibold uppercase tracking-wider"
          style={{ color: "var(--color-text-muted)" }}
        >
          {label}
        </p>
        {icon && (
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
            style={{
              backgroundColor: "var(--color-bg)",
              borderColor: "var(--color-border)",
              color: "var(--color-primary)",
            }}
          >
            {icon}
          </span>
        )}
      </div>

      <p className="font-mono-numeric mt-3 whitespace-nowrap text-xl font-bold tracking-tight xl:text-2xl">
        {value}
      </p>

      {(badgeLabel || helper) && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {badgeLabel && <StatusBadge label={badgeLabel} tone={badgeTone} />}
          {helper && (
            <span
              className="text-xs"
              style={{ color: "var(--color-text-muted)" }}
            >
              {helper}
            </span>
          )}
        </div>
      )}
    </article>
  );
}
