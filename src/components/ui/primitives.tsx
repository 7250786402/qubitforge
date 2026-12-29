"use client";

import React, { useState } from "react";
import { AlertCircle, Check, Copy, RefreshCw, Inbox } from "lucide-react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export const DARK_TOOLTIP_PROPS = {
  contentStyle: {
    backgroundColor: "#18181B",
    borderColor: "#27272A",
    borderRadius: "8px",
    fontSize: "12px",
    color: "#FFFFFF",
    boxShadow: "0 8px 24px rgba(24,24,27,0.18)",
  },
  itemStyle: { color: "#FCE7F3" },
  labelStyle: { color: "#A1A1AA", marginBottom: "2px" },
};

export function cn(...inputs: Array<string | undefined | null | false>) {
  return twMerge(clsx(inputs));
}

export function SectionHeader({
  title,
  description,
  badge,
  actions,
}: {
  title: string;
  description?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.025em] text-ink">{title}</h1>
          {badge}
        </div>
        {description && (
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-secondary max-w-2xl">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function Card({
  className,
  children,
  tinted = false,
}: {
  className?: string;
  children: React.ReactNode;
  tinted?: boolean;
}) {
  return (
    <div className={cn(tinted ? "qf-card-tinted" : "qf-card", "p-5", className)}>
      {children}
    </div>
  );
}

export function OriginBadge({
  origin,
  label,
}: {
  origin: "live" | "computed" | "simulation" | "unavailable" | "planned" | "confirmed";
  label?: string;
}) {
  const styles: Record<typeof origin, { cls: string; dot: string; defaultLabel: string }> = {
    live: {
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
      dot: "bg-emerald-500",
      defaultLabel: "Live QMS",
    },
    confirmed: {
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
      dot: "bg-emerald-500",
      defaultLabel: "Confirmed",
    },
    computed: {
      cls: "bg-brand-soft text-brand-deep border-brand-border",
      dot: "bg-brand",
      defaultLabel: "Computed Sample",
    },
    simulation: {
      cls: "bg-amber-50 text-amber-800 border-amber-200/90",
      dot: "bg-amber-500",
      defaultLabel: "LOCAL SIMULATION",
    },
    unavailable: {
      cls: "bg-zinc-100 text-zinc-600 border-zinc-200",
      dot: "bg-zinc-400",
      defaultLabel: "Data unavailable",
    },
    planned: {
      cls: "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200/80",
      dot: "bg-fuchsia-400",
      defaultLabel: "Planned (QMS v2+)",
    },
  };
  const cfg = styles[origin];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        cfg.cls
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", cfg.dot)} />
      {label ?? cfg.defaultLabel}
    </span>
  );
}

export function Sparkline({
  data,
  stroke = "#DB2777",
  className,
}: {
  data: number[];
  stroke?: string;
  className?: string;
}) {
  if (!data || data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const w = 96;
  const h = 24;
  const pts = data
    .map((val, idx) => {
      const x = (idx / (data.length - 1)) * w;
      const y = h - 3 - ((val - min) / span) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={cn("w-24 h-6 shrink-0", className)}
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

export function MetricCard({
  label,
  value,
  subvalue,
  source,
  timestamp,
  origin = "live",
  icon,
  sparkline,
}: {
  label: string;
  value: string;
  subvalue?: string;
  source?: string;
  timestamp?: string;
  origin?: "live" | "computed" | "simulation" | "unavailable";
  icon?: React.ReactNode;
  sparkline?: number[];
}) {
  return (
    <div className="qf-card p-4 sm:p-5 flex flex-col justify-between gap-3 hover:border-brand/45 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          {label}
        </span>
        {icon && (
          <div className="h-7 w-7 rounded-lg bg-brand-light border border-brand-border/90 flex items-center justify-center text-brand-deep shrink-0">
            {icon}
          </div>
        )}
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[24px] leading-none font-semibold tracking-[-0.025em] text-ink tabular-nums">
            {value}
          </div>
          {subvalue && <div className="mt-2 text-xs text-ink-secondary leading-snug">{subvalue}</div>}
        </div>
        {sparkline && sparkline.length >= 2 && <Sparkline data={sparkline} />}
      </div>
      {(source || timestamp) && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2.5 border-t border-brand-border/55">
          <OriginBadge origin={origin} label={source} />
          {timestamp && (
            <span className="text-[11px] text-ink-muted tabular-nums">{timestamp}</span>
          )}
        </div>
      )}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-lg bg-gradient-to-r from-brand-light via-brand-soft/60 to-brand-light",
        className
      )}
    />
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}) {
  const variants = {
    primary:
      "bg-brand-deep text-white shadow-[0_1px_2px_rgba(219,39,119,0.28),inset_0_1px_0_rgba(255,255,255,0.18)] hover:bg-brand-hover active:translate-y-[0.5px] border border-brand-hover/40",
    secondary:
      "bg-white text-ink border border-brand-border shadow-[0_1px_1px_rgba(24,24,27,0.02)] hover:bg-surface-tint hover:border-brand/40",
    ghost: "bg-transparent text-ink-secondary hover:text-ink hover:bg-surface-tint border border-transparent",
    danger: "bg-red-50 text-red-700 border border-red-200 hover:bg-red-100",
  };
  const sizes = {
    sm: "px-2.5 py-1.5 text-xs rounded-lg gap-1.5",
    md: "px-3.5 py-2 text-sm rounded-lg gap-2",
    lg: "px-5 py-2.5 text-sm rounded-xl gap-2",
  };
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function ErrorState({
  title = "Unable to load live data",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="qf-card border-red-200 bg-red-50/40 p-6 flex flex-col items-center text-center gap-3">
      <div className="h-10 w-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
        <AlertCircle className="h-5 w-5" />
      </div>
      <div>
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <p className="mt-1 text-xs text-ink-secondary max-w-md">{message}</p>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" />
          Try again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="qf-card-tinted p-8 flex flex-col items-center text-center gap-3">
      <div className="h-11 w-11 rounded-xl bg-brand-soft border border-brand-border text-brand-deep flex items-center justify-center">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <div>
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <p className="mt-1 text-xs text-ink-secondary max-w-md">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <button
      type="button"
      onClick={onCopy}
      title={label}
      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary hover:text-brand-deep hover:bg-brand-soft transition-colors"
    >
      {copied ? <Check className="h-3 w-3 text-status-success" /> : <Copy className="h-3 w-3" />}
      {copied ? "Copied" : label}
    </button>
  );
}
