export const LOG_STATUS_META = {
  SENT: {
    badge: 'border-border-success bg-success-muted/90 text-success-600',
    label: 'Sent',
  },
  FAILED: {
    badge: 'border-border-danger bg-danger-muted/90 text-danger-700',
    label: 'Failed',
  },
  PENDING: {
    badge: 'border-border-alert bg-alert-muted/90 text-alert-700',
    label: 'Pending',
  },
  SKIPPED: {
    badge: 'border-border bg-secondary-muted/90 text-secondary-700',
    label: 'Skipped',
  },
}

export function formatDateTime(iso) {
  if (!iso) return '—'
  try {
    return new Intl.DateTimeFormat(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return '—'
  }
}
