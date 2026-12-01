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

export const TIME_PRESETS = ['09:00', '10:00', '12:00', '18:00', '20:00']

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
    sendTime: '10:00',
    headerEnabled: false,
    headerType: 'image',
    headerUrl: '',
    variables: [],
    buttonsEnabled: true,
    buttons: [createEmptyButton('quick_reply')],
    cardEnabled: false,
    cards: [createEmptyCard(), createEmptyCard()],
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
    leadStatus: LEAD_STATUSES[0].value,
    days: [createEmptyDay(1)],
  }
}

function isoToTimeInput(iso) {
  if (!iso) return '10:00'
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return '10:00'
    return d.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
  } catch {
    return '10:00'
  }
}

function timeInputToIso(time) {
  if (!time) return null
  const [h, m] = time.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return null
  const d = new Date()
  d.setHours(h, m, 0, 0)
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
  const cleaned = [
    ...new Set((values ?? []).map((v) => String(v).trim()).filter(Boolean)),
  ]
  return cleaned.length > 0 ? cleaned : null
}

export function normalizeMediaType(raw) {
  const value = String(raw || '').toLowerCase()
  if (value === 'video') return 'video'
  if (value === 'image' || value === 'img') return 'image'
  return null
}

/**
 * DoubleTick header for a step.
 * - Image/video toggle → `{ type: "image"|"video", url }`
 * - Text-only → `{ type: "TEXT", placeholder }` (first variable fills the title)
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

  // Text-only: WhatsApp TEXT header with a variable (e.g. "Warm greetings, {{CustomerName}}")
  const vars = filledVariables(tpl)
  if (vars.length === 0) return null
  return { type: 'TEXT', placeholder: vars[0] }
}

/** Body placeholders only — for text-only, first variable is the TEXT header placeholder. */
function bodyVariablesForPayload(tpl) {
  const vars = filledVariables(tpl)
  if (!tpl.cardEnabled && !tpl.headerEnabled) {
    return variablesToPayload(vars.slice(1))
  }
  return variablesToPayload(vars)
}

function filledButtons(tpl) {
  return (tpl.buttons ?? []).filter((b) => String(b.text ?? '').trim())
}

function hasVisitSiteButton(buttons) {
  return buttons.some((b) => b.type === 'url')
}

/** Max body variables allowed for the current template mode. */
export function maxVariablesForTemplate(tpl) {
  if (tpl.cardEnabled) return 1
  if (tpl.headerEnabled) return 1
  return 2
}

/** Min body variables required for the current template mode. */
export function minVariablesForTemplate(tpl) {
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

  const vars = filledVariables(tpl)
  // Text-only: first var → TEXT header; remaining → body placeholders
  const bodyCount =
    media === 'text' ? Math.max(0, vars.length - 1) : vars.length
  if (media === 'text') {
    const n = bodyCount >= 2 ? 2 : 1
    name += `_${n}_body`
  } else if (bodyCount >= 1) {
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
  let variables = normalizeVariables(step.variables)
  if (!hasCards && !isMediaHeader && step.header) {
    const ph = step.header.placeholder ?? step.header.text ?? null
    if (ph != null && String(ph).trim()) {
      const key = String(ph).trim()
      variables = [key, ...variables.filter((v) => v !== key)]
    }
  }

  const tpl = {
    clientId: step.id || uid(),
    templateName: '',
    sendTime: isoToTimeInput(step.sendTime),
    headerEnabled: !hasCards && isMediaHeader,
    headerType,
    headerUrl: hasCards ? '' : headerUrl,
    variables,
    buttonsEnabled: !hasCards,
    buttons:
      hasCards
        ? []
        : buttons.length > 0
          ? buttons.slice(0, MAX_BUTTONS)
          : [createEmptyButton('quick_reply')],
    cardEnabled: hasCards,
    cards,
  }

  // Prefer the saved DoubleTick name on detail/edit; fall back to generator
  tpl.templateName =
    String(step.templateName || '').trim() || generateTemplateName(tpl)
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
        : null

    if (dayNum == null) {
      dayNum = nextAutoDay
      nextAutoDay += 1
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

  return {
    templateName:
      String(tpl.templateName || '').trim() || generateTemplateName(tpl),
    sendTime: tpl.sendTime || null,
    header: buildHeader(tpl),
    variables: bodyVariablesForPayload(tpl) ?? [],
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
      const templateName = generateTemplateName(tpl)
      const buttons = filledButtons(tpl)

      steps.push({
        stepOrder: order++,
        type: 'fixed',
        dayNumber,
        delayMinutes: null,
        sendTime: timeInputToIso(tpl.sendTime),
        templateName,
        header: buildHeader(tpl),
        variables: bodyVariablesForPayload(tpl),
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
      const vars = (tpl.variables ?? []).filter((v) => String(v).trim())
      const maxVars = maxVariablesForTemplate(tpl)
      const minVars = minVariablesForTemplate(tpl)

      if (tpl.cardEnabled) {
        if (tpl.headerEnabled) {
          errors.push(`${tplLabel}: header is disabled when cards are on`)
        }
        const cards = tpl.cards ?? []
        if (cards.length < MIN_CARDS) {
          errors.push(`${tplLabel}: add at least ${MIN_CARDS} cards`)
        }
        if (cards.length > MAX_CARDS) {
          errors.push(`${tplLabel}: max ${MAX_CARDS} cards`)
        }
        cards.forEach((card, ci) => {
          const cardLabel = `${tplLabel} · card ${ci + 1}`
          if (!normalizeMediaType(card.mediaType)) {
            errors.push(`${cardLabel}: choose image or video`)
          }
          if (!(card.url ?? '').trim()) {
            errors.push(`${cardLabel}: media URL is required`)
          }
          if (!(card.body ?? '').trim()) {
            errors.push(`${cardLabel}: body is required`)
          }
        })
        if (vars.length !== 1) {
          errors.push(`${tplLabel}: carousel requires exactly 1 body variable`)
        }
        return
      }

      if (tpl.headerEnabled) {
        if (!HEADER_MEDIA_TYPES.some((t) => t.value === tpl.headerType)) {
          errors.push(`${tplLabel}: choose header type (image or video)`)
        }
        if (!(tpl.headerUrl ?? '').trim()) {
          errors.push(`${tplLabel}: header media URL is required`)
        }
      }

      const buttons = filledButtons(tpl)
      if (buttons.length < 1) {
        errors.push(`${tplLabel}: add at least 1 button`)
      }
      if ((tpl.buttons ?? []).length > MAX_BUTTONS) {
        errors.push(`${tplLabel}: max ${MAX_BUTTONS} buttons`)
      }
      if (hasVisitSiteButton(tpl.buttons ?? []) && (tpl.buttons ?? []).length > 1) {
        errors.push(
          `${tplLabel}: Visit site allows only 1 button (remove the other)`,
        )
      }
      buttons.forEach((btn, bi) => {
        if (btn.type === 'url' && !(btn.url ?? '').trim()) {
          errors.push(`${tplLabel} · button ${bi + 1}: URL is required`)
        }
      })

      if (vars.length < minVars) {
        const kind = tpl.headerEnabled || tpl.cardEnabled ? 'body variable' : 'variable'
        errors.push(
          `${tplLabel}: add at least ${minVars} ${kind}${minVars === 1 ? '' : 's'}`,
        )
      }
      if (vars.length > maxVars) {
        const kind = tpl.headerEnabled || tpl.cardEnabled ? 'body variable' : 'variable'
        errors.push(
          `${tplLabel}: max ${maxVars} ${kind}${maxVars === 1 ? '' : 's'} for this template type`,
        )
      }
    })
  })

  return errors
}

export function renumberDays(days) {
  return days.map((day, i) => ({ ...day, dayNumber: i + 1 }))
}
