/**
 * Lead fields mappable onto template placeholders.
 * Keep `value` in sync with server `LEAD_ASK_FIELDS`.
 */
export const LEAD_ASK_FIELDS = [
  { value: 'customer.name', label: 'Customer name' },
  { value: 'customer.mobile', label: 'Customer mobile' },
]

export const LEAD_ASK_FIELD_VALUES = LEAD_ASK_FIELDS.map((f) => f.value)

export const isLeadAskField = (value) =>
  LEAD_ASK_FIELD_VALUES.includes(String(value || '').trim())
