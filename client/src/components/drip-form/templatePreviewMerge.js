import { isLeadAskField } from '../../constants/leadAskFields'

/**
 * Merge DoubleTick template components with form preview data
 * so we can render a WhatsApp-style message.
 *
 * Text placeholders stay as {{var}} unless formTpl.variables supply fills.
 * Lead askVars (customer.name / customer.mobile) use SAMPLE_LEAD for preview.
 * IMAGE / VIDEO / carousel only resolve media URLs (with preview fallbacks).
 */

/** Fallback media when DoubleTick / form has no URL (preview only). */
const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&w=800&q=80'
const FALLBACK_VIDEO =
  'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4'

/** Dummy lead data for askVar-mapped slots in preview only. */
export const SAMPLE_LEAD = {
  'customer.name': 'Amit Sharma',
  'customer.mobile': '+91 98765 43210',
}

function findComponent(components, type) {
  return (components ?? []).find(
    (c) => String(c?.type || '').toUpperCase() === type,
  )
}

/** Resolve a slot: lead ask → sample, fixed value → as typed, else null (keep {{token}}). */
export function resolvePreviewSlotValue(value, askKey) {
  if (isLeadAskField(askKey)) {
    const key = String(askKey).trim()
    return SAMPLE_LEAD[key] ?? key
  }
  const text = String(value ?? '').trim()
  return text || null
}

/**
 * TEXT header with a variable → 1st form var = header, rest = body.
 * Ask-mapped slots use SAMPLE_LEAD so preview shows realistic text.
 */
function splitPreviewValues(formTpl, headerComp) {
  const userVars = Array.isArray(formTpl?.variables) ? formTpl.variables : []
  const askVars = Array.isArray(formTpl?.askVars) ? formTpl.askVars : []
  const len = Math.max(userVars.length, askVars.length)

  const resolved = Array.from({ length: len }, (_, i) =>
    resolvePreviewSlotValue(userVars[i], askVars[i]),
  )

  const headerFormat = String(headerComp?.format || '').toUpperCase()
  const headerNeedsValue =
    headerFormat === 'TEXT' && (headerComp?.variables?.length ?? 0) > 0

  if (headerNeedsValue) {
    return {
      headerValues: resolved.length ? [resolved[0]] : [],
      bodyValues: resolved.slice(1),
    }
  }

  return { headerValues: [], bodyValues: resolved }
}

/** Replace {{name}} / {{1}} only when a matching value is provided. */
function fillText(text, componentVariables, values) {
  if (!text) return ''
  const defs = Array.isArray(componentVariables) ? componentVariables : []
  const vals = Array.isArray(values) ? values : []

  let result = String(text)
  const replaceToken = (input, token, value) =>
    input.split(`{{${token}}}`).join(value)

  defs.forEach((def, index) => {
    const key = def?.name != null ? String(def.name) : String(index + 1)
    if (vals[index] == null) return
    result = replaceToken(result, key, String(vals[index]))
  })

  vals.forEach((value, index) => {
    if (value == null) return
    result = replaceToken(result, String(index + 1), String(value))
  })

  return result
}

function mediaUrlFromHeader(headerComp, fallbackType = 'image') {
  const fromDt = headerComp?.variables?.[0]?.mediaUrl
  if (fromDt) return String(fromDt)
  return fallbackType === 'video' ? FALLBACK_VIDEO : FALLBACK_IMAGE
}

/**
 * Map DoubleTick CAROUSEL cards → bubble card list (media + raw body text).
 */
function mapCarouselCards(carouselComp, formCards = []) {
  const dtCards = Array.isArray(carouselComp?.cards) ? carouselComp.cards : []
  if (dtCards.length === 0) {
    return (formCards ?? []).map((c, i) => ({
      mediaType: c.mediaType || 'image',
      body: c.body || '',
      url: c.url || `${FALLBACK_IMAGE}&sig=${i}`,
      buttons: [],
    }))
  }

  return dtCards.map((card, index) => {
    const comps = card?.components ?? []
    const header = findComponent(comps, 'HEADER')
    const body = findComponent(comps, 'BODY')
    const button = findComponent(comps, 'BUTTON')
    const formCard = formCards[index]

    const format = String(header?.format || 'IMAGE').toUpperCase()
    const mediaType = format === 'VIDEO' ? 'video' : 'image'
    const url =
      formCard?.url ||
      mediaUrlFromHeader(header, mediaType) ||
      `${FALLBACK_IMAGE}&sig=${index}`

    const bodyText = body?.text
      ? fillText(
          body.text,
          body.variables,
          formCard?.body ? [formCard.body] : [],
        )
      : formCard?.body || ''

    const buttons = (button?.buttons ?? []).map((b) => ({
      type: String(b.type || '').toUpperCase() === 'URL' ? 'url' : 'quick_reply',
      text: b.text || '',
      url: b.url || null,
    }))

    return {
      mediaType,
      url,
      body: bodyText,
      buttons,
    }
  })
}

/**
 * @param {object | null} dtTemplate — DoubleTick template
 * @param {object} formTpl — preview template from buildPreviewModel
 */
export function mergeTemplatePreview(dtTemplate, formTpl) {
  const components = dtTemplate?.components ?? []
  const headerComp = findComponent(components, 'HEADER')
  const bodyComp = findComponent(components, 'BODY')
  const footerComp = findComponent(components, 'FOOTER')
  const buttonComp = findComponent(components, 'BUTTON')
  const carouselComp = findComponent(components, 'CAROUSEL')

  const headerFormat = String(headerComp?.format || '').toUpperCase()
  const formHeader = formTpl?.header
  const { headerValues, bodyValues } = splitPreviewValues(formTpl, headerComp)

  let header = null
  if (headerComp) {
    if (headerFormat === 'IMAGE' || headerFormat === 'VIDEO') {
      const kind = headerFormat === 'VIDEO' ? 'video' : 'image'
      header = {
        type: kind,
        url: formHeader?.url || mediaUrlFromHeader(headerComp, kind),
      }
    } else if (headerFormat === 'TEXT') {
      header = {
        type: 'text',
        text: fillText(
          headerComp.text || '',
          headerComp.variables,
          headerValues,
        ),
      }
    } else if (formHeader?.url) {
      header = {
        type: formHeader.type || 'image',
        url: formHeader.url,
      }
    }
  } else if (formHeader?.url) {
    header = {
      type: formHeader.type || 'image',
      url: formHeader.url,
    }
  } else if (
    String(formHeader?.type || '').toUpperCase() === 'TEXT' &&
    (formHeader?.placeholder != null ||
      formHeader?.text != null ||
      formHeader?.askVar)
  ) {
    const sample = resolvePreviewSlotValue(
      formHeader.placeholder ?? formHeader.text,
      formHeader.askVar,
    )
    header = {
      type: 'text',
      text: sample != null ? String(sample) : '',
    }
  }

  const bodyText = fillText(
    bodyComp?.text || '',
    bodyComp?.variables,
    bodyValues,
  )

  const footerText = footerComp?.text ? String(footerComp.text) : null

  const dtButtons = buttonComp?.buttons ?? []
  const formButtons = formTpl?.buttons ?? []

  const buttons =
    dtButtons.length > 0
      ? dtButtons.map((b, i) => {
          const formBtn = formButtons[i]
          const type = String(b.type || '').toUpperCase()
          return {
            type:
              type === 'URL' || formBtn?.type === 'url'
                ? 'url'
                : 'quick_reply',
            text: formBtn?.text?.trim() || b.text || `Button ${i + 1}`,
            url: formBtn?.url || b.url || null,
          }
        })
      : formButtons.map((b) => ({
          type: b.type === 'url' ? 'url' : 'quick_reply',
          text: b.text,
          url: b.url || null,
        }))

  const cards = mapCarouselCards(carouselComp, formTpl?.cards)
  const cardEnabled =
    Boolean(formTpl?.cardEnabled) ||
    cards.length > 0 ||
    Boolean(carouselComp)

  return {
    templateName: formTpl?.templateName || dtTemplate?.name || 'template',
    sendTime: formTpl?.sendTime || null,
    status: dtTemplate?.status || null,
    language: dtTemplate?.language || null,
    qualityScore: dtTemplate?.qualityScore || null,
    found: Boolean(dtTemplate),
    header,
    bodyText: bodyText || 'No body text in template',
    footerText,
    buttons: cardEnabled ? [] : buttons,
    cards,
    cardEnabled,
  }
}
