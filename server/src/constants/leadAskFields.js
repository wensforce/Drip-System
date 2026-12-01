/**
 * Lead fields that drip steps can pull into template placeholders.
 * Add new entries here — keep `value` stable (stored in DB / sent to callers).
 */
export const LEAD_ASK_FIELDS = [
  { value: "customer.name", label: "Customer name", path: ["customer", "name"] },
  {
    value: "customer.mobile",
    label: "Customer mobile",
    path: ["customer", "mobile"],
  },
];

export const LEAD_ASK_FIELD_VALUES = LEAD_ASK_FIELDS.map((f) => f.value);

const FIELD_BY_VALUE = Object.fromEntries(
  LEAD_ASK_FIELDS.map((f) => [f.value, f]),
);

/**
 * Read a nested path from an object (`["customer","name"]` → obj.customer.name).
 * @param {unknown} root
 * @param {string[]} path
 */
const readPath = (root, path) => {
  let cur = root;
  for (const key of path) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = cur[key];
  }
  return cur;
};

/**
 * Resolve one askVar key from the send request body.
 * Supports `customer: { name, mobile }` and falls back to top-level `mobile`.
 *
 * @param {string | null | undefined} askKey
 * @param {Record<string, unknown>} requestBody
 * @returns {string | undefined}
 */
export const resolveLeadAskValue = (askKey, requestBody = {}) => {
  if (!askKey || typeof askKey !== "string") return undefined;

  const field = FIELD_BY_VALUE[askKey];
  if (!field) return undefined;

  const fromPath = readPath(requestBody, field.path);
  if (fromPath != null && String(fromPath).trim()) {
    return String(fromPath).trim();
  }

  // Convenience: top-level mobile already required on /send
  if (askKey === "customer.mobile" && requestBody.mobile != null) {
    const mobile = String(requestBody.mobile).trim();
    return mobile || undefined;
  }

  return undefined;
};

/**
 * Unique askVar keys a step needs from the caller (header + body).
 * @param {object | null | undefined} step
 * @returns {string[]}
 */
export const collectStepAskVars = (step) => {
  if (!step) return [];

  const keys = [];
  const headerAsk = step.header?.askVar;
  if (headerAsk && LEAD_ASK_FIELD_VALUES.includes(headerAsk)) {
    keys.push(headerAsk);
  }

  const bodyAsk = Array.isArray(step.askVars) ? step.askVars : [];
  for (const key of bodyAsk) {
    if (key && LEAD_ASK_FIELD_VALUES.includes(key) && !keys.includes(key)) {
      keys.push(key);
    }
  }

  return keys;
};

/**
 * Normalize askVars payload → string[] | null (null entries kept for index alignment).
 * @param {unknown} input
 * @returns {Array<string | null> | null}
 */
export const normalizeAskVars = (input) => {
  if (input == null) return null;
  if (!Array.isArray(input)) return null;

  const list = input.map((item) => {
    if (item == null || item === "") return null;
    const key = String(item).trim();
    return LEAD_ASK_FIELD_VALUES.includes(key) ? key : null;
  });

  return list.some((v) => v != null) ? list : null;
};
