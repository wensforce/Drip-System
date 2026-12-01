import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BUTTON_TYPES,
  HEADER_MEDIA_TYPES,
  LEAD_STATUSES,
  MAX_BUTTONS,
  MAX_CARDS,
  MAX_TEMPLATES_PER_DAY,
  MIN_CARDS,
  TIME_PRESETS,
  VARIABLE_PRESETS,
  createEmptyButton,
  createEmptyCard,
  createEmptyDay,
  createEmptyForm,
  createEmptyTemplate,
  dripToFormState,
  buildPreviewModel,
  formStateToPayload,
  generateTemplateName,
  maxVariablesForTemplate,
  renumberDays,
  validateForm,
} from './dripFormUtils'
import DripPreviewModal from './DripPreviewModal'
import MediaUrlField from './MediaUrlField'
import ThumbnailField from './ThumbnailField'

/**
 * Shared create / edit drip builder — Day is parent; templates nest inside.
 */
const DripForm = ({
  mode = 'create',
  initialDrip = null,
  onSubmit,
  cancelTo = '/drips',
}) => {
  const [form, setForm] = useState(() =>
    mode === 'edit' ? dripToFormState(initialDrip) : createEmptyForm(),
  )
  const [openDay, setOpenDay] = useState(0)
  const [openTemplate, setOpenTemplate] = useState(0)
  const [errors, setErrors] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewModel, setPreviewModel] = useState(null)

  const title = mode === 'edit' ? 'Edit drip' : 'Create drip'
  const submitLabel = mode === 'edit' ? 'Save changes' : 'Create drip'
  const canPreview = validateForm(form).length === 0

  useEffect(() => {
    if (!canPreview && previewOpen) {
      setPreviewOpen(false)
      setPreviewModel(null)
    }
  }, [canPreview, previewOpen])

  const openPreview = () => {
    if (!canPreview || submitting) return
    setPreviewModel(buildPreviewModel(form))
    setPreviewOpen(true)
  }

  const closePreview = () => {
    setPreviewOpen(false)
    setPreviewModel(null)
  }

  const updateBasics = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const updateTemplate = (dayIndex, tplClientId, patchOrUpdater) => {
    setForm((prev) => ({
      ...prev,
      days: prev.days.map((d, di) => {
        if (di !== dayIndex) return d
        return {
          ...d,
          templates: d.templates.map((t) => {
            if (t.clientId !== tplClientId) return t
            const patch =
              typeof patchOrUpdater === 'function'
                ? patchOrUpdater(t)
                : patchOrUpdater
            const next = { ...t, ...patch }
            // Always clone nested arrays so templates never share refs
            if ('variables' in patch) {
              next.variables = [...(patch.variables ?? [])]
            }
            if ('cards' in patch) {
              next.cards = (patch.cards ?? []).map((c) => ({ ...c }))
            }
            if ('buttons' in patch) {
              next.buttons = (patch.buttons ?? []).map((b) => ({ ...b }))
            }
            return next
          }),
        }
      }),
    }))
  }

  const addDay = () => {
    const nextIndex = form.days.length
    setForm((prev) => ({
      ...prev,
      days: renumberDays([
        ...prev.days,
        createEmptyDay(prev.days.length + 1),
      ]),
    }))
    setOpenDay(nextIndex)
    setOpenTemplate(0)
  }

  const removeDay = (dayIndex) => {
    setForm((prev) => {
      if (prev.days.length <= 1) return prev
      return {
        ...prev,
        days: renumberDays(prev.days.filter((_, i) => i !== dayIndex)),
      }
    })
    setOpenDay((prev) => {
      if (dayIndex < prev) return prev - 1
      if (dayIndex === prev) return Math.max(0, prev - 1)
      return prev
    })
    setOpenTemplate(0)
  }

  const addTemplate = (dayIndex) => {
    const target = form.days[dayIndex]
    if (!target || target.templates.length >= MAX_TEMPLATES_PER_DAY) return
    const nextIndex = target.templates.length
    setForm((prev) => ({
      ...prev,
      days: prev.days.map((d, i) =>
        i === dayIndex
          ? { ...d, templates: [...d.templates, createEmptyTemplate()] }
          : d,
      ),
    }))
    setOpenDay(dayIndex)
    setOpenTemplate(nextIndex)
  }

  const removeTemplate = (dayIndex, tplIndex) => {
    setForm((prev) => {
      const target = prev.days[dayIndex]
      if (!target || target.templates.length <= 1) return prev
      return {
        ...prev,
        days: prev.days.map((d, i) =>
          i === dayIndex
            ? {
                ...d,
                templates: d.templates.filter((_, ti) => ti !== tplIndex),
              }
            : d,
        ),
      }
    })
    if (openDay === dayIndex) {
      setOpenTemplate((prev) => {
        const len = form.days[dayIndex].templates.length - 1
        if (tplIndex < prev) return prev - 1
        if (tplIndex === prev) return Math.max(0, prev - 1)
        return Math.min(prev, Math.max(0, len - 1))
      })
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const nextErrors = validateForm(form)
    setErrors(nextErrors)
    if (nextErrors.length) return

    const payload = formStateToPayload(form)
    setSubmitting(true)
    try {
      await onSubmit?.(payload)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto flex w-full max-w-2xl flex-col gap-6 pb-10 sm:gap-7"
      noValidate
    >
      {/* Sticky actions */}
      <div className="sticky top-3 z-20 liquid-glass flex items-center justify-between gap-3 rounded-full px-2 py-2 pl-3">
        <Link
          to={cancelTo}
          className="inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-sm font-medium text-foreground-secondary transition-colors hover:bg-white/50 hover:text-foreground"
        >
          <ChevronLeftIcon className="size-4" />
          Back
        </Link>
        <div className="flex items-center gap-1.5">
          {canPreview ? (
            <button
              type="button"
              disabled={submitting}
              onClick={openPreview}
              className="
                inline-flex h-9 items-center rounded-full px-3.5 text-sm font-semibold
                text-foreground-secondary transition-colors
                hover:bg-white/55 hover:text-foreground disabled:opacity-55
              "
            >
              Preview
            </button>
          ) : null}
          <button
            type="submit"
            disabled={submitting}
            className="
              inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-semibold
              text-on-primary shadow-[0_6px_18px_rgb(249_115_22/0.32)]
              transition-colors hover:bg-primary-hover disabled:opacity-55
            "
          >
            {submitting ? 'Saving…' : submitLabel}
          </button>
        </div>
      </div>

      <DripPreviewModal
        open={previewOpen}
        preview={previewModel}
        onClose={closePreview}
      />

      <header className="px-1">
        <p className="text-xs font-semibold tracking-wide text-primary-700 uppercase">
          Drip campaign
        </p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {title}
        </h1>
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-foreground-muted">
          Name the campaign, then add days. Each day can hold up to{' '}
          {MAX_TEMPLATES_PER_DAY} templates.
        </p>
      </header>

      {errors.length > 0 ? (
        <div className="rounded-2xl border border-border-danger bg-danger-muted/40 px-4 py-3 text-sm text-danger-700">
          <p className="mb-1.5 font-semibold">Fix these before saving</p>
          <ul className="list-inside list-disc space-y-0.5">
            {errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* 1 · Campaign basics */}
      <section className="liquid-glass rounded-3xl p-5 sm:p-6">
        <SectionHeading
          step="1"
          title="Campaign details"
          hint="Shown on the drips list and detail page."
        />
        <div className="mt-5 flex flex-col gap-4">
          <Field label="Name">
            <input
              value={form.name}
              onChange={(e) => updateBasics('name', e.target.value)}
              placeholder="Welcome Drip"
              className={inputClass}
            />
          </Field>
          <Field label="Description">
            <textarea
              value={form.description}
              onChange={(e) => updateBasics('description', e.target.value)}
              placeholder="Who is this drip for?"
              rows={2}
              className={`${inputClass} resize-none`}
            />
          </Field>
          <Field
            label="Lead status"
            hint="Drip only sends when the lead’s status matches this value."
          >
            <select
              value={form.leadStatus}
              onChange={(e) => updateBasics('leadStatus', e.target.value)}
              disabled={submitting}
              className={inputClass}
            >
              {LEAD_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <ThumbnailField
            value={form.thumbnail}
            onChange={(next) => updateBasics('thumbnail', next)}
            inputClass={inputClass}
            disabled={submitting}
          />
        </div>
      </section>

      {/* 2 · Schedule */}
      <section>
        <div className="mb-4 flex items-end justify-between gap-3 px-1">
          <SectionHeading
            step="2"
            title="Message schedule"
            hint="Day 1 is the day a contact joins. Open a day to edit its templates."
          />
          <button
            type="button"
            onClick={addDay}
            className="shrink-0 rounded-full bg-primary px-3.5 py-2 text-sm font-semibold text-on-primary shadow-[0_6px_16px_rgb(249_115_22/0.28)] transition-colors hover:bg-primary-hover"
          >
            + Day
          </button>
        </div>

        <ol className="relative flex flex-col gap-3">
          {/* Timeline rail */}
          <span
            aria-hidden
            className="absolute top-5 bottom-5 left-[1.35rem] w-px bg-primary/20 sm:left-[1.55rem]"
          />

          {form.days.map((day, dayIndex) => (
            <li key={day.clientId} className="relative">
              <DayBlock
                dayIndex={dayIndex}
                day={day}
                isOpen={openDay === dayIndex}
                openTemplate={openDay === dayIndex ? openTemplate : 0}
                canRemoveDay={form.days.length > 1}
                onOpen={() => {
                  setOpenDay(dayIndex)
                  setOpenTemplate(0)
                }}
                onSelectTemplate={(ti) => {
                  setOpenDay(dayIndex)
                  setOpenTemplate(ti)
                }}
                onAddTemplate={() => addTemplate(dayIndex)}
                onRemoveDay={() => removeDay(dayIndex)}
                onRemoveTemplate={(ti) => removeTemplate(dayIndex, ti)}
                onUpdateTemplate={(tplClientId, patch) =>
                  updateTemplate(dayIndex, tplClientId, patch)
                }
              />
            </li>
          ))}
        </ol>
      </section>
    </form>
  )
}

function DayBlock({
  dayIndex,
  day,
  isOpen,
  openTemplate,
  canRemoveDay,
  onOpen,
  onSelectTemplate,
  onAddTemplate,
  onRemoveDay,
  onRemoveTemplate,
  onUpdateTemplate,
}) {
  const atMax = day.templates.length >= MAX_TEMPLATES_PER_DAY
  const activeIndex = Math.min(
    Math.max(0, openTemplate),
    Math.max(0, day.templates.length - 1),
  )
  const activeTpl = day.templates[activeIndex]
  const timesSummary = day.templates
    .map((t) => t.sendTime)
    .filter(Boolean)
    .join(' · ')

  return (
    <div
      className={[
        'relative ml-0 rounded-3xl transition-all',
        isOpen
          ? 'liquid-glass ring-1 ring-primary/20'
          : 'liquid-glass opacity-90 hover:opacity-100',
      ].join(' ')}
    >
      {/* Day marker on timeline */}
      <span
        aria-hidden
        className={[
          'absolute top-5 left-4 z-10 flex size-7 items-center justify-center rounded-full text-xs font-bold sm:left-5 sm:size-8 sm:text-sm',
          isOpen
            ? 'bg-primary text-on-primary shadow-[0_4px_12px_rgb(249_115_22/0.35)]'
            : 'border border-white/80 bg-white/80 text-primary-700',
        ].join(' ')}
      >
        {dayIndex + 1}
      </span>

      {/* Collapsed / header row */}
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center gap-3 py-4 pr-4 pl-14 text-left sm:pl-16 sm:pr-5"
      >
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="font-display text-base font-semibold text-foreground">
              Day {dayIndex + 1}
            </span>
            {!isOpen ? (
              <span className="rounded-full bg-white/55 px-2 py-0.5 text-[11px] font-semibold text-foreground-muted">
                {day.templates.length}{' '}
                {day.templates.length === 1 ? 'template' : 'templates'}
              </span>
            ) : null}
          </span>
          {!isOpen ? (
            <span className="mt-0.5 block truncate text-xs text-foreground-muted">
              {timesSummary || 'No send times yet'}
            </span>
          ) : (
            <span className="mt-0.5 block text-xs text-foreground-muted">
              Up to {MAX_TEMPLATES_PER_DAY} templates on this day
            </span>
          )}
        </span>
        <ChevronDownIcon
          className={[
            'size-4 shrink-0 text-foreground-muted transition-transform',
            isOpen ? 'rotate-180' : '',
          ].join(' ')}
        />
      </button>

      {isOpen ? (
        <div className="border-t border-white/50 px-4 pt-4 pb-5 sm:px-5">
          {/* Template tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {day.templates.map((tpl, ti) => {
              const selected = ti === activeIndex
              return (
                <button
                  key={tpl.clientId}
                  type="button"
                  onClick={() => onSelectTemplate(ti)}
                  className={[
                    'inline-flex max-w-44 items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors',
                    selected
                      ? 'bg-primary text-on-primary shadow-[0_4px_12px_rgb(249_115_22_/_0.28)]'
                      : 'border border-white/70 bg-white/50 text-foreground-secondary hover:bg-white/80 hover:text-foreground',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold',
                      selected
                        ? 'bg-white/25 text-on-primary'
                        : 'bg-white/70 text-foreground-muted',
                    ].join(' ')}
                  >
                    {ti + 1}
                  </span>
                  <span className="truncate">
                    {generateTemplateName(tpl)}
                  </span>
                </button>
              )
            })}

            <button
              type="button"
              onClick={onAddTemplate}
              disabled={atMax}
              title={
                atMax
                  ? `Max ${MAX_TEMPLATES_PER_DAY} templates per day`
                  : 'Add template'
              }
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-primary/35 bg-primary-muted/40 px-3 py-1.5 text-sm font-semibold text-primary-700 transition-colors hover:bg-primary-muted disabled:cursor-not-allowed disabled:opacity-40"
            >
              + Template
            </button>

            {canRemoveDay ? (
              <button
                type="button"
                onClick={onRemoveDay}
                className="ml-auto rounded-full px-2.5 py-1.5 text-xs font-semibold text-danger-700 hover:bg-danger-muted/70"
              >
                Remove day
              </button>
            ) : null}
          </div>

          {atMax ? (
            <p className="mt-2 text-xs text-foreground-muted">
              This day is full — add another day for more messages.
            </p>
          ) : null}

          {/* Single editor for selected template */}
          {activeTpl ? (
            <div className="mt-4 rounded-2xl border border-white/60 bg-white/45 p-4 sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Template {activeIndex + 1}
                    {' · '}
                    {generateTemplateName(activeTpl)}
                  </p>
                  <p className="text-xs text-foreground-muted">
                    Belongs to Day {dayIndex + 1}
                    {activeTpl.sendTime
                      ? ` · sends at ${activeTpl.sendTime}`
                      : ''}
                  </p>
                </div>
                {day.templates.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => onRemoveTemplate(activeIndex)}
                    className="rounded-full px-2.5 py-1 text-xs font-semibold text-danger-700 hover:bg-danger-muted/60"
                  >
                    Remove
                  </button>
                ) : null}
              </div>

              <TemplateFields
                key={activeTpl.clientId}
                template={activeTpl}
                onChange={(patch) =>
                  onUpdateTemplate(activeTpl.clientId, patch)
                }
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function TemplateFields({ template, onChange }) {
  const autoName = generateTemplateName(template)
  const maxVars = maxVariablesForTemplate(template)
  const varHint = template.cardEnabled
    ? 'Carousel requires exactly 1 body variable.'
    : template.headerEnabled
      ? 'Image/video header: max 1 body variable.'
      : 'Text message: first variable fills the TEXT header title; add a second for the body.'

  const toggleVariablePreset = (value) => {
    onChange((current) => {
      const list = current.variables ?? []
      if (list.includes(value)) {
        return { variables: list.filter((v) => v !== value) }
      }
      const limit = maxVariablesForTemplate(current)
      if (list.length >= limit) return {}
      return { variables: [...list, value] }
    })
  }

  const addCustomVariable = (raw) => {
    const value = raw.trim()
    if (!value) return
    onChange((current) => {
      const list = current.variables ?? []
      if (list.includes(value)) return {}
      const limit = maxVariablesForTemplate(current)
      if (list.length >= limit) return {}
      return { variables: [...list, value] }
    })
  }

  const enableCards = () => {
    const cards =
      (template.cards?.length ?? 0) < MIN_CARDS
        ? [
            ...(template.cards ?? []),
            ...Array.from(
              { length: MIN_CARDS - (template.cards?.length ?? 0) },
              () => createEmptyCard(),
            ),
          ]
        : template.cards
    onChange({
      cardEnabled: true,
      cards,
      headerEnabled: false,
      headerUrl: '',
      buttonsEnabled: false,
      buttons: [],
      variables: (template.variables ?? []).slice(0, 1),
    })
  }

  const disableCards = () => {
    onChange({
      cardEnabled: false,
      buttonsEnabled: true,
      buttons:
        (template.buttons?.length ?? 0) > 0
          ? template.buttons
          : [createEmptyButton('quick_reply')],
    })
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Template name"
          hint="Generated automatically from header, buttons, and variables."
        >
          <input
            value={autoName}
            readOnly
            className={`${inputClass} cursor-default bg-white/40 text-foreground-secondary`}
          />
        </Field>
        <Field label="Send time">
          <div className="flex flex-wrap gap-1.5">
            {TIME_PRESETS.map((t) => (
              <Chip
                key={t}
                active={template.sendTime === t}
                onClick={() => onChange({ sendTime: t })}
                compact
              >
                {t}
              </Chip>
            ))}
            <input
              type="time"
              value={template.sendTime}
              onChange={(e) => onChange({ sendTime: e.target.value })}
              className={`${inputClass} w-[7.5rem]`}
              aria-label="Custom send time"
            />
          </div>
        </Field>
      </div>

      <Divider label="Message type" />

      <div className="flex flex-wrap gap-2">
        <Chip
          active={template.headerEnabled}
          disabled={template.cardEnabled}
          onClick={() => {
            if (template.cardEnabled) return
            const next = !template.headerEnabled
            onChange({
              headerEnabled: next,
              variables: next
                ? (template.variables ?? []).slice(0, 1)
                : template.variables,
            })
          }}
        >
          Header
        </Chip>
        <Chip
          active={template.cardEnabled}
          onClick={() => {
            if (template.cardEnabled) disableCards()
            else enableCards()
          }}
        >
          Cards
        </Chip>
      </div>
      {template.cardEnabled ? (
        <p className="text-xs text-foreground-muted">
          Cards use a carousel template. Header and buttons are turned off.
        </p>
      ) : null}

      {template.headerEnabled || template.cardEnabled ? (
        <div className="flex flex-col overflow-hidden rounded-2xl border border-border-strong bg-background-elevated/70">
          {template.headerEnabled && !template.cardEnabled ? (
            <Panel title="Header">
              <div className="flex flex-col gap-4">
                <Field
                  label="Type"
                  hint="WhatsApp header media — image or video."
                >
                  <div
                    role="tablist"
                    aria-label="Header media type"
                    className="flex flex-wrap gap-1.5"
                  >
                    {HEADER_MEDIA_TYPES.map((t) => {
                      const active = template.headerType === t.value
                      return (
                        <button
                          key={t.value}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() =>
                            onChange({
                              headerType: t.value,
                              headerUrl:
                                template.headerType === t.value
                                  ? template.headerUrl
                                  : '',
                            })
                          }
                          className={[
                            'h-9 rounded-full px-3.5 text-sm font-semibold transition-colors',
                            active
                              ? 'bg-primary text-on-primary shadow-[0_4px_12px_rgb(249_115_22_/_0.28)]'
                              : 'bg-white/50 text-foreground-secondary hover:bg-white/75 hover:text-foreground',
                          ].join(' ')}
                        >
                          {t.label}
                        </button>
                      )
                    })}
                  </div>
                </Field>

                <MediaUrlField
                  key={`${template.clientId}-${template.headerType}`}
                  value={template.headerUrl}
                  onChange={(next) => onChange({ headerUrl: next })}
                  mediaType={
                    template.headerType === 'video' ? 'video' : 'image'
                  }
                  kind="header"
                  inputClass={inputClass}
                />
              </div>
            </Panel>
          ) : null}

          {template.cardEnabled ? (
            <Panel title={`Cards · ${template.cards.length} of ${MAX_CARDS}`}>
              <CardsEditor
                cards={template.cards}
                onChange={(cards) => onChange({ cards })}
              />
            </Panel>
          ) : null}
        </div>
      ) : null}

      <Divider label="Body variables" />
      <p className="text-xs text-foreground-muted">{varHint}</p>

      <div>
        <div className="flex flex-wrap gap-2">
          {VARIABLE_PRESETS.map((value) => {
            const active = template.variables.includes(value)
            const blocked =
              !active && (template.variables?.length ?? 0) >= maxVars
            return (
              <Chip
                key={value}
                active={active}
                disabled={blocked}
                onClick={() => toggleVariablePreset(value)}
              >
                {value}
              </Chip>
            )
          })}
        </div>
        {template.variables.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {template.variables.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() =>
                  onChange((current) => ({
                    variables: (current.variables ?? []).filter(
                      (v) => v !== value,
                    ),
                  }))
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background-elevated px-3 py-1.5 text-sm font-medium text-foreground shadow-sm"
                title="Tap to remove"
              >
                {value}
                <span className="text-foreground-muted">×</span>
              </button>
            ))}
          </div>
        ) : null}
        <VariableAdd
          onAdd={addCustomVariable}
          disabled={(template.variables?.length ?? 0) >= maxVars}
        />
      </div>

      {!template.cardEnabled ? (
        <>
          <Divider label="Buttons · required (max 2)" />
          <ButtonsEditor
            buttons={template.buttons ?? []}
            onChange={(buttons) => onChange({ buttons, buttonsEnabled: true })}
          />
        </>
      ) : null}
    </div>
  )
}

function CardsEditor({ cards, onChange }) {
  const atMax = cards.length >= MAX_CARDS
  const atMin = cards.length <= MIN_CARDS

  const addCard = () => {
    if (atMax) return
    onChange([...cards, createEmptyCard()])
  }

  const patch = (id, next) => {
    onChange(cards.map((c) => (c.clientId === id ? { ...c, ...next } : c)))
  }

  const remove = (id) => {
    if (atMin) return
    onChange(cards.filter((c) => c.clientId !== id))
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-foreground-muted">
          Min {MIN_CARDS} · max {MAX_CARDS} · each card needs image or video
        </p>
        <button
          type="button"
          onClick={addCard}
          disabled={atMax}
          className="text-sm font-semibold text-primary-700 hover:text-primary-hover disabled:cursor-not-allowed disabled:opacity-40"
        >
          + Add card
        </button>
      </div>

      {cards.map((card, index) => (
        <div
          key={card.clientId}
          className="rounded-xl border border-border bg-background-elevated p-3 shadow-sm"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold tracking-wide text-foreground-muted uppercase">
              Card {index + 1}
            </p>
            <button
              type="button"
              onClick={() => remove(card.clientId)}
              disabled={atMin}
              className="text-xs font-semibold text-danger-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Remove
            </button>
          </div>

          <div className="mb-3 flex flex-wrap gap-1.5">
            {HEADER_MEDIA_TYPES.map((t) => {
              const active = (card.mediaType || 'image') === t.value
              return (
                <Chip
                  key={t.value}
                  active={active}
                  compact
                  onClick={() =>
                    patch(card.clientId, {
                      mediaType: t.value,
                      url: active ? card.url : '',
                    })
                  }
                >
                  {t.label}
                </Chip>
              )
            })}
          </div>

          <div className="flex flex-col gap-3">
            <MediaUrlField
              key={`${card.clientId}-${card.mediaType || 'image'}`}
              value={card.url}
              onChange={(next) => patch(card.clientId, { url: next })}
              mediaType={card.mediaType === 'video' ? 'video' : 'image'}
              kind="header"
              inputClass={inputClass}
            />
            <Field
              label="Body"
              hint="Sent as the card body placeholder on DoubleTick."
            >
              <input
                value={card.body}
                onChange={(e) =>
                  patch(card.clientId, { body: e.target.value })
                }
                placeholder="Your journey begins today"
                className={inputClass}
              />
            </Field>
          </div>
        </div>
      ))}
    </div>
  )
}

function ButtonsEditor({ buttons, onChange }) {
  const hasVisitSite = buttons.some((b) => b.type === 'url')
  const atMax = buttons.length >= MAX_BUTTONS || hasVisitSite

  const addButton = () => {
    if (atMax) return
    onChange([...buttons, createEmptyButton('quick_reply')])
  }

  const patch = (id, next) => {
    const updated = buttons.map((b) =>
      b.clientId === id ? { ...b, ...next } : b,
    )
    // Visit site can only exist alone
    if (next.type === 'url') {
      onChange(updated.filter((b) => b.clientId === id))
      return
    }
    onChange(updated)
  }

  const remove = (id) => {
    const next = buttons.filter((b) => b.clientId !== id)
    onChange(next.length > 0 ? next : [createEmptyButton('quick_reply')])
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-foreground-muted">
          At least 1 required · Visit site = only 1 button
        </p>
        <button
          type="button"
          onClick={addButton}
          disabled={atMax}
          className="text-sm font-semibold text-primary-700 hover:text-primary-hover disabled:cursor-not-allowed disabled:opacity-40"
        >
          + Add button
        </button>
      </div>

      {buttons.map((btn) => (
        <div
          key={btn.clientId}
          className="rounded-xl border border-white/60 bg-white/55 p-3"
        >
          <div className="flex flex-wrap items-center gap-2">
            {BUTTON_TYPES.map((t) => (
              <Chip
                key={t.value}
                active={btn.type === t.value}
                onClick={() => patch(btn.clientId, { type: t.value })}
                compact
              >
                {t.label}
              </Chip>
            ))}
            <button
              type="button"
              onClick={() => remove(btn.clientId)}
              className="ml-auto text-xs font-semibold text-danger-700"
            >
              Remove
            </button>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <input
              value={btn.text}
              onChange={(e) => patch(btn.clientId, { text: e.target.value })}
              placeholder="Button label"
              className={inputClass}
            />
            {btn.type === 'url' ? (
              <input
                value={btn.url}
                onChange={(e) => patch(btn.clientId, { url: e.target.value })}
                placeholder="https://…"
                className={inputClass}
              />
            ) : null}
          </div>
        </div>
      ))}
    </div>
  )
}

function VariableAdd({ onAdd, disabled = false }) {
  const [value, setValue] = useState('')
  return (
    <div className="mt-3 flex gap-2">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            if (disabled) return
            onAdd(value)
            setValue('')
          }
        }}
        placeholder="Custom value"
        disabled={disabled}
        className={inputClass}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          onAdd(value)
          setValue('')
        }}
        className="shrink-0 rounded-full border border-border bg-background-elevated px-4 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
      >
        Add
      </button>
    </div>
  )
}

function SectionHeading({ step, title, hint }) {
  return (
    <div>
      <div className="flex items-center gap-2">
        {step ? (
          <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary-muted text-[11px] font-bold text-primary-700">
            {step}
          </span>
        ) : null}
        <h2 className="font-display text-base font-semibold text-foreground sm:text-lg">
          {title}
        </h2>
      </div>
      {hint ? (
        <p className="mt-1 text-xs leading-relaxed text-foreground-muted sm:text-sm">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

function Panel({ title, children }) {
  return (
    <div className="p-3.5 sm:p-4">
      <p className="mb-3 text-xs font-semibold tracking-wide text-foreground-muted uppercase">
        {title}
      </p>
      {children}
    </div>
  )
}

function Divider({ label }) {
  return (
    <div className="flex items-center gap-3">
      <span className="h-px flex-1 bg-white/60" />
      <span className="text-[11px] font-semibold tracking-wide text-foreground-muted uppercase">
        {label}
      </span>
      <span className="h-px flex-1 bg-white/60" />
    </div>
  )
}

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-foreground-secondary">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="mt-1.5 block text-xs text-foreground-muted">{hint}</span>
      ) : null}
    </label>
  )
}

function Chip({ active, onClick, children, compact = false, disabled = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={[
        'rounded-full font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40',
        compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-sm',
        active
          ? 'bg-primary text-on-primary shadow-[0_4px_12px_rgb(249_115_22_/_0.25)]'
          : 'border border-border bg-background-elevated text-foreground-secondary shadow-sm hover:border-border-strong hover:bg-white hover:text-foreground',
      ].join(' ')}
    >
      {children}
    </button>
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

function ChevronDownIcon({ className }) {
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
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}

const inputClass = `
  w-full rounded-2xl border border-border-strong bg-background-elevated px-3.5 py-2.5
  text-sm text-foreground outline-none shadow-sm
  placeholder:text-foreground-muted
  hover:border-secondary-300
  focus:border-border-focus focus:bg-white focus:ring-2 focus:ring-primary/25
`

export default DripForm
