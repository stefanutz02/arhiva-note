import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon, IconName } from './Icon';

export function PageSkeleton() {
  return (
    <div className="skeleton" aria-busy="true" aria-live="polite">
      <span className="sr-only">Se încarcă…</span>
      <div className="sk" style={{ height: 44, width: 280 }} />
      <div className="sk" style={{ height: 120 }} />
      <div className="grid cols-3">
        <div className="sk span-2" style={{ height: 260 }} />
        <div className="sk" style={{ height: 260 }} />
      </div>
    </div>
  );
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="back-link">
      <Icon name="arrowLeft" size={16} />
      {children}
    </Link>
  );
}

export function EmptyState({
  icon = 'sparkle',
  title,
  children,
  action,
}: {
  icon?: IconName;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon name={icon} size={22} />
      </div>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

type TipPayload = { value?: number | string; name?: string; payload?: Record<string, unknown> };

/** Recharts tooltip in the app's style. `format` renders the value. */
export function ChartTooltip({
  active,
  payload,
  label,
  format,
  labelFormat,
}: {
  active?: boolean;
  payload?: TipPayload[];
  label?: string | number;
  format?: (v: number | string, p?: TipPayload) => ReactNode;
  labelFormat?: (l: string | number) => ReactNode;
}) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div className="chart-tip">
      <div className="d">{labelFormat && label != null ? labelFormat(label) : label}</div>
      <div className="v">{format ? format(p.value ?? '', p) : p.value}</div>
    </div>
  );
}
