import { formatDateTime, LOG_STATUS_META } from '../utils/logDisplay'

export default function LogCard({ log, showDrip = true }) {
  const meta = LOG_STATUS_META[log.status] ?? LOG_STATUS_META.PENDING

  return (
    <article className="liquid-glass group flex flex-col gap-3 rounded-[1.25rem] p-4 transition-transform duration-200 hover:-translate-y-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={[
              'inline-flex items-center rounded-full border px-2 py-0.5',
              'text-[0.65rem] font-semibold tracking-wide uppercase',
              meta.badge,
            ].join(' ')}
          >
            {meta.label}
          </span>
          <span className="text-xs text-foreground-muted">
            Step {log.stepOrder}
          </span>
          <span aria-hidden className="text-foreground-muted">
            ·
          </span>
          <span className="truncate text-xs text-foreground-muted">
            {log.templateName}
          </span>
        </div>

        <p className="mt-2 truncate text-sm font-semibold text-foreground">
          {log.mobile || '—'}
          <span className="mx-1.5 font-normal text-foreground-muted">·</span>
          <span className="font-medium text-foreground-secondary">
            {log.leadId || '—'}
          </span>
        </p>

        {showDrip && log.drip?.name ? (
          <p className="mt-1 truncate text-xs text-foreground-muted">
            {log.drip.name}
          </p>
        ) : null}

        {log.status === 'FAILED' && log.error ? (
          <p className="mt-1.5 line-clamp-1 text-xs text-danger-700">
            {log.error}
          </p>
        ) : null}
      </div>

      <div className="shrink-0 text-left sm:text-right">
        <p className="text-xs font-medium text-foreground-secondary">
          {formatDateTime(log.sentAt)}
        </p>
        {log.providerMessageId ? (
          <p className="mt-0.5 max-w-[12rem] truncate text-[11px] text-foreground-muted sm:ml-auto">
            {log.providerMessageId}
          </p>
        ) : null}
      </div>
    </article>
  )
}
