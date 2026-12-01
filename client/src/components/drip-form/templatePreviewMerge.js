/**
 * Merge DoubleTick template components with form preview data
 * so we can render a WhatsApp-style message.
 */

// ── preview-only sample (delete this block later if unused) ──────────────
const PREVIEW_SAMPLE = 'Dear'

/** TEXT → sample fills header; IMAGE / VIDEO / cards → sample prepends body. */
function applyPreviewSample(formTpl, headerFormat) {
  const vars = Array.isArray(formTpl?.variables) ? [...formTpl.variables] : []
  const isText =
    !formTpl?.cardEnabled &&
    String(headerFormat || formTpl?.header?.type || '').toUpperCase() === 'TEXT'
  if (isText) {
    return { headerSample: PREVIEW_SAMPLE, bodyValues: vars }
  }
  return { headerSample: null, bodyValues: [PREVIEW_SAMPLE, ...vars] }
}
// ── end preview-only sample ──────────────────────────────────────────────

function findComponent(components, type) {
  return (components ?? []).find(
    (c) => String(c?.type || '').toUpperCase() === type,
  )
}

/**
 * Replace {{var}} / {{1}} placeholders using component variable defs + form values.
 * Form `variables` are ordered values matching BODY variable order.
 */
function fillBodyText(text, componentVariables, formValues) {
  if (!text) return ''
  const values = Array.isArray(formValues) ? formValues : []
  const defs = Array.isArray(componentVariables) ? componentVariables : []

  let result = String(text)

  const replaceToken = (input, token, value) =>
    input.split(`{{${token}}}`).join(value)

  defs.forEach((def, index) => {
    const key = def?.name != null ? String(def.name) : String(index + 1)
    const value = values[index] != null ? String(values[index]) : `{{${key}}}`
    result = replaceToken(result, key, value)
  })

  values.forEach((value, index) => {
    result = replaceToken(result, String(index + 1), String(value))
  })

  return result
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

  const headerFormat = String(headerComp?.format || '').toUpperCase()
  const formHeader = formTpl?.header
  const { headerSample, bodyValues } = applyPreviewSample(formTpl, headerFormat)

  let header = null
  if (headerComp) {
    if (headerFormat === 'IMAGE' || headerFormat === 'VIDEO') {
      header = {
        type: headerFormat.toLowerCase(),
        url:
          formHeader?.url ||
          headerComp.variables?.[0]?.mediaUrl ||
          null,
      }
    } else if (headerFormat === 'TEXT') {
      const headerValues = [
        headerSample ??
          formHeader?.placeholder ??
          formHeader?.text ??
          null,
      ].filter((v) => v != null && String(v).trim())
      const text = fillBodyText(
        headerComp.text || '',
        headerComp.variables,
        headerValues,
      )
      header = { type: 'text', text }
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
    String(formHeader?.type || '').toUpperCase() === 'TEXT'
  ) {
    header = {
      type: 'text',
      text: String(
        headerSample ?? formHeader?.placeholder ?? formHeader?.text ?? '',
      ),
    }
  }

  const bodyText = fillBodyText(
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

  const cards = (formTpl?.cards ?? []).map((c) => ({
    mediaType: c.mediaType || 'image',
    body: c.body || '',
    url: c.url || '',
  }))

  return {
    templateName: formTpl?.templateName || dtTemplate?.name || 'template',
    sendTime: formTpl?.sendTime || null,
    status: dtTemplate?.status || null,
    language: dtTemplate?.language || null,
    qualityScore: dtTemplate?.qualityScore || null,
    found: Boolean(dtTemplate),
    header,
    bodyText:
      bodyText ||
      (bodyValues.length
        ? bodyValues.join(' · ')
        : 'No body text in template'),
    footerText,
    buttons,
    cards,
    cardEnabled: Boolean(formTpl?.cardEnabled),
  }
}
