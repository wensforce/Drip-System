import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { listProducts } from '../../api/products'
import { resolveTemplates } from '../../api/templates'
import { isLeadAskField } from '../../constants/leadAskFields'
import {
  DELAY_PRESETS,
  LEAD_ASK_FIELDS,
  LEAD_STATUSES,
  MAX_TEMPLATES_PER_DAY,
  TIME_PRESETS,
  applyWhatsAppTemplate,
  createEmptyDay,
  createEmptyForm,
  createEmptyTemplate,
  dripToFormState,
  buildPreviewModel,
  formatTemplateSchedule,
  formStateToPayload,
  renumberDays,
  validateForm,
} from './dripFormUtils'
import DripPreviewModal from './DripPreviewModal'
import MediaUrlField from './MediaUrlField'
import TemplateNamePicker from './TemplateNamePicker'
import ThumbnailField from './ThumbnailField'

/**
 * Shared create / edit drip builder.
 * Each day nests selected WhatsApp templates + fill values / overrides.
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
  const [products, setProducts] = useState([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsError, setProductsError] = useState(null)

  const title = mode === 'edit' ? 'Edit drip' : 'Create drip'
  const submitLabel = mode === 'edit' ? 'Save changes' : 'Create drip'
  const canPreview = validateForm(form).length === 0

  useEffect(() => {
    let cancelled = false

    const loadProducts = async () => {
      setProductsLoading(true)
      setProductsError(null)
      try {
        const data = await listProducts({ page: 1 })
        if (cancelled) return
        setProducts(data?.items ?? [])
      } catch (err) {
        if (cancelled) return
        setProducts([])
        setProductsError(err)
      } finally {
        if (!cancelled) setProductsLoading(false)
      }
    }

    loadProducts()
    return () => {
      cancelled = true
    }
  }, [])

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
            if ('askVars' in patch) {
              next.askVars = [...(patch.askVars ?? [])]
            }
            if ('variableSlots' in patch) {
              next.variableSlots = (patch.variableSlots ?? []).map((s) => ({
                ...s,
              }))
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
            label="Product"
            hint="Which product this campaign is for."
          >
            <select
              value={form.productId}
              onChange={(e) => updateBasics('productId', e.target.value)}
              disabled={submitting || productsLoading}
              className={inputClass}
            >
              <option value="">
                {productsLoading
                  ? 'Loading products…'
                  : productsError
                    ? 'Failed to load products'
                    : 'Select a product'}
              </option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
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
            hint="Day 1 can use fixed time or delay after the previous send. From day 2, every template needs a fixed send time."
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
  const allowDelay = dayIndex === 0
  const timesSummary = day.templates
    .map((t) => formatTemplateSchedule(t))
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
              {allowDelay
                ? ' · fixed time or delay'
                : ' · fixed send time only'}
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
        <div className="border-t border-secondary-200/80 bg-background-muted/35 px-4 pt-4 pb-5 sm:px-5">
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
                      : 'border border-secondary-300 bg-white text-foreground-secondary shadow-sm hover:border-secondary-400 hover:text-foreground',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold',
                      selected
                        ? 'bg-white/25 text-on-primary'
                        : 'bg-secondary-100 text-foreground-muted',
                    ].join(' ')}
                  >
                    {ti + 1}
                  </span>
                  <span className="truncate">
                    {tpl.templateName || `Template ${ti + 1}`}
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
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-primary/50 bg-primary-muted/50 px-3 py-1.5 text-sm font-semibold text-primary-700 transition-colors hover:bg-primary-muted disabled:cursor-not-allowed disabled:opacity-40"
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
            <div className="mt-4 rounded-2xl border border-secondary-300 bg-white p-4 shadow-sm sm:p-5">
              <div className="mb-5 flex items-center justify-between gap-2 border-b border-secondary-200 pb-4">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Template {activeIndex + 1}
                    {activeTpl.templateName
                      ? ` · ${activeTpl.templateName}`
                      : ''}
                  </p>
                  <p className="mt-0.5 text-xs text-foreground-muted">
                    Belongs to Day {dayIndex + 1}
                    {formatTemplateSchedule(activeTpl)
                      ? ` · ${
                          activeTpl.timingType === 'delayed'
                            ? `sends ${formatTemplateSchedule(activeTpl)} after previous`
                            : `sends at ${formatTemplateSchedule(activeTpl)}`
                        }`
                      : ''}
                  </p>
                </div>
                {day.templates.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => onRemoveTemplate(activeIndex)}
                    className="rounded-full border border-border-danger bg-danger-muted/30 px-2.5 py-1 text-xs font-semibold text-danger-700 hover:bg-danger-muted/60"
                  >
                    Remove
                  </button>
                ) : null}
              </div>

              <TemplateFields
                key={activeTpl.clientId}
                template={activeTpl}
                dayIndex={dayIndex}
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

function TemplateFields({ template, dayIndex = 0, onChange }) {
  const [query, setQuery] = useState(template.templateName || '')
  const [resolving, setResolving] = useState(false)
  const allowDelay = dayIndex === 0
  const timingType =
    allowDelay && template.timingType === 'delayed' ? 'delayed' : 'fixed'

  // Day 2+ cannot keep a delayed schedule if data was loaded that way.
  useEffect(() => {
    if (!allowDelay && template.timingType === 'delayed') {
      onChange({ timingType: 'fixed', sendTime: template.sendTime || '10:00' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- coerce once when day forbids delay
  }, [allowDelay, template.timingType])

  // Edit mode: rehydrate slots from DoubleTick when we already have a name
  useEffect(() => {
    const name = String(template.templateName || '').trim()
    if (!name) return undefined
    if ((template.variableSlots ?? []).length > 0) return undefined

    let cancelled = false
    setResolving(true)
    resolveTemplates([name], { status: 'ALL' })
      .then((map) => {
        if (cancelled) return
        const dt = map?.[name]
        if (!dt) return
        onChange((current) => applyWhatsAppTemplate(current, dt))
      })
      .finally(() => {
        if (!cancelled) setResolving(false)
      })

    return () => {
      cancelled = true
    }
    // Only rehydrate when name is set without slots
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template.clientId, template.templateName])

  const selectTemplate = (dt) => {
    setQuery(dt.name || '')
    onChange((current) => applyWhatsAppTemplate(current, dt))
  }

  const clearTemplate = () => {
    setQuery('')
    onChange({
      ...createEmptyTemplate(),
      clientId: template.clientId,
      timingType,
      sendTime: template.sendTime || '10:00',
      delayMinutes: template.delayMinutes ?? 60,
    })
  }

  const setTimingType = (next) => {
    if (next === 'delayed' && !allowDelay) return
    onChange({
      timingType: next,
      ...(next === 'delayed'
        ? { delayMinutes: Number(template.delayMinutes) >= 0 ? Number(template.delayMinutes) : 60 }
        : { sendTime: template.sendTime || '10:00' }),
    })
  }

  const setVariableAt = (index, value) => {
    onChange((current) => {
      const next = [...(current.variables ?? [])]
      while (next.length <= index) next.push('')
      next[index] = value
      return { variables: next }
    })
  }

  const setAskVarAt = (index, askKey) => {
    onChange((current) => {
      const nextAsk = [...(current.askVars ?? [])]
      const nextVars = [...(current.variables ?? [])]
      while (nextAsk.length <= index) nextAsk.push(null)
      while (nextVars.length <= index) nextVars.push('')
      nextAsk[index] = askKey
      if (askKey) nextVars[index] = ''
      return { askVars: nextAsk, variables: nextVars }
    })
  }

  const hasSelection = Boolean(String(template.templateName || '').trim())
  const slots = template.variableSlots ?? []

  return (
    <div className="flex flex-col gap-6">
      <FormSection title="WhatsApp template">
        <TemplateNamePicker
          value={query}
          selectedName={template.templateName}
          onQueryChange={setQuery}
          onSelect={selectTemplate}
          onClear={clearTemplate}
          disabled={resolving}
          inputClass={inputClass}
        />
      </FormSection>

      <FormSection
        title="Send timing"
        hint={
          allowDelay
            ? 'Fixed clock time on day 1, or delay after enrollment / the previous template.'
            : 'From day 2, the first (and every) template must use a fixed send time.'
        }
      >
        {allowDelay ? (
          <div className="mb-3 flex flex-wrap gap-2">
            <Chip
              active={timingType === 'fixed'}
              onClick={() => setTimingType('fixed')}
              compact
            >
              Fixed time
            </Chip>
            <Chip
              active={timingType === 'delayed'}
              onClick={() => setTimingType('delayed')}
              compact
            >
              Delay after previous
            </Chip>
          </div>
        ) : null}

        {timingType === 'delayed' ? (
          <div className="flex flex-wrap items-center gap-2">
            {DELAY_PRESETS.map((p) => (
              <Chip
                key={p.minutes}
                active={Number(template.delayMinutes) === p.minutes}
                onClick={() => onChange({ delayMinutes: p.minutes })}
                compact
              >
                {p.label}
              </Chip>
            ))}
            <label className="flex items-center gap-1.5 text-xs font-semibold text-foreground-muted">
              Custom
              <input
                type="number"
                min={0}
                step={1}
                value={
                  Number.isFinite(Number(template.delayMinutes))
                    ? Number(template.delayMinutes)
                    : 60
                }
                onChange={(e) =>
                  onChange({
                    delayMinutes: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                  })
                }
                className={`${inputClass} w-[6.5rem]`}
                aria-label="Delay in minutes"
              />
              <span>min</span>
            </label>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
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
              value={template.sendTime || '10:00'}
              onChange={(e) => onChange({ sendTime: e.target.value })}
              className={`${inputClass} w-[8rem]`}
              aria-label="Custom send time"
            />
          </div>
        )}
      </FormSection>

      {resolving ? (
        <p className="text-sm text-foreground-muted">Loading template fields…</p>
      ) : null}

      {!hasSelection ? (
        <p className="rounded-xl border border-dashed border-secondary-300 bg-background-muted/50 px-4 py-8 text-center text-sm text-foreground-muted">
          Select a template to fill variables, header media, and buttons.
        </p>
      ) : (
        <>
          {slots.length > 0 ? (
            <FormSection
              title="Template variables"
              hint="Type a fixed value, or map the slot to lead data filled when the drip runs."
            >
              <div className="flex flex-col gap-3">
                {slots.map((slot, index) => {
                  const askKey = template.askVars?.[index] ?? null
                  const fromLead = isLeadAskField(askKey)
                  return (
                    <div
                      key={`${slot.scope}-${slot.key}-${index}`}
                      className="rounded-xl border border-secondary-300 bg-background-muted/40 p-3.5 sm:p-4"
                    >
                      <Field label={slot.label}>
                        <input
                          value={fromLead ? '' : (template.variables?.[index] ?? '')}
                          onChange={(e) => setVariableAt(index, e.target.value)}
                          placeholder={
                            fromLead
                              ? `Filled from ${askKey} at send time`
                              : `Value for {{${slot.key}}}`
                          }
                          disabled={fromLead}
                          className={`${inputClass} disabled:cursor-not-allowed disabled:bg-secondary-100 disabled:opacity-80`}
                        />
                      </Field>
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-secondary-200 pt-3">
                        <span className="mr-1 text-[0.7rem] font-semibold tracking-wide text-foreground-muted uppercase">
                          From lead
                        </span>
                        <Chip
                          compact
                          active={!fromLead}
                          onClick={() => setAskVarAt(index, null)}
                        >
                          Fixed value
                        </Chip>
                        {LEAD_ASK_FIELDS.map((field) => (
                          <Chip
                            key={field.value}
                            compact
                            active={askKey === field.value}
                            onClick={() => setAskVarAt(index, field.value)}
                          >
                            {field.label}
                          </Chip>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            </FormSection>
          ) : (
            <p className="rounded-xl border border-secondary-200 bg-background-muted/30 px-3 py-2.5 text-xs text-foreground-muted">
              This template has no body/header variables.
            </p>
          )}

          {template.headerEnabled && !template.cardEnabled ? (
            <FormSection
              title="Header media"
              hint={`Override the ${template.headerType || 'image'} URL used when sending this step.`}
            >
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
            </FormSection>
          ) : null}

          {template.cardEnabled ? (
            <FormSection title={`Cards · ${template.cards?.length ?? 0}`}>
              <CardsEditor
                cards={template.cards ?? []}
                onChange={(cards) => onChange({ cards })}
              />
            </FormSection>
          ) : null}

          {!template.cardEnabled && (template.buttons?.length ?? 0) > 0 ? (
            <FormSection
              title="Buttons"
              hint="Labels come from the template. You can override URL button links."
            >
              <ButtonsEditor
                buttons={template.buttons ?? []}
                onChange={(buttons) =>
                  onChange({ buttons, buttonsEnabled: true })
                }
              />
            </FormSection>
          ) : null}
        </>
      )}
    </div>
  )
}

function CardsEditor({ cards, onChange }) {
  const scrollerRef = useRef(null)
  const [active, setActive] = useState(0)
  const total = cards.length

  const patch = (id, next) => {
    onChange(cards.map((c) => (c.clientId === id ? { ...c, ...next } : c)))
  }

  const syncActiveFromScroll = () => {
    const el = scrollerRef.current
    if (!el || total === 0) return
    const slide = el.querySelector('[data-card-slide]')
    if (!slide) return
    const slideWidth = slide.getBoundingClientRect().width
    const gap = 12
    const index = Math.round(el.scrollLeft / (slideWidth + gap))
    setActive(Math.min(Math.max(0, index), total - 1))
  }

  const goTo = (index) => {
    const el = scrollerRef.current
    if (!el || total === 0) return
    const next = Math.min(Math.max(0, index), total - 1)
    const slide = el.querySelectorAll('[data-card-slide]')[next]
    if (!slide) return
    el.scrollTo({ left: slide.offsetLeft, behavior: 'smooth' })
    setActive(next)
  }

  useEffect(() => {
    setActive((prev) => Math.min(prev, Math.max(0, total - 1)))
  }, [total])

  if (total === 0) {
    return (
      <p className="text-xs text-foreground-muted">No cards on this template.</p>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-foreground-muted">
          Swipe cards · override media URLs and body text
        </p>
        <p className="shrink-0 text-xs font-semibold text-foreground-secondary">
          Card {active + 1} / {total}
        </p>
      </div>

      <div className="relative">
        {total > 1 ? (
          <>
            <button
              type="button"
              aria-label="Previous card"
              disabled={active <= 0}
              onClick={() => goTo(active - 1)}
              className="
                absolute top-1/2 left-0 z-10 flex size-8 -translate-x-1 -translate-y-1/2
                items-center justify-center rounded-full border border-secondary-300
                bg-white text-foreground shadow-sm transition-colors
                hover:bg-secondary-50 disabled:cursor-not-allowed disabled:opacity-35
              "
            >
              <ChevronLeftIcon className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Next card"
              disabled={active >= total - 1}
              onClick={() => goTo(active + 1)}
              className="
                absolute top-1/2 right-0 z-10 flex size-8 translate-x-1 -translate-y-1/2
                items-center justify-center rounded-full border border-secondary-300
                bg-white text-foreground shadow-sm transition-colors
                hover:bg-secondary-50 disabled:cursor-not-allowed disabled:opacity-35
              "
            >
              <ChevronRightIcon className="size-4" />
            </button>
          </>
        ) : null}

        <div
          ref={scrollerRef}
          onScroll={syncActiveFromScroll}
          className="
            flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth
            pb-1 [-ms-overflow-style:none] [scrollbar-width:none]
            [&::-webkit-scrollbar]:hidden
          "
        >
          {cards.map((card, index) => (
            <div
              key={card.clientId}
              data-card-slide
              className="
                w-[min(100%,22rem)] shrink-0 snap-start rounded-xl border
                border-secondary-300 bg-white p-3.5 shadow-sm
                sm:w-[min(88%,24rem)]
              "
            >
              <p className="mb-3 text-xs font-semibold tracking-wide text-foreground-muted uppercase">
                Card {index + 1}
                {' · '}
                {card.mediaType === 'video' ? 'Video' : 'Image'}
              </p>

              <div className="flex flex-col gap-3">
                <MediaUrlField
                  key={`${card.clientId}-${card.mediaType || 'image'}`}
                  value={card.url}
                  onChange={(next) => patch(card.clientId, { url: next })}
                  mediaType={card.mediaType === 'video' ? 'video' : 'image'}
                  kind="header"
                  inputClass={inputClass}
                />
                <Field label="Body override">
                  <input
                    value={card.body}
                    onChange={(e) =>
                      patch(card.clientId, { body: e.target.value })
                    }
                    placeholder="Optional card body value"
                    className={inputClass}
                  />
                </Field>
              </div>
            </div>
          ))}
        </div>
      </div>

      {total > 1 ? (
        <div className="flex items-center justify-center gap-1.5">
          {cards.map((card, index) => (
            <button
              key={card.clientId}
              type="button"
              aria-label={`Go to card ${index + 1}`}
              aria-current={index === active ? 'true' : undefined}
              onClick={() => goTo(index)}
              className={[
                'size-2 rounded-full transition-all',
                index === active
                  ? 'w-5 bg-primary'
                  : 'bg-secondary-300 hover:bg-secondary-400',
              ].join(' ')}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}

function ButtonsEditor({ buttons, onChange }) {
  const patch = (id, next) => {
    onChange(
      buttons.map((b) => (b.clientId === id ? { ...b, ...next } : b)),
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {buttons.map((btn, index) => (
        <div
          key={btn.clientId}
          className="rounded-xl border border-secondary-300 bg-white p-3.5 shadow-sm"
        >
          <p className="mb-2 text-[11px] font-semibold tracking-wide text-foreground-muted uppercase">
            Button {index + 1}
            {' · '}
            {btn.type === 'url' ? 'URL' : 'Quick reply'}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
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
                placeholder="https://… (override)"
                className={inputClass}
              />
            ) : (
              <p className="flex items-center text-xs text-foreground-muted">
                Quick reply — no URL override
              </p>
            )}
          </div>
        </div>
      ))}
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

function FormSection({ title, hint, children }) {
  return (
    <section className="rounded-xl border border-secondary-200 bg-background-muted/25 p-3.5 sm:p-4">
      <div className="mb-3">
        <h3 className="text-xs font-semibold tracking-wide text-foreground-secondary uppercase">
          {title}
        </h3>
        {hint ? (
          <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
            {hint}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  )
}

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-foreground">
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

function ChevronRightIcon({ className }) {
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
      <path d="M9 6l6 6-6 6" />
    </svg>
  )
}

const inputClass = `
  w-full rounded-xl border border-secondary-300 bg-white px-3.5 py-2.5
  text-sm text-foreground outline-none shadow-sm
  placeholder:text-foreground-muted
  hover:border-secondary-400
  focus:border-border-focus focus:ring-2 focus:ring-primary/25
`

export default DripForm
