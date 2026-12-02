import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getApiErrorMessages } from '../api/drips'
import { createTemplate } from '../api/templates'
import MediaUrlField from '../components/drip-form/MediaUrlField'

const LANGUAGES = [
  { value: 'en', label: 'English (en)' },
  { value: 'en_US', label: 'English US' },
  { value: 'en_GB', label: 'English UK' },
]

const TYPES = [
  {
    value: 'text',
    label: 'Text only',
    hint: 'TEXT header + body + buttons',
  },
  {
    value: 'media',
    label: 'Image / video',
    hint: 'Media header + body + buttons',
  },
  {
    value: 'carousel',
    label: 'Cards',
    hint: 'Carousel (2–10 cards)',
  },
]

const inputClass = `
  h-10 w-full rounded-xl border border-white/70 bg-white/55 px-3.5 text-sm
  text-foreground shadow-[inset_0_1px_0_rgb(255_255_255_/_0.9)] outline-none
  placeholder:text-foreground-muted
  focus:bg-white/75 focus:ring-2 focus:ring-primary/20
`

const areaClass = `
  w-full rounded-xl border border-white/70 bg-transparent px-3.5 py-2.5 text-sm
  text-transparent caret-foreground shadow-[inset_0_1px_0_rgb(255_255_255_/_0.9)]
  outline-none placeholder:text-foreground-muted
  focus:ring-2 focus:ring-primary/20 resize-y min-h-[7rem]
`

function uid() {
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

function extractPlaceholders(text) {
  const keys = []
  const re = /\{\{\s*([^}]+?)\s*\}\}/g
  let m
  while ((m = re.exec(String(text || '')))) {
    const key = m[1].trim()
    if (key && !keys.includes(key)) keys.push(key)
  }
  return keys
}

function nextPlaceholder(text) {
  const existing = extractPlaceholders(text)
  let n = 1
  while (existing.includes(String(n))) n += 1
  return String(n)
}

function examplesFromText(text) {
  const keys = extractPlaceholders(text)
  if (!keys.length) return undefined
  const example = {}
  keys.forEach((k) => {
    example[k] = 'Sample'
  })
  return example
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function highlightVariables(text) {
  return escapeHtml(text || '').replace(
    /\{\{\s*([^}]+?)\s*\}\}/g,
    '<mark class="rounded bg-primary/20 px-0.5 font-semibold text-primary-700 not-italic">{{$1}}</mark>',
  )
}

function emptyCard() {
  return {
    clientId: uid(),
    mediaType: 'image',
    mediaUrl: '',
    body: '',
    buttonText: 'View',
    buttonUrl: '',
  }
}

function emptyButton() {
  return {
    clientId: uid(),
    type: 'QUICK_REPLY',
    text: '',
    url: '',
  }
}

function buildPayload(form) {
  const rawName = form.name.trim().toLowerCase().replace(/\s+/g, '_')
  const name = rawName.startsWith('drip_') ? rawName : `drip_${rawName}`

  const bodyText = form.body.trim()
  const components = {
    body: {
      text: bodyText,
      ...(examplesFromText(bodyText)
        ? { example: examplesFromText(bodyText) }
        : {}),
    },
  }

  if (form.type === 'text' && form.headerText.trim()) {
    const headerText = form.headerText.trim()
    components.header = {
      format: 'TEXT',
      text: headerText,
      ...(examplesFromText(headerText)
        ? { example: examplesFromText(headerText) }
        : {}),
    }
  }

  if (form.type === 'media') {
    components.header = {
      format: form.mediaType === 'video' ? 'VIDEO' : 'IMAGE',
      example: { link: form.mediaUrl.trim() },
    }
  }

  if (form.type !== 'carousel') {
    if (form.footer.trim()) {
      components.footer = { text: form.footer.trim() }
    }
    const buttons = form.buttons
      .filter((b) => b.text.trim())
      .map((b) => {
        const btn = {
          type: b.type === 'URL' ? 'URL' : 'QUICK_REPLY',
          text: b.text.trim(),
        }
        if (btn.type === 'URL' && b.url.trim()) btn.url = b.url.trim()
        return btn
      })
    if (buttons.length) components.buttons = buttons
  }

  if (form.type === 'carousel') {
    components.carousel = {
      cards: form.cards.map((c) => {
        const cardBody = c.body.trim()
        const card = {
          components: [
            {
              header: {
                format: c.mediaType === 'video' ? 'VIDEO' : 'IMAGE',
                example: { link: c.mediaUrl.trim() },
              },
              body: {
                text: cardBody || ' ',
                ...(examplesFromText(cardBody)
                  ? { example: examplesFromText(cardBody) }
                  : {}),
              },
            },
          ],
        }
        const btns = []
        if (c.buttonText.trim() && c.buttonUrl.trim()) {
          btns.push({
            type: 'URL',
            text: c.buttonText.trim(),
            url: c.buttonUrl.trim(),
          })
        } else if (c.buttonText.trim()) {
          btns.push({
            type: 'QUICK_REPLY',
            text: c.buttonText.trim(),
          })
        }
        if (btns.length) card.components[0].buttons = btns
        return card
      }),
    }
  }

  return {
    name,
    language: form.language,
    category: 'MARKETING',
    allowCategoryUpdate: true,
    components,
  }
}

function validateForm(form) {
  const errors = []
  const name = form.name.trim().toLowerCase().replace(/\s+/g, '_')
  if (!name) errors.push('Template name is required')
  else if (!/^[a-z0-9_]+$/.test(name.startsWith('drip_') ? name : `drip_${name}`)) {
    errors.push('Name: lowercase letters, numbers, and underscores only')
  }
  if (!form.body.trim()) errors.push('Body text is required')
  if (form.body.trim().length > 1024) errors.push('Body must be at most 1024 characters')

  if (form.type === 'media' && !form.mediaUrl.trim()) {
    errors.push('Header media URL is required')
  }
  if (form.type === 'carousel') {
    if (form.cards.length < 2) errors.push('Add at least 2 cards')
    if (form.cards.length > 10) errors.push('Max 10 cards')
    form.cards.forEach((c, i) => {
      if (!c.mediaUrl.trim()) errors.push(`Card ${i + 1}: media is required`)
      if (!c.body.trim()) errors.push(`Card ${i + 1}: body is required`)
    })
  }
  if (form.type !== 'carousel') {
    form.buttons.forEach((b, i) => {
      if (b.type === 'URL' && b.text.trim() && !b.url.trim()) {
        errors.push(`Button ${i + 1}: URL is required`)
      }
    })
  }
  if (form.footer.trim().length > 60) errors.push('Footer must be at most 60 characters')
  return errors
}

const CreateTemplate = () => {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '',
    language: 'en',
    type: 'text',
    headerText: '',
    mediaType: 'image',
    mediaUrl: '',
    body: '',
    footer: '',
    buttons: [emptyButton()],
    cards: [emptyCard(), emptyCard()],
  })
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState([])
  const [apiError, setApiError] = useState(null)

  const patch = (partial) => setForm((f) => ({ ...f, ...partial }))

  const setType = (type) => {
    setForm((f) => ({
      ...f,
      type,
      ...(type === 'carousel'
        ? {
            buttons: [],
            footer: '',
            headerText: '',
            mediaUrl: '',
            cards: f.cards.length >= 2 ? f.cards : [emptyCard(), emptyCard()],
          }
        : {
            buttons: f.buttons.length > 0 ? f.buttons : [emptyButton()],
          }),
    }))
  }

  const previewName = useMemo(() => {
    const raw = form.name.trim().toLowerCase().replace(/\s+/g, '_')
    if (!raw) return 'drip_…'
    return raw.startsWith('drip_') ? raw : `drip_${raw}`
  }, [form.name])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setApiError(null)
    const nextErrors = validateForm(form)
    setErrors(nextErrors)
    if (nextErrors.length) return

    setSubmitting(true)
    try {
      const payload = buildPayload(form)
      await createTemplate(payload)
      navigate('/templates', { replace: true })
    } catch (err) {
      setApiError(getApiErrorMessages(err)[0] || 'Failed to register template')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto flex max-w-3xl flex-col gap-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-primary-700 uppercase">
            Templates
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Register template
          </h1>
          <p className="mt-1 text-sm text-foreground-muted">
            Submits to DoubleTick for Meta review (starts as PENDING).
          </p>
        </div>
        <Link
          to="/templates"
          className="text-sm font-medium text-foreground-muted hover:text-foreground"
        >
          Cancel
        </Link>
      </header>

      {/* Disclaimer */}
      <aside
        role="note"
        aria-label="Template registration disclaimer"
        className="flex gap-3 rounded-2xl border border-border-alert bg-alert-muted/50 px-4 py-3.5"
      >
        <InfoIcon className="mt-0.5 size-5 shrink-0 text-alert-700" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-alert-700">
            Disclaimer on template registration
          </p>
          <p className="mt-1 text-sm leading-relaxed text-foreground-secondary">
            Approval is handled by Meta — it can take between{' '}
            <strong className="font-semibold text-foreground">30&nbsp;minutes</strong>{' '}
            to{' '}
            <strong className="font-semibold text-foreground">several hours</strong>{' '}
            (in some cases a day or more), and the template can also be{' '}
            <strong className="font-semibold text-foreground">declined or rejected</strong>{' '}
            by Meta. Until it is approved, it stays{' '}
            <strong className="font-semibold text-foreground">PENDING</strong> and
            cannot be used in a drip.
          </p>
        </div>
      </aside>

      {/* Type */}
      <section className="liquid-glass rounded-[1.5rem] p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-foreground">Template type</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {TYPES.map((t) => {
            const active = form.type === t.value
            return (
              <button
                key={t.value}
                type="button"
                onClick={() => setType(t.value)}
                className={[
                  'rounded-2xl border px-3.5 py-3 text-left transition-colors',
                  active
                    ? 'border-primary/40 bg-primary/10 shadow-[0_6px_16px_rgb(249_115_22_/_0.18)]'
                    : 'border-white/60 bg-white/40 hover:bg-white/65',
                ].join(' ')}
              >
                <span className="block text-sm font-semibold text-foreground">
                  {t.label}
                </span>
                <span className="mt-0.5 block text-xs text-foreground-muted">
                  {t.hint}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Basics */}
      <section className="liquid-glass flex flex-col gap-4 rounded-[1.5rem] p-4 sm:p-5">
        <Field label="Name" hint={`Saved as ${previewName}`}>
          <input
            value={form.name}
            onChange={(e) => patch({ name: e.target.value })}
            placeholder="welcome_day_1"
            className={inputClass}
            autoComplete="off"
          />
        </Field>
        <Field label="Language">
          <select
            value={form.language}
            onChange={(e) => patch({ language: e.target.value })}
            className={inputClass}
          >
            {LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        </Field>
      </section>

      {/* Header */}
      {form.type === 'text' ? (
        <section className="liquid-glass flex flex-col gap-3 rounded-[1.5rem] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">
              Header <span className="font-normal text-foreground-muted">(optional)</span>
            </h2>
            <InsertVarButton
              onInsert={(token) =>
                patch({ headerText: `${form.headerText}${token}` })
              }
              nextKey={nextPlaceholder(form.headerText)}
            />
          </div>
          <VariableTextArea
            value={form.headerText}
            onChange={(headerText) => patch({ headerText })}
            placeholder="Warm greetings, {{1}}"
            rows={2}
          />
        </section>
      ) : null}

      {form.type === 'media' ? (
        <section className="liquid-glass flex flex-col gap-3 rounded-[1.5rem] p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-foreground">Header media</h2>
          <div className="flex flex-wrap gap-1.5">
            {['image', 'video'].map((t) => (
              <Chip
                key={t}
                active={form.mediaType === t}
                onClick={() =>
                  patch({
                    mediaType: t,
                    mediaUrl: form.mediaType === t ? form.mediaUrl : '',
                  })
                }
              >
                {t === 'image' ? 'Image' : 'Video'}
              </Chip>
            ))}
          </div>
          <MediaUrlField
            key={form.mediaType}
            value={form.mediaUrl}
            onChange={(mediaUrl) => patch({ mediaUrl })}
            mediaType={form.mediaType}
            kind="header"
            inputClass={inputClass}
          />
        </section>
      ) : null}

      {/* Body */}
      <section className="liquid-glass flex flex-col gap-3 rounded-[1.5rem] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">Body</h2>
          <InsertVarButton
            onInsert={(token) => patch({ body: `${form.body}${token}` })}
            nextKey={nextPlaceholder(form.body)}
          />
        </div>
        <VariableTextArea
          value={form.body}
          onChange={(body) => patch({ body })}
          placeholder={
            'Hi {{1}},\n\nThanks for your interest in WENS Force.\n\n{{2}}'
          }
          rows={6}
        />
        <PlaceholderChips text={form.body} />
      </section>

      {/* Footer + buttons (non-carousel) */}
      {form.type !== 'carousel' ? (
        <>
          <section className="liquid-glass flex flex-col gap-3 rounded-[1.5rem] p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-foreground">
              Footer <span className="font-normal text-foreground-muted">(optional)</span>
            </h2>
            <input
              value={form.footer}
              onChange={(e) => patch({ footer: e.target.value })}
              placeholder="WENS Force"
              maxLength={60}
              className={inputClass}
            />
          </section>

          <section className="liquid-glass flex flex-col gap-3 rounded-[1.5rem] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-foreground">Buttons</h2>
              <button
                type="button"
                disabled={form.buttons.length >= 2}
                onClick={() =>
                  patch({ buttons: [...form.buttons, emptyButton()] })
                }
                className="text-xs font-semibold text-primary hover:text-primary-hover disabled:opacity-40"
              >
                + Add button
              </button>
            </div>
            <div className="flex flex-col gap-3">
              {form.buttons.map((btn, index) => (
                <div
                  key={btn.clientId}
                  className="rounded-2xl border border-white/60 bg-white/35 p-3"
                >
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    <Chip
                      active={btn.type === 'QUICK_REPLY'}
                      onClick={() => {
                        const buttons = [...form.buttons]
                        buttons[index] = {
                          ...btn,
                          type: 'QUICK_REPLY',
                          url: '',
                        }
                        patch({ buttons })
                      }}
                    >
                      Quick reply
                    </Chip>
                    <Chip
                      active={btn.type === 'URL'}
                      onClick={() => {
                        const buttons = [...form.buttons]
                        buttons[index] = { ...btn, type: 'URL' }
                        patch({ buttons })
                      }}
                    >
                      Visit site
                    </Chip>
                    {form.buttons.length > 1 ? (
                      <button
                        type="button"
                        onClick={() =>
                          patch({
                            buttons: form.buttons.filter(
                              (b) => b.clientId !== btn.clientId,
                            ),
                          })
                        }
                        className="ml-auto text-xs font-medium text-danger-700"
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      value={btn.text}
                      onChange={(e) => {
                        const buttons = [...form.buttons]
                        buttons[index] = { ...btn, text: e.target.value }
                        patch({ buttons })
                      }}
                      placeholder="Button label"
                      className={inputClass}
                    />
                    {btn.type === 'URL' ? (
                      <input
                        value={btn.url}
                        onChange={(e) => {
                          const buttons = [...form.buttons]
                          buttons[index] = { ...btn, url: e.target.value }
                          patch({ buttons })
                        }}
                        placeholder="https://…"
                        className={inputClass}
                      />
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : null}

      {/* Cards */}
      {form.type === 'carousel' ? (
        <section className="liquid-glass flex flex-col gap-4 rounded-[1.5rem] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">
              Cards · {form.cards.length}
            </h2>
            <button
              type="button"
              disabled={form.cards.length >= 10}
              onClick={() => patch({ cards: [...form.cards, emptyCard()] })}
              className="text-xs font-semibold text-primary hover:text-primary-hover disabled:opacity-40"
            >
              + Add card
            </button>
          </div>
          <div className="flex flex-col gap-4">
            {form.cards.map((card, index) => (
              <div
                key={card.clientId}
                className="rounded-2xl border border-white/60 bg-white/35 p-3 sm:p-4"
              >
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-semibold text-foreground-muted">
                    Card {index + 1}
                  </p>
                  {form.cards.length > 2 ? (
                    <button
                      type="button"
                      onClick={() =>
                        patch({
                          cards: form.cards.filter(
                            (c) => c.clientId !== card.clientId,
                          ),
                        })
                      }
                      className="text-xs font-medium text-danger-700"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {['image', 'video'].map((t) => (
                    <Chip
                      key={t}
                      active={card.mediaType === t}
                      onClick={() => {
                        const cards = [...form.cards]
                        cards[index] = {
                          ...card,
                          mediaType: t,
                          mediaUrl:
                            card.mediaType === t ? card.mediaUrl : '',
                        }
                        patch({ cards })
                      }}
                    >
                      {t === 'image' ? 'Image' : 'Video'}
                    </Chip>
                  ))}
                </div>
                <MediaUrlField
                  key={`${card.clientId}-${card.mediaType}`}
                  value={card.mediaUrl}
                  onChange={(mediaUrl) => {
                    const cards = [...form.cards]
                    cards[index] = { ...card, mediaUrl }
                    patch({ cards })
                  }}
                  mediaType={card.mediaType}
                  kind="header"
                  inputClass={inputClass}
                />
                <div className="mt-3 flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-foreground-secondary">
                    Card body
                  </p>
                  <InsertVarButton
                    onInsert={(token) => {
                      const cards = [...form.cards]
                      cards[index] = { ...card, body: `${card.body}${token}` }
                      patch({ cards })
                    }}
                    nextKey={nextPlaceholder(card.body)}
                  />
                </div>
                <div className="mt-1.5">
                  <VariableTextArea
                    value={card.body}
                    onChange={(body) => {
                      const cards = [...form.cards]
                      cards[index] = { ...card, body }
                      patch({ cards })
                    }}
                    placeholder="{{1}} — product highlight"
                    rows={3}
                  />
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <input
                    value={card.buttonText}
                    onChange={(e) => {
                      const cards = [...form.cards]
                      cards[index] = { ...card, buttonText: e.target.value }
                      patch({ cards })
                    }}
                    placeholder="Button label"
                    className={inputClass}
                  />
                  <input
                    value={card.buttonUrl}
                    onChange={(e) => {
                      const cards = [...form.cards]
                      cards[index] = { ...card, buttonUrl: e.target.value }
                      patch({ cards })
                    }}
                    placeholder="URL (optional → quick reply if empty)"
                    className={inputClass}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {(errors.length > 0 || apiError) && (
        <div className="rounded-2xl border border-danger/30 bg-danger-muted/50 px-4 py-3 text-sm text-danger-700">
          {apiError ? <p>{apiError}</p> : null}
          {errors.map((err) => (
            <p key={err}>{err}</p>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 pb-8">
        <button
          type="submit"
          disabled={submitting}
          className="
            inline-flex h-11 items-center justify-center rounded-full bg-primary px-6
            text-sm font-semibold text-on-primary
            shadow-[0_8px_24px_rgb(249_115_22_/_0.35)]
            transition-colors hover:bg-primary-hover disabled:opacity-60
          "
        >
          {submitting ? 'Submitting…' : 'Register template'}
        </button>
        <Link
          to="/templates"
          className="text-sm font-medium text-foreground-muted hover:text-foreground"
        >
          Back to list
        </Link>
      </div>
    </form>
  )
}

function InfoIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 11v5" />
      <path d="M12 8h.01" />
    </svg>
  )
}

function Field({ label, hint, children }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-foreground-secondary">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="text-[11px] text-foreground-muted">{hint}</span>
      ) : null}
    </label>
  )
}

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'h-8 rounded-full px-3 text-xs font-semibold transition-colors',
        active
          ? 'bg-primary text-on-primary'
          : 'bg-white/50 text-foreground-secondary hover:bg-white/75',
      ].join(' ')}
    >
      {children}
    </button>
  )
}

function InsertVarButton({ onInsert, nextKey }) {
  return (
    <button
      type="button"
      onClick={() => onInsert(`{{${nextKey}}}`)}
      className="
        inline-flex h-8 items-center rounded-full bg-primary/15 px-3
        text-xs font-semibold text-primary-700 transition-colors
        hover:bg-primary/25
      "
    >
      + Add {'{{'}
      {nextKey}
      {'}}'}
    </button>
  )
}

function PlaceholderChips({ text }) {
  const keys = extractPlaceholders(text)
  if (!keys.length) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {keys.map((k) => (
        <span
          key={k}
          className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary-700"
        >
          {`{{${k}}}`}
        </span>
      ))}
    </div>
  )
}

function VariableTextArea({ value, onChange, placeholder, rows = 4 }) {
  const empty = !String(value || '').length
  return (
    <div className="relative overflow-hidden rounded-xl bg-white/55">
      {!empty ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words px-3.5 py-2.5 text-sm leading-normal text-foreground"
          dangerouslySetInnerHTML={{ __html: highlightVariables(value) }}
        />
      ) : null}
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className={
          empty
            ? `${areaClass} text-foreground caret-foreground`
            : areaClass
        }
        spellCheck={false}
      />
    </div>
  )
}

export default CreateTemplate
