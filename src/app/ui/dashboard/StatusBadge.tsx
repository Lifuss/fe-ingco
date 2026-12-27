import clsx from 'clsx';
import type { ReactNode } from 'react';

export type StatusBadgeVariant =
  | 'neutral'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'amber'
  | 'purple'
  | 'cyan'
  | 'indigo';

export interface StatusBadgeProps {
  children: ReactNode;
  variant?: StatusBadgeVariant;
  size?: 'sm' | 'md';
  icon?: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<StatusBadgeVariant, string> = {
  neutral: 'bg-neutral-100 text-neutral-600 ring-neutral-500/20',
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  warning: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  danger: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  info: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  purple: 'bg-purple-50 text-purple-700 ring-purple-600/20',
  cyan: 'bg-cyan-50 text-cyan-700 ring-cyan-600/20',
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
};

const SIZE_CLASSES: Record<'sm' | 'md', string> = {
  sm: 'px-2.5 py-0.5 text-[11px]',
  md: 'px-3 py-1 text-xs',
};

export default function StatusBadge({
  children,
  variant = 'neutral',
  size = 'sm',
  icon,
  className,
}: StatusBadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full font-semibold whitespace-nowrap ring-1 ring-inset',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}
