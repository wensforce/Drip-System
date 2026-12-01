import {
  LEAD_ASK_FIELDS,
  isLeadAskField,
} from '../../constants/leadAskFields'

export { LEAD_ASK_FIELDS }

const uid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

export const MAX_TEMPLATES_PER_DAY = 3
export const MIN_CARDS = 2
export const MAX_CARDS = 10
export const MAX_BUTTONS = 2

export const VARIABLE_PRESETS = ['name', 'company', 'product', 'phone']

export const BUTTON_TYPES = [
  { value: 'quick_reply', label: 'Quick reply' },
  { value: 'url', label: 'Visit site' },
]

/** Fixed send times as wall-clock HH:mm (stored as UTC hours — see timeInputToIso). */
export const TIME_PRESETS = ['10:00', '12:00', '15:00', '18:00', '20:00']

/** Delay options for day-1 follow-ups (minutes after previous send / enrollment). */
export const DELAY_PRESETS = [
  { minutes: 30, label: '30 min' },
  { minutes: 60, label: '1 hr' },
  { minutes: 120, label: '2 hr' },
  { minutes: 240, label: '4 hr' },
  { minutes: 1440, label: '1 day' },
]

/** Human label for a template’s schedule (fixed clock or +delay). */
export function formatTemplateSchedule(tpl) {
  if (tpl?.timingType === 'delayed') {
    const m = Number(tpl.delayMinutes)
    if (!Number.isFinite(m) || m < 0) return 'Delay'
    const preset = DELAY_PRESETS.find((p) => p.minutes === m)
    if (preset) return `+${preset.label}`
    if (m < 60) return `+${m} min`
    if (m % 60 === 0) return `+${m / 60} hr`
    return `+${m} min`
  }
  return tpl?.sendTime || null
}

/** Root-level CRM lead status that must match before this drip can send. */
export const LEAD_STATUSES = [
  { value: 'send_deck', label: 'Send deck' },
  { value: 'package_deck', label: 'Package deck' },
  { value: 'send_estimation', label: 'Send Estimation' },
]

export const HEADER_MEDIA_TYPES = [
  { value: 'image', label: 'Image' },
  { value: 'video', label: 'Video' },
]

export function createEmptyButton(type = 'quick_reply') {
  return {
    clientId: uid(),
    type,
    text: '',
    url: '',
  }
}

export function createEmptyCard(mediaType = 'image') {
  return {
    clientId: uid(),
    mediaType,
    body: '',
    url: '',
  }
}

export function createEmptyTemplate() {
  return {
    clientId: uid(),
    templateName: '',
    /** `fixed` = clock on this day; `delayed` = minutes after previous send (day 1 only). */
    timingType: 'fixed',
    sendTime: '10:00',
    delayMinutes: 60,
    headerEnabled: false,
    headerType: 'image',
    headerUrl: '',
    /** Ordered fill values matching `variableSlots`. */
    variables: [],
    /**
     * Parallel to `variables` / `variableSlots`.
     * null = typed literal; otherwise a lead field key (e.g. `customer.name`).
     */
    askVars: [],
    /** Labels/keys from the selected WhatsApp template (UI only). */
    variableSlots: [],
    buttonsEnabled: true,
    buttons: [],
    cardEnabled: false,
    cards: [],
  }
}

function findComponent(components, type) {
  return (components ?? []).find(
    (c) => String(c?.type || '').toUpperCase() === type,
  )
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

function countComponentVariables(comp) {
  if (!comp) return 0
  if (Array.isArray(comp.variables) && comp.variables.length > 0) {
    return comp.variables.length
  }
  return extractPlaceholders(comp.text).length
}

function exampleMediaUrl(comp) {
  const fromVar = comp?.variables?.[0]?.mediaUrl
  if (fromVar) return String(fromVar)
  const link = comp?.example?.link ?? comp?.example?.url
  return link ? String(link) : ''
}

/**
 * Derive campaign form fields from a DoubleTick WhatsApp template.
 * @param {object} dtTemplate
 */
export function analyzeWhatsAppTemplate(dtTemplate) {
  const components = dtTemplate?.components ?? []
  const headerComp = findComponent(components, 'HEADER')
  const bodyComp = findComponent(components, 'BODY')
  const buttonComp =
    findComponent(components, 'BUTTON') ||
    findComponent(components, 'BUTTONS')
  const carouselComp = findComponent(components, 'CAROUSEL')

  const headerFormat = String(headerComp?.format || '').toUpperCase()
  const isCarousel = Boolean(carouselComp) || /carousel/i.test(String(dtTemplate?.name || ''))
  const hasMediaHeader =
    !isCarousel && (headerFormat === 'IMAGE' || headerFormat === 'VIDEO')
  const hasTextHeader = !isCarousel && headerFormat === 'TEXT'
  const headerMediaType = headerFormat === 'VIDEO' ? 'video' : 'image'

  const variableSlots = []
  // TEXT header vars only from real {{placeholders}} in header text — never from
  // DoubleTick example `variables` (those invent false header slots / steal askVars).
  if (hasTextHeader) {
    const keys = extractPlaceholders(headerComp?.text)
    for (let i = 0; i < keys.length; i += 1) {
      const key = keys[i] || String(i + 1)
      variableSlots.push({
        key,
        scope: 'header',
        label: `Header {{${key}}}`,
      })
    }
  }

  {
    const keys = extractPlaceholders(bodyComp?.text)
    const count = Math.max(keys.length, countComponentVariables(bodyComp))
    for (let i = 0; i < count; i += 1) {
      const key = keys[i] || String(i + 1)
      variableSlots.push({
        key,
        scope: 'body',
        label: `Body {{${key}}}`,
      })
    }
  }

  const dtButtons = buttonComp?.buttons ?? dtTemplate?.buttons ?? []
  const buttons = (isCarousel ? [] : dtButtons).map((b) => {
    const type = String(b.type || '').toUpperCase() === 'URL' ? 'url' : 'quick_reply'
    return {
      clientId: uid(),
      type,
      text: String(b.text || ''),
      url: String(b.url || b.example || ''),
      fromTemplate: true,
    }
  })

  const dtCards = Array.isArray(carouselComp?.cards) ? carouselComp.cards : []
  const cards = dtCards.map((card, index) => {
    const comps = card?.components ?? []
    const cardHeader = findComponent(comps, 'HEADER')
    const cardBody = findComponent(comps, 'BODY')
    const format = String(cardHeader?.format || 'IMAGE').toUpperCase()
    return {
      clientId: uid(),
      mediaType: format === 'VIDEO' ? 'video' : 'image',
      body: String(cardBody?.text || '').replace(/\{\{[^}]+\}\}/g, '').trim() || '',
      url: exampleMediaUrl(cardHeader),
      index,
    }
  })

  return {
    name: String(dtTemplate?.name || '').trim(),
    language: dtTemplate?.language || null,
    status: dtTemplate?.status || null,
    isCarousel,
    hasMediaHeader,
    hasTextHeader,
    headerMediaType,
    exampleHeaderUrl: exampleMediaUrl(headerComp),
    variableSlots,
    buttons,
    cards,
  }
}

/**
 * Apply a selected WhatsApp template onto a form template row.
 * Preserves sendTime and any already-entered values when slot count matches.
 */
export function applyWhatsAppTemplate(formTpl, dtTemplate) {
  const meta = analyzeWhatsAppTemplate(dtTemplate)
  const prevVars = formTpl?.variables ?? []
  const prevAsk = formTpl?.askVars ?? []
  const prevButtons = formTpl?.buttons ?? []
  const prevCards = formTpl?.cards ?? []

  const buttons = meta.buttons.map((b, i) => {
    const prev = prevButtons[i]
    return {
      ...b,
      text: prev?.text?.trim() ? prev.text : b.text,
      url: prev?.url?.trim() ? prev.url : b.url,
    }
  })

  let cards = []
  if (meta.isCarousel) {
    const base =
      meta.cards.length > 0
        ? meta.cards
        : [createEmptyCard(), createEmptyCard()]
    cards = base.map((c, i) => {
      const prev = prevCards[i]
      return {
        ...c,
        url: prev?.url?.trim() ? prev.url : c.url,
        body: prev?.body?.trim() ? prev.body : c.body,
        mediaType: prev?.mediaType || c.mediaType,
      }
    })
  }

  return {
    templateName: meta.name,
    headerEnabled: meta.hasMediaHeader,
    headerType: meta.headerMediaType,
    headerUrl: meta.hasMediaHeader
      ? formTpl?.headerUrl || meta.exampleHeaderUrl || ''
      : '',
    variableSlots: meta.variableSlots,
    variables: meta.variableSlots.map((_, i) =>
      prevVars[i] != null ? String(prevVars[i]) : '',
    ),
    askVars: meta.variableSlots.map((_, i) => {
      const key = prevAsk[i]
      return isLeadAskField(key) ? key : null
    }),
    buttonsEnabled: !meta.isCarousel,
    buttons,
    cardEnabled: meta.isCarousel,
    cards,
  }
}

export function createEmptyDay(dayNumber = 1) {
  return {
    clientId: uid(),
    dayNumber,
    templates: [createEmptyTemplate()],
  }
}

export function createEmptyForm() {
  return {
    name: '',
    description: '',
    thumbnail: '',
    productId: '',
    leadStatus: LEAD_STATUSES[0].value,
    days: [createEmptyDay(1)],
  }
}

/**
 * Read wall-clock HH:mm from stored sendTime.
 * Server convention: UTC h/m on the Date ARE the intended wall clock (not browser local).
 */
function isoToTimeInput(iso) {
  if (!iso) return '10:00'
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return '10:00'
    const hh = String(d.getUTCHours()).padStart(2, '0')
    const mm = String(d.getUTCMinutes()).padStart(2, '0')
    return `${hh}:${mm}`
  } catch {
    return '10:00'
  }
}

/**
 * Encode wall-clock HH:mm into ISO with those hours in UTC.
 * Avoids setHours() (local TZ) which shifted IST 10:01 → UTC 04:31 and failed the 10:00–21:00 window.
 */
function timeInputToIso(time) {
  if (!time) return null
  const [h, m] = String(time)
    .split(':')
    .map((part) => Number(part))
  if (Number.isNaN(h) || Number.isNaN(m)) return null
  const d = new Date()
  d.setUTCHours(h, m, 0, 0)
  return d.toISOString()
}

/** Normalize API variables → string[] (values only). */
function normalizeVariables(variables) {
  if (!variables) return []
  if (Array.isArray(variables)) {
    return [...new Set(variables.map((v) => String(v).trim()).filter(Boolean))]
  }
  if (typeof variables === 'object') {
    return [
      ...new Set(
        Object.values(variables)
          .map((v) => (v == null ? '' : String(v).trim()))
          .filter(Boolean),
      ),
    ]
  }
  return []
}

function filledVariables(tpl) {
  return (tpl.variables ?? []).map((v) => String(v).trim()).filter(Boolean)
}

function variablesToPayload(values) {
  const cleaned = (values ?? [])
    .map((v) => String(v).trim())
    .filter(Boolean)
  return cleaned.length > 0 ? cleaned : null
}

export function normalizeMediaType(raw) {
  const value = String(raw || '').toLowerCase()
  if (value === 'video') return 'video'
  if (value === 'image' || value === 'img') return 'image'
  return null
}

function headerSlotCount(tpl) {
  const slots = tpl.variableSlots ?? []
  if (slots.length === 0) return 0
  return slots.filter((s) => s.scope === 'header').length
}

/**
 * DoubleTick header for a step.
 * - Media header → `{ type: "image"|"video", url }`
 * - TEXT header slots → `{ type: "TEXT", placeholder }` from the first header value
 * @see https://docs.doubletick.io/reference/outgoing-messages-whatsapp-template
 */
function buildHeader(tpl) {
  if (tpl.cardEnabled) return null

  if (tpl.headerEnabled) {
    const url = (tpl.headerUrl ?? '').trim()
    if (!url) return null
    const type = normalizeMediaType(tpl.headerType) || 'image'
    return { type, url }
  }

  const headerCount = headerSlotCount(tpl)
  if (headerCount === 0) return null

  const vars = tpl.variables ?? []
  const askVars = tpl.askVars ?? []
  const headerAsk = isLeadAskField(askVars[0]) ? askVars[0] : null
  const placeholder = String(vars[0] ?? '').trim()

  if (!placeholder && !headerAsk) return null

  return {
    type: 'TEXT',
    placeholder: placeholder || '',
    ...(headerAsk ? { askVar: headerAsk } : {}),
  }
}

/** Body placeholders — excludes TEXT header slot values when present. */
function bodyVariablesForPayload(tpl) {
  const vars = (tpl.variables ?? []).map((v) => String(v).trim())
  const askVars = tpl.askVars ?? []
  const headerCount = headerSlotCount(tpl)
  const stripHeader =
    !tpl.cardEnabled && !tpl.headerEnabled && headerCount > 0
  const bodyVars = stripHeader ? vars.slice(headerCount) : vars
  const bodyAsk = stripHeader ? askVars.slice(headerCount) : askVars

  // Keep empty slots that are lead-mapped so indices stay aligned with askVars.
  const cleaned = bodyVars.map((v, i) => {
    if (isLeadAskField(bodyAsk[i])) return v || ''
    return v
  })
  const hasAsk = bodyAsk.some((k) => isLeadAskField(k))
  if (hasAsk) return cleaned
  const literals = cleaned.filter((v) => v.trim())
  return literals.length > 0 ? literals : null
}

/** Parallel askVars for body slots (nulls kept for index alignment). */
function bodyAskVarsForPayload(tpl) {
  const askVars = tpl.askVars ?? []
  const headerCount = headerSlotCount(tpl)
  const stripHeader =
    !tpl.cardEnabled && !tpl.headerEnabled && headerCount > 0
  const bodyAsk = (stripHeader ? askVars.slice(headerCount) : askVars).map(
    (k) => (isLeadAskField(k) ? k : null),
  )
  return bodyAsk.some((k) => k != null) ? bodyAsk : null
}

function filledButtons(tpl) {
  return (tpl.buttons ?? []).filter((b) => String(b.text ?? '').trim())
}

function hasVisitSiteButton(buttons) {
  return buttons.some((b) => b.type === 'url')
}

/** Expected variable count from selected template slots (fallback for legacy). */
export function maxVariablesForTemplate(tpl) {
  if (Array.isArray(tpl.variableSlots) && tpl.variableSlots.length > 0) {
    return tpl.variableSlots.length
  }
  if (tpl.cardEnabled) return 1
  if (tpl.headerEnabled) return 1
  return 2
}

/** Min variables required for the current template mode. */
export function minVariablesForTemplate(tpl) {
  if (Array.isArray(tpl.variableSlots) && tpl.variableSlots.length > 0) {
    return tpl.variableSlots.length
  }
  if (tpl.cardEnabled) return 1
  if (tpl.headerEnabled) return 0
  return 1
}

/**
 * Auto template name.
 * Examples:
 *  drip_video_btn_1_quick
 *  drip_image_btn_visit_site
 *  drip_text_btn_2_quick_1_body
 *  drip_carousel_3_cards_1_body
 */
export function generateTemplateName(tpl) {
  if (tpl.cardEnabled) {
    const count = Math.min(
      MAX_CARDS,
      Math.max(MIN_CARDS, (tpl.cards ?? []).length || MIN_CARDS),
    )
    return `drip_carousel_${count}_cards_1_body`
  }

  let media = 'text'
  if (tpl.headerEnabled) {
    media = normalizeMediaType(tpl.headerType) === 'video' ? 'video' : 'image'
  }

  const buttons = filledButtons(tpl)
  let btnPart = 'btn_1_quick'
  if (hasVisitSiteButton(buttons) || hasVisitSiteButton(tpl.buttons ?? [])) {
    btnPart = 'btn_visit_site'
  } else if (buttons.length >= 2) {
    btnPart = 'btn_2_quick'
  } else if (buttons.length === 1) {
    btnPart = 'btn_1_quick'
  } else if ((tpl.buttons ?? []).length >= 2) {
    btnPart = 'btn_2_quick'
  }

  let name = `drip_${media}_${btnPart}`

  const varCount = filledVariables(tpl).length
  if (media === 'text') {
    // Match form chips: 1 var → _1_body, 2 vars → _2_body
    name += `_${varCount >= 2 ? 2 : 1}_body`
  } else if (varCount >= 1) {
    name += `_1_body`
  }

  return name
}

function normalizeCards(step) {
  const fromArray = Array.isArray(step.cards)
    ? step.cards
    : Array.isArray(step.card)
      ? step.card
      : null

  let list = []
  if (fromArray) {
    list = fromArray
  } else if (step.card && typeof step.card === 'object') {
    list = [step.card]
  }

  const cards = list
    .map((c) => ({
      clientId: uid(),
      mediaType:
        normalizeMediaType(c?.type ?? c?.mediaType) ||
        (c?.url || c?.mediaUrl ? 'image' : 'image'),
      body: c?.body ?? '',
      url: c?.url ?? c?.mediaUrl ?? '',
    }))
    .slice(0, MAX_CARDS)

  while (cards.length < MIN_CARDS) {
    cards.push(createEmptyCard())
  }

  return cards
}

function buildCards(tpl) {
  if (!tpl.cardEnabled) return null
  const cards = (tpl.cards ?? [])
    .map((c) => {
      const body = (c.body ?? '').trim()
      const url = (c.url ?? '').trim()
      const type = normalizeMediaType(c.mediaType) || 'image'
      if (!body && !url) return null
      return {
        type,
        ...(body ? { body } : {}),
        ...(url ? { url } : {}),
      }
    })
    .filter(Boolean)
    .slice(0, MAX_CARDS)

  return cards.length > 0 ? cards : null
}

function stepToTemplate(step) {
  const cards = normalizeCards(step)
  const hasCards = Boolean(
    (Array.isArray(step.cards) && step.cards.length > 0) ||
      (Array.isArray(step.card) && step.card.length > 0) ||
      step.card?.body ||
      step.card?.url,
  )

  const headerUrl = step.header?.url ?? step.header?.mediaUrl ?? ''
  const mediaHeaderType = normalizeMediaType(step.header?.type)
  const isMediaHeader = Boolean(headerUrl) || Boolean(mediaHeaderType)
  const headerType = mediaHeaderType || 'image'
  const buttons = (step.buttons ?? []).map((b) => ({
    clientId: uid(),
    type: b.type === 'url' ? 'url' : 'quick_reply',
    text: b.text ?? '',
    url: b.url ?? '',
  }))

  // TEXT header placeholder sits ahead of body variables in the form list
  let variables = Array.isArray(step.variables)
    ? step.variables.map((v) => (v == null ? '' : String(v)))
    : normalizeVariables(step.variables)
  let askVars = Array.isArray(step.askVars)
    ? step.askVars.map((k) => (isLeadAskField(k) ? k : null))
    : []

  if (!hasCards && !isMediaHeader && step.header) {
    const ph = step.header.placeholder ?? step.header.text ?? null
    const headerAsk = isLeadAskField(step.header.askVar)
      ? step.header.askVar
      : null
    const headerValue =
      ph != null && String(ph).trim() ? String(ph).trim() : ''
    if (headerValue || headerAsk) {
      variables = [headerValue, ...variables]
      askVars = [headerAsk, ...askVars]
    }
  }

  while (askVars.length < variables.length) askVars.push(null)

  const isDelayed = step.type === 'delayed'
  const tpl = {
    clientId: step.id || uid(),
    templateName: String(step.templateName || '').trim(),
    timingType: isDelayed ? 'delayed' : 'fixed',
    sendTime: isoToTimeInput(step.sendTime) || '10:00',
    delayMinutes:
      isDelayed && step.delayMinutes != null
        ? Number(step.delayMinutes)
        : 60,
    headerEnabled: !hasCards && isMediaHeader,
    headerType,
    headerUrl: hasCards ? '' : headerUrl,
    variables,
    askVars,
    variableSlots: [],
    buttonsEnabled: !hasCards,
    buttons: hasCards ? [] : buttons.slice(0, MAX_BUTTONS),
    cardEnabled: hasCards,
    cards: hasCards ? cards : [],
  }

  return tpl
}

/** Group API steps into day buckets (max 3 templates / day). */
export function dripToFormState(drip) {
  if (!drip) return createEmptyForm()

  const sorted = [...(drip.steps ?? [])].sort(
    (a, b) => (a.stepOrder ?? 0) - (b.stepOrder ?? 0),
  )

  if (sorted.length === 0) return createEmptyForm()

  const dayMap = new Map()
  let nextAutoDay = 1

  for (const step of sorted) {
    let dayNum =
      step.type === 'fixed' && Number(step.dayNumber) >= 1
        ? Number(step.dayNumber)
        : step.type === 'delayed' && Number(step.dayNumber) >= 1
          ? Number(step.dayNumber)
          : null

    if (dayNum == null) {
      // Delayed without dayNumber stays on the current day (day-1-only delays).
      dayNum = step.type === 'delayed' ? Math.max(1, nextAutoDay - 1) : nextAutoDay
      if (step.type !== 'delayed') nextAutoDay += 1
    } else {
      nextAutoDay = Math.max(nextAutoDay, dayNum + 1)
    }

    while (true) {
      if (!dayMap.has(dayNum)) dayMap.set(dayNum, [])
      const bucket = dayMap.get(dayNum)
      if (bucket.length < MAX_TEMPLATES_PER_DAY) {
        bucket.push(stepToTemplate(step))
        break
      }
      dayNum += 1
      nextAutoDay = Math.max(nextAutoDay, dayNum + 1)
    }
  }

  const days = [...dayMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, templates], index) => ({
      clientId: uid(),
      dayNumber: index + 1,
      templates:
        templates.length > 0 ? templates : [createEmptyTemplate()],
    }))

  const leadStatus = LEAD_STATUSES.some((s) => s.value === drip.leadStatus)
    ? drip.leadStatus
    : LEAD_STATUSES[0].value

  return {
    name: drip.name ?? '',
    description: drip.description ?? '',
    thumbnail: drip.thumbnail ?? '',
    productId: drip.productId ?? drip.product?.id ?? '',
    leadStatus,
    days: days.length > 0 ? days : [createEmptyDay(1)],
  }
}

function templatePreviewItem(tpl) {
  const buttons = filledButtons(tpl).map((b) => {
    const btn = { type: b.type, text: b.text.trim() }
    if (b.type === 'url' && b.url.trim()) btn.url = b.url.trim()
    return btn
  })

  // Keep slot index alignment so askVars (lead maps) resolve in preview.
  const slotCount = Math.max(
    (tpl.variables ?? []).length,
    (tpl.askVars ?? []).length,
    (tpl.variableSlots ?? []).length,
  )
  const variables = Array.from({ length: slotCount }, (_, i) =>
    String(tpl.variables?.[i] ?? '').trim(),
  )
  const askVars = Array.from({ length: slotCount }, (_, i) => {
    const key = tpl.askVars?.[i]
    return isLeadAskField(key) ? key : null
  })

  return {
    templateName: String(tpl.templateName || '').trim(),
    timingType: tpl.timingType === 'delayed' ? 'delayed' : 'fixed',
    sendTime: formatTemplateSchedule(tpl),
    delayMinutes:
      tpl.timingType === 'delayed' ? Number(tpl.delayMinutes) || 0 : null,
    header: tpl.headerEnabled && !tpl.cardEnabled ? buildHeader(tpl) : null,
    variables,
    askVars,
    buttons: tpl.cardEnabled ? [] : buttons,
    cards: tpl.cardEnabled
      ? (tpl.cards ?? []).map((c) => ({
          mediaType: normalizeMediaType(c.mediaType) || 'image',
          body: (c.body ?? '').trim(),
          url: (c.url ?? '').trim(),
        }))
      : [],
    cardEnabled: Boolean(tpl.cardEnabled),
    headerEnabled: Boolean(tpl.headerEnabled) && !tpl.cardEnabled,
  }
}

/**
 * Day-wise preview model for the global Preview modal.
 * Keeps form data without navigating away.
 */
export function buildPreviewModel(form) {
  return {
    name: form.name.trim(),
    description: form.description.trim(),
    thumbnail: form.thumbnail.trim(),
    productId: form.productId,
    leadStatus: form.leadStatus,
    days: (form.days ?? []).map((day, dayIndex) => ({
      dayNumber: dayIndex + 1,
      templates: (day.templates ?? []).map(templatePreviewItem),
    })),
  }
}

export function formStateToPayload(form) {
  const steps = []
  let order = 1

  form.days.forEach((day, dayIndex) => {
    const dayNumber = dayIndex + 1
    day.templates.forEach((tpl) => {
      const templateName = String(tpl.templateName || '').trim()
      const buttons = filledButtons(tpl)
      // Delayed only on day 1 — matches server validator / scheduler.
      const useDelay = dayNumber === 1 && tpl.timingType === 'delayed'

      steps.push({
        stepOrder: order++,
        type: useDelay ? 'delayed' : 'fixed',
        dayNumber,
        delayMinutes: useDelay ? Number(tpl.delayMinutes) || 0 : null,
        sendTime: useDelay ? null : timeInputToIso(tpl.sendTime),
        templateName,
        header: buildHeader(tpl),
        variables: bodyVariablesForPayload(tpl),
        askVars: bodyAskVarsForPayload(tpl),
        buttons:
          !tpl.cardEnabled && buttons.length > 0
            ? buttons.map((b) => {
                const btn = { type: b.type, text: b.text.trim() }
                if (b.type === 'url' && b.url.trim()) btn.url = b.url.trim()
                return btn
              })
            : null,
        card: buildCards(tpl),
      })
    })
  })

  return {
    name: form.name.trim(),
    description: form.description.trim(),
    thumbnail: form.thumbnail.trim(),
    productId: form.productId,
    leadStatus: form.leadStatus,
    steps,
  }
}

export function validateForm(form) {
  const errors = []
  if (!form.name.trim()) errors.push('Campaign name is required')
  if (!form.description.trim()) errors.push('Description is required')
  if (!form.thumbnail.trim()) {
    errors.push('Thumbnail is required (upload or link)')
  }
  if (!form.productId) {
    errors.push('Product is required')
  }
  if (!LEAD_STATUSES.some((s) => s.value === form.leadStatus)) {
    errors.push('Lead status is required')
  }
  if (!form.days.length) errors.push('Add at least one day')

  form.days.forEach((day, di) => {
    const dayLabel = `Day ${di + 1}`
    if (!day.templates.length) {
      errors.push(`${dayLabel}: add at least one template`)
      return
    }
    if (day.templates.length > MAX_TEMPLATES_PER_DAY) {
      errors.push(`${dayLabel}: max ${MAX_TEMPLATES_PER_DAY} templates`)
    }

    day.templates.forEach((tpl, ti) => {
      const tplLabel = `${dayLabel} · template ${ti + 1}`
      const name = String(tpl.templateName || '').trim()
      if (!name) {
        errors.push(`${tplLabel}: select a WhatsApp template`)
        return
      }

      if (di >= 1 && tpl.timingType === 'delayed') {
        errors.push(
          `${tplLabel}: delay is only allowed on day 1 — use a fixed send time`,
        )
      } else if (tpl.timingType === 'delayed') {
        const mins = Number(tpl.delayMinutes)
        if (!Number.isInteger(mins) || mins < 0) {
          errors.push(`${tplLabel}: enter a delay of 0 minutes or more`)
        }
      } else if (!String(tpl.sendTime || '').trim()) {
        errors.push(`${tplLabel}: pick a send time`)
      }

      const slots = tpl.variableSlots ?? []
      const vars = tpl.variables ?? []
      const askVars = tpl.askVars ?? []
      if (slots.length > 0) {
        slots.forEach((slot, vi) => {
          if (isLeadAskField(askVars[vi])) return
          if (!String(vars[vi] ?? '').trim()) {
            const kind =
              slot.scope === 'header'
                ? 'header variable'
                : slot.label || `variable ${vi + 1}`
            errors.push(`${tplLabel}: enter a value for ${kind}`)
          }
        })
      }

      if (tpl.cardEnabled) {
        const cards = tpl.cards ?? []
        if (cards.length < MIN_CARDS) {
          errors.push(`${tplLabel}: carousel needs at least ${MIN_CARDS} cards`)
        }
        cards.forEach((card, ci) => {
          const cardLabel = `${tplLabel} · card ${ci + 1}`
          if (!(card.url ?? '').trim()) {
            errors.push(`${cardLabel}: media URL is required`)
          }
        })
        return
      }

      if (tpl.headerEnabled) {
        if (!HEADER_MEDIA_TYPES.some((t) => t.value === tpl.headerType)) {
          errors.push(`${tplLabel}: header media type is missing`)
        }
        if (!(tpl.headerUrl ?? '').trim()) {
          errors.push(`${tplLabel}: header media URL is required`)
        }
      }

      ;(tpl.buttons ?? []).forEach((btn, bi) => {
        if (btn.type === 'url' && !(btn.url ?? '').trim()) {
          errors.push(`${tplLabel} · button ${bi + 1}: URL is required`)
        }
      })
    })
  })

  return errors
}

export function renumberDays(days) {
  return days.map((day, i) => ({ ...day, dayNumber: i + 1 }))
}
