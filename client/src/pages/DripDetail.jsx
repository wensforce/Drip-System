import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  approveDrip,
  deleteDrip,
  disableDrip,
  enableDrip,
  getApiErrorMessages,
  getDrip,
  rejectDrip,
} from '../api/drips'
import { listDripLogsByDrip } from '../api/dripLogs'
import { useAuth } from '../auth/AuthContext'
import ConfirmModal from '../components/ConfirmModal'
import LogCard from '../components/LogCard'
import DripPreviewModal from '../components/drip-form/DripPreviewModal'
import {
  buildPreviewModel,
  dripToFormState,
  LEAD_STATUSES,
} from '../components/drip-form/dripFormUtils'

const STATUS_META = {
  PENDING: {
    badge: 'border-border-alert bg-alert-muted/90 text-alert-700',
    label: 'Pending',
  },
  APPROVED: {
    badge: 'border-border-success bg-success-muted/90 text-success-600',
    label: 'Approved',
  },
  DISABLED: {
    badge: 'border-border bg-secondary-muted/90 text-secondary-700',
    label: 'Disabled',
  },
  REJECTED: {
    badge: 'border-border-danger bg-danger-muted/90 text-danger-700',
    label: 'Rejected',
  },
}

const DripDetail = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [drip, setDrip] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [actionKey, setActionKey] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [logs, setLogs] = useState([])
  const [logsTotal, setLogsTotal] = useState(0)
  const [logsLoading, setLogsLoading] = useState(false)
  const [logsError, setLogsError] = useState(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewModel, setPreviewModel] = useState(null)

  const isAdmin = user?.role?.toLowerCase() === 'admin'
  const isBusy = Boolean(actionKey)

  const loadDrip = useCallback(async () => {
    if (!id) {
      setDrip(null)
      setError(null)
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const data = await getDrip(id)
      setDrip(data ?? null)
    } catch (err) {
      setDrip(null)
      setError(err)
    } finally {
      setIsLoading(false)
    }
  }, [id])

  const loadLogs = useCallback(async () => {
    if (!id) {
      setLogs([])
      setLogsTotal(0)
      setLogsError(null)
      return
    }

    setLogsLoading(true)
    setLogsError(null)

    try {
      const data = await listDripLogsByDrip(id, { page: 1 })
      setLogs(Array.isArray(data?.items) ? data.items.slice(0, 5) : [])
      setLogsTotal(data?.total ?? 0)
    } catch (err) {
      setLogs([])
      setLogsTotal(0)
      setLogsError(err)
    } finally {
      setLogsLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadDrip()
  }, [loadDrip])

  useEffect(() => {
    loadLogs()
  }, [loadLogs])

  const askConfirm = (config) => {
    if (isBusy) return
    setActionError(null)
    setConfirm(config)
  }

  const closeConfirm = () => {
    if (isBusy) return
    setConfirm(null)
  }

  const handleConfirm = async () => {
    if (!confirm || isBusy) return
    const { key, run, onSuccess } = confirm

    setActionKey(key)
    setActionError(null)
    try {
      const result = await run()
      setConfirm(null)
      if (onSuccess) {
        onSuccess(result)
      } else if (result) {
        setDrip(result)
      }
    } catch (err) {
      setActionError(getApiErrorMessages(err)[0] || 'Action failed')
      setConfirm(null)
    } finally {
      setActionKey(null)
    }
  }

  // Admin can delete any status; marketing only own PENDING
  const canDelete =
    Boolean(drip) &&
    (isAdmin ||
      (drip.status === 'PENDING' &&
        (drip.createdById === user?.id || drip.createdBy?.id === user?.id)))

  if (isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 sm:gap-5">
        <div className="liquid-glass h-11 animate-pulse rounded-full" />
        <div className="liquid-glass h-72 animate-pulse rounded-[1.75rem]" />
        <div className="liquid-glass h-28 animate-pulse rounded-[1.5rem]" />
        <div className="liquid-glass h-28 animate-pulse rounded-[1.5rem]" />
      </div>
    )
  }

  if (error || !drip) {
    const status = error?.response?.status
    const isNotFound = status === 404 || (!error && !drip)
    const message = isNotFound
      ? 'Drip not found'
      : getApiErrorMessages(error)[0] || 'Failed to load drip'

    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <div className="liquid-glass rounded-[1.5rem] px-6 py-10">
          <p className="text-base font-semibold text-foreground">{message}</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            {!isNotFound ? (
              <button
                type="button"
                onClick={loadDrip}
                className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover"
              >
                Try again
              </button>
            ) : null}
            <Link
              to="/drips"
              className="inline-flex text-sm font-medium text-primary hover:text-primary-hover"
            >
              Back to drips
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const meta = STATUS_META[drip.status] ?? STATUS_META.DISABLED
  const steps = [...(drip.steps ?? [])].sort(
    (a, b) => (a.stepOrder ?? 0) - (b.stepOrder ?? 0),
  )
  const days = groupStepsByDay(steps)
  const templateCount = steps.length

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-2xl flex-col gap-4 sm:gap-5">
      {/* Top bar — stacks on mobile (pill shape only once it fits on one row) */}
      <div className="liquid-glass flex flex-col gap-2 rounded-[1.75rem] p-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:rounded-full sm:py-2 sm:pr-2.5 sm:pl-3">
        <Link
          to="/drips"
          className="inline-flex w-fit items-center gap-1 rounded-full px-2 py-1.5 text-sm font-medium text-foreground-secondary transition-colors hover:bg-white/50 hover:text-foreground"
        >
          <ChevronLeftIcon className="size-4" />
          Back
        </Link>

        <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
          {(drip.steps?.length ?? 0) > 0 ? (
            <GhostButton
              disabled={isBusy}
              onClick={() => {
                setPreviewModel(buildPreviewModel(dripToFormState(drip)))
                setPreviewOpen(true)
              }}
            >
              Preview
            </GhostButton>
          ) : null}

          <GhostButton to={`/drips/${drip.id}/edit`} disabled={isBusy}>
            Edit
          </GhostButton>

          {drip.status === 'PENDING' && isAdmin ? (
            <>
              <PrimaryButton
                disabled={isBusy}
                onClick={() =>
                  askConfirm({
                    key: 'approve',
                    title: 'Approve drip',
                    description: `Approve “${drip.name}”? It will go live for sending.`,
                    confirmLabel: 'Approve',
                    run: () => approveDrip(drip.id),
                  })
                }
              >
                Approve
              </PrimaryButton>
              <GhostButton
                tone="danger"
                disabled={isBusy}
                onClick={() =>
                  askConfirm({
                    key: 'reject',
                    title: 'Reject drip',
                    description: `Reject “${drip.name}”? The creator can edit and resubmit.`,
                    confirmLabel: 'Reject',
                    tone: 'danger',
                    run: () => rejectDrip(drip.id),
                  })
                }
              >
                Reject
              </GhostButton>
            </>
          ) : null}

          {canDelete ? (
            <GhostButton
              tone="danger"
              disabled={isBusy}
              onClick={() =>
                askConfirm({
                  key: 'delete',
                  title: 'Delete drip',
                  description: `Delete “${drip.name}”? This cannot be undone.`,
                  confirmLabel: 'Delete',
                  tone: 'danger',
                  run: () => deleteDrip(drip.id),
                  onSuccess: () => navigate('/drips', { replace: true }),
                })
              }
            >
              Delete
            </GhostButton>
          ) : null}

          {drip.status === 'APPROVED' && isAdmin ? (
            <GhostButton
              disabled={isBusy}
              onClick={() =>
                askConfirm({
                  key: 'disable',
                  title: 'Disable drip',
                  description: `Disable “${drip.name}”? It will stop being available for sending.`,
                  confirmLabel: 'Disable',
                  run: () => disableDrip(drip.id),
                })
              }
            >
              Disable
            </GhostButton>
          ) : null}

          {drip.status === 'DISABLED' && isAdmin ? (
            <PrimaryButton
              disabled={isBusy}
              onClick={() =>
                askConfirm({
                  key: 'enable',
                  title: 'Enable drip',
                  description: `Enable “${drip.name}”? It will be approved and live again.`,
                  confirmLabel: 'Enable',
                  run: () => enableDrip(drip.id),
                })
              }
            >
              Enable
            </PrimaryButton>
          ) : null}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(confirm)}
        title={confirm?.title}
        description={confirm?.description}
        confirmLabel={confirm?.confirmLabel}
        tone={confirm?.tone ?? 'default'}
        loading={isBusy}
        onCancel={closeConfirm}
        onConfirm={handleConfirm}
      />

      <DripPreviewModal
        open={previewOpen}
        preview={previewModel}
        onClose={() => {
          setPreviewOpen(false)
          setPreviewModel(null)
        }}
      />

      {actionError ? (
        <div className="rounded-2xl border border-border-danger bg-danger-muted/40 px-4 py-3 text-sm text-danger-700">
          {actionError}
        </div>
      ) : null}

      {/* Hero glass panel — media inset so frost stays visible */}
      <section className="liquid-glass rounded-[1.75rem] p-2.5 sm:p-3">
        <div className="relative overflow-hidden rounded-[1.25rem]">
          <div className="aspect-[16/10] sm:aspect-[2/1]">
            <CoverImage name={drip.name} src={drip.thumbnail} />
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/35 via-transparent to-white/10"
          />
          <span
            className={[
              'absolute top-3 left-3 inline-flex items-center rounded-full border px-2.5 py-1',
              'text-[0.65rem] font-semibold tracking-wide uppercase backdrop-blur-xl',
              meta.badge,
            ].join(' ')}
          >
            {meta.label}
          </span>
        </div>

        <div className="px-2.5 pt-4 pb-3 sm:px-4 sm:pt-5 sm:pb-4">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-foreground-muted">
            <span>
              {days.length} day{days.length === 1 ? '' : 's'}
            </span>
            <span aria-hidden>·</span>
            <span>
              {templateCount} template{templateCount === 1 ? '' : 's'}
            </span>
            {drip.product?.name ? (
              <>
                <span aria-hidden>·</span>
                <span>Product: {drip.product.name}</span>
              </>
            ) : null}
            {drip.leadStatus ? (
              <>
                <span aria-hidden>·</span>
                <span>
                  Lead:{' '}
                  {LEAD_STATUSES.find((s) => s.value === drip.leadStatus)
                    ?.label ?? drip.leadStatus}
                </span>
              </>
            ) : null}
            <span aria-hidden>·</span>
            <span>{formatDate(drip.createdAt)}</span>
            {drip.createdBy?.email ? (
              <>
                <span aria-hidden>·</span>
                <span className="max-w-full truncate">{drip.createdBy.email}</span>
              </>
            ) : null}
          </div>

          <h1 className="mt-2 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere] text-foreground sm:text-3xl">
            {drip.name}
          </h1>
          <p className="mt-2 text-sm leading-relaxed [overflow-wrap:anywhere] text-foreground-secondary sm:text-[0.95rem]">
            {drip.description || 'No description'}
          </p>

          {drip.approvedBy?.email ? (
            <p className="mt-3 text-xs [overflow-wrap:anywhere] text-foreground-muted">
              Approved by {drip.approvedBy.email}
            </p>
          ) : null}
        </div>
      </section>

      {/* Day-wise schedule preview */}
      <section className="flex flex-col gap-4">
        <div className="px-1">
          <h2 className="font-display text-base font-semibold text-foreground sm:text-lg">
            Message schedule
          </h2>
          <p className="mt-0.5 text-xs text-foreground-muted sm:text-sm">
            Templates grouped by day — Day 1 is when a contact joins.
          </p>
        </div>

        {days.length === 0 ? (
          <div className="liquid-glass rounded-[1.5rem] px-5 py-8 text-center text-sm text-foreground-muted">
            No messages in this drip yet.
          </div>
        ) : (
          <ol className="relative flex flex-col gap-3">
            <span
              aria-hidden
              className="absolute top-5 bottom-5 left-[1.35rem] w-px bg-primary/20 sm:left-[1.55rem]"
            />
            {days.map((day) => (
              <li key={day.dayNumber} className="relative">
                <DayPreview dayNumber={day.dayNumber} templates={day.templates} />
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Recent send logs */}
      <section className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3 px-1">
          <div>
            <h2 className="font-display text-base font-semibold text-foreground sm:text-lg">
              Send history
            </h2>
            <p className="mt-0.5 text-xs text-foreground-muted sm:text-sm">
              {logsLoading
                ? 'Loading logs…'
                : logsTotal === 0
                  ? 'No sends recorded yet'
                  : `${logsTotal} log${logsTotal === 1 ? '' : 's'} total`}
            </p>
          </div>
          {logsTotal > 0 ? (
            <Link
              to={`/logs?dripId=${encodeURIComponent(drip.id)}`}
              className="shrink-0 text-sm font-medium text-primary hover:text-primary-hover"
            >
              View all
            </Link>
          ) : null}
        </div>

        {logsLoading ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="liquid-glass h-20 animate-pulse rounded-[1.25rem]"
                aria-hidden
              />
            ))}
          </div>
        ) : logsError ? (
          <div className="liquid-glass rounded-[1.5rem] px-5 py-6 text-center">
            <p className="text-sm text-danger">
              {getApiErrorMessages(logsError)[0] || 'Failed to load logs'}
            </p>
            <button
              type="button"
              onClick={loadLogs}
              className="mt-3 inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover"
            >
              Try again
            </button>
          </div>
        ) : logs.length === 0 ? (
          <div className="liquid-glass rounded-[1.5rem] px-5 py-8 text-center text-sm text-foreground-muted">
            No send logs for this drip yet.
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {logs.map((log) => (
              <li key={log.id}>
                <Link
                  to={`/logs/${log.id}`}
                  className="block rounded-[1.25rem] text-inherit hover:text-inherit focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
                >
                  <LogCard log={log} showDrip={false} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function DayPreview({ dayNumber, templates }) {
  const times = templates
    .map((t) => (t.sendTime ? formatTime(t.sendTime) : null))
    .filter(Boolean)

  return (
    <section className="relative liquid-glass rounded-[1.5rem]">
      <span
        aria-hidden
        className="absolute top-5 left-4 z-10 flex size-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-on-primary shadow-[0_4px_12px_rgb(249_115_22_/_0.35)] sm:left-5 sm:size-8 sm:text-sm"
      >
        {dayNumber}
      </span>

      <header className="border-b border-white/45 py-4 pr-4 pl-14 sm:pl-16 sm:pr-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display text-base font-semibold text-foreground">
            Day {dayNumber}
          </h3>
          <span className="rounded-full bg-white/55 px-2 py-0.5 text-[11px] font-semibold text-foreground-muted">
            {templates.length}{' '}
            {templates.length === 1 ? 'template' : 'templates'}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-foreground-muted">
          {times.length > 0
            ? `Sends at ${times.join(' · ')}`
            : 'No send times set'}
        </p>
      </header>

      <div className="space-y-2.5 bg-white/20 p-3 sm:p-4">
        <p className="px-1 text-[11px] font-semibold tracking-wide text-foreground-muted uppercase">
          Templates in Day {dayNumber}
        </p>
        {templates.map((step, index) => (
          <TemplatePreview
            key={step.id}
            step={step}
            index={index}
            dayNumber={dayNumber}
          />
        ))}
      </div>
    </section>
  )
}

function TemplatePreview({ step, index, dayNumber }) {
  const timing = formatStepTiming(step, dayNumber)
  const headerVariable = displayHeaderVariable(step)
  const variables = displayVariables(step)
  const askVars = collectAskVars(step)
  const buttons = Array.isArray(step.buttons) ? step.buttons : []
  const cards = normalizeCards(step)

  return (
    <article className="min-w-0 rounded-2xl border border-border bg-background-elevated/80 p-3.5 shadow-sm sm:p-4">
      <div className="flex items-start gap-3">
        <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary-muted text-xs font-bold text-primary-700">
          {index + 1}
        </div>

        {/* `anywhere` lets long media URLs / template names wrap instead of widening the page. */}
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold text-foreground">
              {step.templateName || `Template ${index + 1}`}
            </h4>
            <span className="rounded-full border border-border bg-white/70 px-2 py-0.5 text-[0.65rem] font-medium text-foreground-secondary">
              {step.type === 'fixed' ? 'Fixed day' : 'After previous'}
            </span>
          </div>

          <p className="mt-1 text-xs text-foreground-muted sm:text-sm">
            {timing}
          </p>

          {(step.header?.type ||
            step.header?.url ||
            step.header?.mediaUrl ||
            step.header?.text ||
            cards.length > 0) && (
            <div className="mt-3 space-y-1.5 border-t border-border-subtle pt-3 text-sm">
              {step.header?.type ||
              step.header?.url ||
              step.header?.mediaUrl ||
              step.header?.text ||
              headerVariable ? (
                <p className="text-foreground-secondary">
                  <span className="text-foreground-muted">Header</span>
                  <span className="mx-1.5 text-foreground-muted/50">·</span>
                  {[
                    step.header?.type
                      ? String(step.header.type).toLowerCase()
                      : null,
                    headerVariable,
                    step.header?.url || step.header?.mediaUrl,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              ) : null}
              {cards.map((card, i) => (
                <p key={i} className="text-foreground-secondary">
                  <span className="text-foreground-muted">
                    Card{cards.length > 1 ? ` ${i + 1}` : ''}
                  </span>
                  <span className="mx-1.5 text-foreground-muted/50">·</span>
                  {[card.title, card.body, card.url]
                    .filter(Boolean)
                    .join(' — ')}
                </p>
              ))}
            </div>
          )}

          {variables.length > 0 ? (
            <p className="mt-2.5 text-sm text-foreground-secondary">
              <span className="text-foreground-muted">Body variables</span>
              <span className="mx-1.5 text-foreground-muted/50">·</span>
              {variables.join(', ')}
            </p>
          ) : null}

          {askVars.length > 0 ? (
            <p className="mt-1.5 text-sm text-foreground-secondary">
              <span className="text-foreground-muted">From lead</span>
              <span className="mx-1.5 text-foreground-muted/50">·</span>
              {askVars.join(', ')}
            </p>
          ) : null}

          {buttons.length > 0 ? (
            <p className="mt-1.5 text-sm text-foreground-secondary">
              <span className="text-foreground-muted">Buttons</span>
              <span className="mx-1.5 text-foreground-muted/50">·</span>
              {buttons.map((b) => b.text).filter(Boolean).join(', ')}
            </p>
          ) : null}
        </div>
      </div>
    </article>
  )
}

function PrimaryButton({ children, onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="
        inline-flex h-9 shrink-0 items-center rounded-full bg-primary px-4 text-sm font-semibold whitespace-nowrap
        text-on-primary shadow-[0_6px_18px_rgb(249_115_22_/_0.32)]
        transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-55
      "
    >
      {children}
    </button>
  )
}

function GhostButton({ children, tone = 'default', to, onClick, disabled }) {
  const toneClass =
    tone === 'danger'
      ? 'text-danger-700 hover:bg-danger-muted/70'
      : 'text-foreground-secondary hover:bg-white/55 hover:text-foreground'

  const className = `inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-sm font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${toneClass}`

  if (to) {
    return (
      <Link
        to={to}
        className={className}
        aria-disabled={disabled || undefined}
        onClick={(e) => {
          if (disabled) e.preventDefault()
        }}
      >
        {children}
      </Link>
    )
  }

  return (
    <button type="button" onClick={onClick} disabled={disabled} className={className}>
      {children}
    </button>
  )
}

function CoverImage({ name, src }) {
  const [failed, setFailed] = useState(!src)
  const initial = (name || '?').trim().charAt(0).toUpperCase()

  if (failed) {
    return (
      <div
        className="flex size-full items-center justify-center bg-white/35 text-4xl font-semibold text-primary-700/45"
        aria-hidden
      >
        {initial}
      </div>
    )
  }

  return (
    <img
      src={src}
      alt=""
      className="size-full object-cover"
      onError={() => setFailed(true)}
    />
  )
}

/** Group API steps into day buckets (matches form builder / dripFormUtils). */
function groupStepsByDay(steps) {
  const sorted = [...(steps ?? [])].sort(
    (a, b) => (a.stepOrder ?? 0) - (b.stepOrder ?? 0),
  )
  const dayMap = new Map()
  let nextAutoDay = 1

  for (const step of sorted) {
    // Prefer stored dayNumber for both fixed and delayed (day-1 delays keep dayNumber: 1).
    let dayNum =
      Number(step.dayNumber) >= 1 ? Number(step.dayNumber) : null

    if (dayNum == null) {
      // Delayed without dayNumber stays on the current day; fixed opens a new day.
      dayNum =
        step.type === 'delayed' ? Math.max(1, nextAutoDay - 1) : nextAutoDay
      if (step.type !== 'delayed') nextAutoDay += 1
    } else {
      nextAutoDay = Math.max(nextAutoDay, dayNum + 1)
    }

    if (!dayMap.has(dayNum)) dayMap.set(dayNum, [])
    dayMap.get(dayNum).push(step)
  }

  return [...dayMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([dayNumber, templates]) => ({ dayNumber, templates }))
}

function formatStepTiming(step, dayNumber) {
  if (step.type === 'fixed') {
    const day = `Day ${step.dayNumber ?? dayNumber}`
    const time = step.sendTime ? ` · ${formatTime(step.sendTime)}` : ''
    return `${day}${time}`
  }
  if (step.type === 'delayed') return formatDelay(step.delayMinutes)
  return step.type
}

function formatDelay(minutes) {
  if (minutes == null) return 'Waits after the previous message'
  if (minutes < 60) return `Waits ${minutes} min after previous message`
  const hours = minutes / 60
  if (hours < 48 && Number.isInteger(hours)) {
    return `Waits ${hours} hour${hours === 1 ? '' : 's'} after previous message`
  }
  const days = minutes / 1440
  if (Number.isInteger(days)) {
    return `Waits ${days} day${days === 1 ? '' : 's'} after previous message`
  }
  return `Waits ${minutes} min after previous message`
}

function normalizeVariables(variables) {
  if (!variables) return []
  if (Array.isArray(variables)) {
    return variables.map(String).filter(Boolean)
  }
  if (typeof variables === 'object') {
    return Object.values(variables)
      .map((v) => (v == null ? '' : String(v)))
      .filter(Boolean)
  }
  return []
}

function isMediaHeader(header) {
  if (!header || typeof header !== 'object') return false
  if (header.url || header.mediaUrl) return true
  const type = String(header.type || '').toUpperCase()
  return type === 'IMAGE' || type === 'VIDEO' || type === 'DOCUMENT'
}

/** Body variables only — TEXT header placeholder is shown under Header, not here. */
function displayVariables(step) {
  return normalizeVariables(step.variables)
}

function displayHeaderVariable(step) {
  const header = step.header
  if (!header || isMediaHeader(header)) return null
  if (header.askVar) return `lead:${header.askVar}`
  const ph = header.placeholder ?? header.text
  if (ph == null || !String(ph).trim()) return null
  return String(ph).trim()
}

function collectAskVars(step) {
  const keys = []
  const headerAsk = step.header?.askVar
  if (headerAsk) keys.push(String(headerAsk))
  const bodyAsk = Array.isArray(step.askVars) ? step.askVars : []
  for (const key of bodyAsk) {
    if (key && !keys.includes(key)) keys.push(String(key))
  }
  return keys
}

function normalizeCards(step) {
  if (Array.isArray(step.cards)) {
    return step.cards.filter((c) => c?.title || c?.body || c?.url)
  }
  if (Array.isArray(step.card)) {
    return step.card.filter((c) => c?.title || c?.body || c?.url)
  }
  if (step.card?.title || step.card?.body || step.card?.url) {
    return [step.card]
  }
  return []
}

function formatDate(iso) {
  if (!iso) return '—'
  try {
    return new Intl.DateTimeFormat(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso))
  } catch {
    return '—'
  }
}

/** sendTime stores wall clock in UTC components (e.g. 10:01 → …T10:01:00.000Z). */
function formatTime(iso) {
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    const hh = String(d.getUTCHours()).padStart(2, '0')
    const mm = String(d.getUTCMinutes()).padStart(2, '0')
    return `${hh}:${mm}`
  } catch {
    return ''
  }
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

export default DripDetail
