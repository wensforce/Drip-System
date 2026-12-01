import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getApiErrorMessages } from '../api/drips'
import { getDripLog } from '../api/dripLogs'
import { formatDateTime, LOG_STATUS_META } from '../utils/logDisplay'

const LogDetail = () => {
  const { id } = useParams()
  const [log, setLog] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  const loadLog = useCallback(async () => {
    if (!id) {
      setLog(null)
      setError(null)
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const data = await getDripLog(id)
      setLog(data ?? null)
    } catch (err) {
      setLog(null)
      setError(err)
    } finally {
      setIsLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadLog()
  }, [loadLog])

  if (isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 sm:gap-5">
        <div className="liquid-glass h-11 animate-pulse rounded-full" />
        <div className="liquid-glass h-48 animate-pulse rounded-[1.75rem]" />
        <div className="liquid-glass h-40 animate-pulse rounded-[1.5rem]" />
        <div className="liquid-glass h-56 animate-pulse rounded-[1.5rem]" />
      </div>
    )
  }

  if (error || !log) {
    const status = error?.response?.status
    const isNotFound = status === 404 || (!error && !log)
    const message = isNotFound
      ? 'Log not found'
      : getApiErrorMessages(error)[0] || 'Failed to load log'

    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <div className="liquid-glass rounded-[1.5rem] px-6 py-10">
          <p className="text-base font-semibold text-foreground">{message}</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            {!isNotFound ? (
              <button
                type="button"
                onClick={loadLog}
                className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover"
              >
                Try again
              </button>
            ) : null}
            <Link
              to="/logs"
              className="inline-flex text-sm font-medium text-primary hover:text-primary-hover"
            >
              Back to logs
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const meta = LOG_STATUS_META[log.status] ?? LOG_STATUS_META.PENDING
  const payload = log.requestPayload

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 sm:gap-5">
      <div className="liquid-glass flex items-center justify-between gap-3 rounded-full px-2 py-2 pl-3 sm:px-2.5">
        <Link
          to="/logs"
          className="inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-sm font-medium text-foreground-secondary transition-colors hover:bg-white/50 hover:text-foreground"
        >
          <ChevronLeftIcon className="size-4" />
          Back
        </Link>

        {log.dripId ? (
          <Link
            to={`/drips/${log.dripId}`}
            className="inline-flex h-9 items-center rounded-full px-3.5 text-sm font-semibold text-foreground-secondary transition-colors hover:bg-white/55 hover:text-foreground"
          >
            View drip
          </Link>
        ) : null}
      </div>

      <section className="liquid-glass rounded-[1.75rem] p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={[
              'inline-flex items-center rounded-full border px-2.5 py-1',
              'text-[0.65rem] font-semibold tracking-wide uppercase',
              meta.badge,
            ].join(' ')}
          >
            {meta.label}
          </span>
          <span className="text-xs text-foreground-muted">Log #{log.id}</span>
        </div>

        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {log.templateName || 'Untitled template'}
        </h1>
        <p className="mt-2 text-sm text-foreground-secondary">
          Sent {formatDateTime(log.sentAt)}
          {log.timezone ? (
            <>
              <span className="mx-1.5 text-foreground-muted">·</span>
              {log.timezone}
            </>
          ) : null}
        </p>

        {log.status === 'FAILED' && log.error ? (
          <div className="mt-4 rounded-2xl border border-border-danger bg-danger-muted/40 px-4 py-3 text-sm text-danger-700">
            {log.error}
          </div>
        ) : null}
      </section>

      <DetailSection title="Recipient">
        <DetailRow label="Lead ID" value={log.leadId} />
        <DetailRow label="Mobile" value={log.mobile} />
      </DetailSection>

      <DetailSection title="Step">
        <DetailRow label="Step order" value={log.stepOrder} />
        <DetailRow
          label="Step type"
          value={log.step?.type === 'delayed' ? 'After previous' : 'Fixed day'}
        />
        <DetailRow
          label="Template"
          value={log.step?.templateName || log.templateName}
        />
        {log.drip?.name ? (
          <DetailRow
            label="Drip"
            value={
              <Link
                to={`/drips/${log.dripId}`}
                className="font-medium text-primary hover:text-primary-hover"
              >
                {log.drip.name}
              </Link>
            }
          />
        ) : null}
      </DetailSection>

      <DetailSection title="Delivery">
        <DetailRow label="Provider message ID" value={log.providerMessageId} />
        <DetailRow label="Next step" value={log.nextStepOrder} />
        <DetailRow
          label="Next run at"
          value={log.nextRunAt ? formatDateTime(log.nextRunAt) : null}
        />
      </DetailSection>

      {payload != null ? (
        <DetailSection title="Request payload">
          <pre
            className="
              overflow-x-auto rounded-2xl border border-border bg-background-elevated/70
              p-3.5 text-xs leading-relaxed text-foreground-secondary
            "
          >
            {typeof payload === 'string'
              ? payload
              : JSON.stringify(payload, null, 2)}
          </pre>
        </DetailSection>
      ) : null}
    </div>
  )
}

function DetailSection({ title, children }) {
  return (
    <section className="liquid-glass rounded-[1.5rem] p-4 sm:p-5">
      <h2 className="font-display text-base font-semibold text-foreground">
        {title}
      </h2>
      <dl className="mt-3 flex flex-col gap-3">{children}</dl>
    </section>
  )
}

function DetailRow({ label, value }) {
  const empty =
    value == null || value === '' || (typeof value === 'string' && !value.trim())

  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
      <dt className="text-xs font-medium tracking-wide text-foreground-muted uppercase">
        {label}
      </dt>
      <dd className="min-w-0 break-words text-sm text-foreground sm:text-right">
        {empty ? '—' : value}
      </dd>
    </div>
  )
}

function ChevronLeftIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M15 6l-6 6 6 6" />
    </svg>
  )
}

export default LogDetail
