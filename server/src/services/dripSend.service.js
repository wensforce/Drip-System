/**
 * Resolve drip-step content into DoubleTick send props and next-run scheduling.
 */

import {
  normalizeAskVars,
  resolveLeadAskValue,
} from "../constants/leadAskFields.js";

/**
 * Fill header / body placeholders marked with askVars from the send request.
 * Static literals stay as-is when askVar is null.
 *
 * @param {object} step
 * @param {Record<string, unknown>} requestBody
 * @returns {object} shallow-cloned step with resolved header + variables
 */
export const resolveStepWithAskVars = (step, requestBody = {}) => {
  if (!step || typeof step !== "object") return step;

  const askVars = normalizeAskVars(step.askVars) ?? [];
  const rawVars = Array.isArray(step.variables)
    ? step.variables.map((v) => (v == null ? "" : String(v)))
    : step.variables && typeof step.variables === "object"
      ? Object.values(step.variables).map((v) => (v == null ? "" : String(v)))
      : [];

  const variables = rawVars.map((literal, index) => {
    const askKey = askVars[index] ?? null;
    if (!askKey) return literal;
    return resolveLeadAskValue(askKey, requestBody) ?? literal;
  });

  let header = step.header;
  if (header && typeof header === "object") {
    const headerAsk = header.askVar;
    if (headerAsk) {
      const resolved =
        resolveLeadAskValue(headerAsk, requestBody) ??
        header.placeholder ??
        header.text ??
        "";
      header = {
        ...header,
        placeholder: resolved != null ? String(resolved) : "",
      };
    }
  }

  return {
    ...step,
    header,
    variables: variables.length ? variables : step.variables,
  };
};

/**
 * Normalize step/request placeholders into an ordered string array.
 * Arrays stay as-is; plain objects use Object.values (legacy).
 *
 * @param {unknown} input
 * @returns {string[]}
 */
const toStringList = (input) => {
  if (input == null) return [];
  if (Array.isArray(input)) {
    return input.map((v) => String(v));
  }
  if (typeof input === "object") {
    return Object.values(input).map((v) => String(v));
  }
  return [String(input)];
};

/**
 * Look up a value from lead payload using a field key (case-insensitive).
 * Used for header / button parameter overrides when `values` is an object.
 * @param {Record<string, unknown>} values
 * @param {string} key
 * @returns {string | undefined}
 */
const lookupValue = (values, key) => {
  if (!values || typeof values !== "object" || Array.isArray(values) || key == null) {
    return undefined;
  }
  if (values[key] != null) return String(values[key]);
  const found = Object.entries(values).find(
    ([k]) => k.toLowerCase() === String(key).toLowerCase()
  );
  return found ? String(found[1]) : undefined;
};

/**
 * Build ordered body placeholders from the drip step's `variables` + request `values`.
 *
 * Step `variables` are literal placeholder values (not keys), e.g. `["name"]`.
 * Request `values` are prepended in front of those literals:
 *   step `["name"]` + values `["Syed"]` → `["Syed", "name"]`
 *
 * Legacy object shapes are supported via Object.values (same prepend rule).
 *
 * @param {unknown} stepVariables - From drip step (literals kept as-is)
 * @param {unknown} [values=[]] - Optional request values to prepend
 * @returns {string[] | undefined}
 */
export const resolvePlaceholders = (stepVariables, values = []) => {
  const fromStep = toStringList(stepVariables);
  const fromRequest = toStringList(values);

  if (fromStep.length === 0 && fromRequest.length === 0) return undefined;
  return [...fromRequest, ...fromStep];
};

/**
 * Map stored step header JSON → DoubleTick header.
 * TEXT headers use `placeholder` (docs); media headers use `mediaUrl`.
 * @see https://docs.doubletick.io/reference/outgoing-messages-whatsapp-template
 *
 * @param {object | null | undefined} header
 * @param {Record<string, unknown>} values
 * @returns {object | undefined}
 */
export const mapHeader = (header, values = {}) => {
  if (!header || typeof header !== "object") return undefined;

  const rawType = String(header.type || "TEXT").toUpperCase();
  const type =
    rawType === "TEXT" ||
    rawType === "IMAGE" ||
    rawType === "DOCUMENT" ||
    rawType === "VIDEO" ||
    rawType === "LOCATION"
      ? rawType
      : "TEXT";

  /** @type {Record<string, unknown>} */
  const mapped = { type };

  if (type === "TEXT") {
    const raw = header.placeholder ?? header.text ?? header.value ?? null;
    if (raw == null) return undefined;
    const placeholder = lookupValue(values, String(raw)) ?? String(raw);
    if (!String(placeholder).trim()) return undefined;
    mapped.placeholder = String(placeholder);
  }

  if (type === "IMAGE" || type === "VIDEO" || type === "DOCUMENT") {
    const mediaUrl = header.mediaUrl ?? header.url;
    if (!mediaUrl) return undefined;
    mapped.mediaUrl = String(mediaUrl);
    if (header.filename) mapped.filename = String(header.filename);
  }

  if (type === "LOCATION") {
    if (header.latitude != null) mapped.latitude = Number(header.latitude);
    if (header.longitude != null) mapped.longitude = Number(header.longitude);
  }

  return mapped;
};

/**
 * Map stored buttons → DoubleTick URL CTA buttons (dynamic parameter only).
 * Static / quick_reply buttons are skipped (not part of templateData.buttons).
 *
 * @param {unknown} buttons
 * @param {Record<string, unknown>} values
 * @returns {Array<{ type: 'URL', parameter?: string }> | undefined}
 */
export const mapButtons = (buttons, values = {}) => {
  if (!Array.isArray(buttons) || buttons.length === 0) return undefined;

  const mapped = buttons
    .filter((b) => b && String(b.type || "").toUpperCase() === "URL")
    .map((b) => {
      const parameter =
        b.parameter != null
          ? lookupValue(values, String(b.parameter)) ?? String(b.parameter)
          : undefined;
      return parameter != null
        ? { type: "URL", parameter }
        : { type: "URL" };
    });

  return mapped.length ? mapped : undefined;
};

/**
 * Whether the step stores carousel / card content (form shape or DoubleTick shape).
 * @param {unknown} card
 */
export const hasCarouselCards = (card) => {
  if (card == null) return false;
  const list = Array.isArray(card) ? card : [card];
  return list.some(
    (c) =>
      c &&
      typeof c === "object" &&
      (c.cardIndex != null ||
        c.components ||
        c.url ||
        c.mediaUrl ||
        c.body)
  );
};

/**
 * Per-card body placeholders — DoubleTick expects a single body fill per card:
 * `{ body: { placeholders: ["test"] } }` from the card's own `body` field.
 * Never uses step/send variables or title as a second placeholder.
 *
 * @param {object} card
 * @returns {string[] | undefined}
 */
const cardOwnPlaceholders = (card) => {
  const body = card.body != null ? String(card.body).trim() : "";
  return body ? [body] : undefined;
};

/**
 * Map stored step cards → DoubleTick `templateData.cards`.
 * Form `{ type, url, title, body }` → header mediaUrl + body.placeholders: [body]
 * @see https://docs.doubletick.io/reference/outgoing-messages-whatsapp-template
 *
 * @param {unknown} card
 * @returns {object[] | undefined}
 */
export const mapCards = (card) => {
  if (card == null) return undefined;

  const list = Array.isArray(card) ? card : [card];

  const mapped = list
    .map((c, index) => {
      if (!c || typeof c !== "object") return null;

      // Already DoubleTick-shaped — pass through as-is
      if (c.components && typeof c.components === "object") {
        return {
          cardIndex: c.cardIndex != null ? Number(c.cardIndex) : index,
          components: { ...c.components },
        };
      }

      const mediaUrl = c.mediaUrl ?? c.url;
      if (!mediaUrl) return null;

      const rawType = String(c.type || c.mediaType || "IMAGE").toUpperCase();
      const headerType = rawType === "VIDEO" ? "VIDEO" : "IMAGE";

      /** @type {Record<string, unknown>} */
      const components = {
        header: {
          type: headerType,
          mediaUrl: String(mediaUrl),
        },
      };

      const placeholders = cardOwnPlaceholders(c);
      if (placeholders) {
        components.body = { placeholders };
      }

      return { cardIndex: index, components };
    })
    .filter(Boolean);

  return mapped.length ? mapped : undefined;
};

/**
 * True when step stores an IMAGE/VIDEO/DOCUMENT header (not TEXT).
 * @param {object | null | undefined} header
 */
const isMediaHeader = (header) => {
  if (!header || typeof header !== "object") return false;
  const type = String(header.type || "").toUpperCase();
  if (type === "IMAGE" || type === "VIDEO" || type === "DOCUMENT") return true;
  return Boolean(header.mediaUrl || header.url);
};

/**
 * Resolve main-body placeholders: request `values` prepended, then step literals.
 * Never replaces step variables — e.g. values `["Syed"]` + step `["woooo"]`
 * → `["Syed", "woooo"]`.
 *
 * @param {unknown} stepVariables
 * @param {unknown} values
 */
const resolveBodyFills = (stepVariables, values) =>
  resolvePlaceholders(stepVariables, values);

/**
 * Build DoubleTick send props from a drip step + lead values.
 *
 * Header and body are independent:
 * - TEXT/media header only when the step stores `header` (real WhatsApp header var / media)
 * - `variables` are always body placeholders — never steal index 0 into a fake TEXT header
 * - Request `values` prepend to body; if step has TEXT header, `values[0]` may override
 *   that header placeholder and `values.slice(1)` prepend to body
 *
 * @param {object} step
 * @param {{ to: string, values?: string[] | Record<string, unknown>, language?: string, customData?: Record<string, string> }} opts
 */
export const buildSendPayloadFromStep = (step, opts) => {
  const values = opts.values ?? [];
  const isArrayValues = Array.isArray(values);
  const keyedOverrides =
    values && typeof values === "object" && !Array.isArray(values) ? values : {};

  const storedHeader =
    step.header && typeof step.header === "object" ? step.header : null;

  // ——— Carousel / cards: card title/body → card placeholders; variables → main body ———
  if (hasCarouselCards(step.card)) {
    return {
      to: opts.to,
      templateName: step.templateName,
      language: opts.language ?? "en",
      variables: resolveBodyFills(step.variables, values),
      header: undefined,
      buttons: undefined,
      cards: mapCards(step.card),
      customData: opts.customData,
    };
  }

  let header = mapHeader(storedHeader, keyedOverrides);
  /** @type {string[] | undefined} */
  let variables;

  const hasTextHeader =
    Boolean(header?.type === "TEXT") ||
    (storedHeader &&
      String(storedHeader.type || "").toUpperCase() === "TEXT");

  if (isMediaHeader(storedHeader)) {
    variables = resolveBodyFills(step.variables, values);
  } else if (hasTextHeader && isArrayValues && values.length > 0) {
    // Optional override: values[0] → TEXT header; rest prepend to step body vars
    const placeholder = String(values[0]).trim();
    if (placeholder) {
      header = { type: "TEXT", placeholder };
    }
    const bodyFromRequest = values.slice(1).map((v) => String(v));
    const stepVars = toStringList(step.variables);
    const merged = [...bodyFromRequest, ...stepVars];
    variables = merged.length ? merged : undefined;
  } else {
    // Body only (or TEXT header already mapped from step). Never invent a header
    // from the first body variable when step.header is null.
    variables = resolveBodyFills(step.variables, values);
  }

  return {
    to: opts.to,
    templateName: step.templateName,
    language: opts.language ?? "en",
    variables,
    header,
    buttons: mapButtons(step.buttons, keyedOverrides),
    cards: undefined,
    customData: opts.customData,
  };
};

/**
 * Calendar / clock parts of `date` in `timeZone`.
 * @param {Date} date
 * @param {string} [timeZone='UTC']
 */
export const getZonedParts = (date, timeZone = "UTC") => {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = {};
  for (const p of dtf.formatToParts(date)) {
    if (p.type !== "literal") parts[p.type] = p.value;
  }
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
};

/**
 * Convert a wall-clock date/time in `timeZone` to a UTC `Date`.
 * `sendTime` hours are treated as that wall clock (e.g. 10:00 → 10am in Asia/Kolkata).
 *
 * @param {{ year: number, month: number, day: number, hour?: number, minute?: number, second?: number }} wall
 * @param {string} [timeZone='UTC']
 * @returns {Date}
 */
export const zonedWallTimeToUtc = (wall, timeZone = "UTC") => {
  const { year, month, day, hour = 0, minute = 0, second = 0 } = wall;
  let utcMs = Date.UTC(year, month - 1, day, hour, minute, second);

  const asZoned = getZonedParts(new Date(utcMs), timeZone);
  const zonedAsUtc = Date.UTC(
    asZoned.year,
    asZoned.month - 1,
    asZoned.day,
    asZoned.hour,
    asZoned.minute,
    asZoned.second
  );
  utcMs -= zonedAsUtc - utcMs;

  // Second pass for DST boundaries
  const check = getZonedParts(new Date(utcMs), timeZone);
  const checkAsUtc = Date.UTC(
    check.year,
    check.month - 1,
    check.day,
    check.hour,
    check.minute,
    check.second
  );
  const wanted = Date.UTC(year, month - 1, day, hour, minute, second);
  return new Date(utcMs + (wanted - checkAsUtc));
};

/**
 * Add calendar days to a zoned Y-M-D (noon anchor avoids most DST edge cases).
 * @param {{ year: number, month: number, day: number }} parts
 * @param {number} days
 * @param {string} timeZone
 */
const addZonedDays = (parts, days, timeZone) => {
  const noon = zonedWallTimeToUtc({ ...parts, hour: 12, minute: 0, second: 0 }, timeZone);
  return getZonedParts(new Date(noon.getTime() + days * 24 * 60 * 60 * 1000), timeZone);
};

/**
 * Clock (h/m/s) from stored `sendTime`. UTC components are the intended wall clock
 * (e.g. `…T10:00:00.000Z` means 10:00 in the lead timezone).
 * @param {Date | string | null | undefined} sendTime
 */
const wallClockFromSendTime = (sendTime) => {
  if (!sendTime) return { hour: 0, minute: 0, second: 0 };
  const t = new Date(sendTime);
  return {
    hour: t.getUTCHours(),
    minute: t.getUTCMinutes(),
    second: t.getUTCSeconds(),
  };
};

/**
 * Compute when a step should run relative to `now` in `timezone`.
 *
 * - delayed → now + delayMinutes
 * - fixed → wall clock from `sendTime` in `timezone`, on dayNumber relative to current step
 *   (no current step / enrollment: day 1 = today, day 3 = today + 2). If that instant
 *   is already past, roll forward one calendar day in the timezone.
 *
 * @param {object | null | undefined} nextStep
 * @param {object | null | undefined} currentStep
 * @param {Date} [now]
 * @param {string} [timezone='UTC']
 * @returns {Date | null}
 */
export const computeNextRunAt = (
  nextStep,
  currentStep,
  now = new Date(),
  timezone = "UTC"
) => {
  if (!nextStep) return null;

  if (nextStep.type === "delayed") {
    const minutes = Number(nextStep.delayMinutes) || 0;
    return new Date(now.getTime() + minutes * 60 * 1000);
  }

  const currentDay = Number(currentStep?.dayNumber) || 0;
  const nextDay = Number(nextStep.dayNumber) || (currentStep ? currentDay + 1 : 1);
  const daysAhead = currentStep
    ? Math.max(0, nextDay - currentDay)
    : Math.max(0, nextDay - 1);

  const nowParts = getZonedParts(now, timezone);
  const targetDay = addZonedDays(
    { year: nowParts.year, month: nowParts.month, day: nowParts.day },
    daysAhead,
    timezone
  );
  const clock = wallClockFromSendTime(nextStep.sendTime);

  let runAt = zonedWallTimeToUtc(
    {
      year: targetDay.year,
      month: targetDay.month,
      day: targetDay.day,
      ...clock,
    },
    timezone
  );

  if (runAt.getTime() <= now.getTime()) {
    const rolled = addZonedDays(targetDay, 1, timezone);
    runAt = zonedWallTimeToUtc(
      {
        year: rolled.year,
        month: rolled.month,
        day: rolled.day,
        ...clock,
      },
      timezone
    );
  }

  return runAt;
};

/**
 * Pick the step to send given last completed stepOrder (0 / omit → first step).
 *
 * @param {Array<{ stepOrder: number }>} steps - ordered ascending
 * @param {number} [lastStepOrder=0]
 */
export const pickNextStep = (steps, lastStepOrder = 0) => {
  const targetOrder = Number(lastStepOrder) || 0;
  const current = steps.find((s) => s.stepOrder === targetOrder + 1);
  if (!current) {
    return { current: null, next: null, done: true };
  }
  const next = steps.find((s) => s.stepOrder === current.stepOrder + 1) ?? null;
  return { current, next, done: false };
};

/**
 * Extract provider message id / status from DoubleTick response shapes.
 * @param {unknown} data
 */
export const parseProviderResult = (data) => {
  const item = Array.isArray(data)
    ? data[0]
    : Array.isArray(data?.messages)
      ? data.messages[0]
      : data?.data?.[0] ?? data?.[0] ?? data;

  if (!item || typeof item !== "object") {
    return { status: "UNKNOWN", messageId: null, errorMessage: null };
  }

  return {
    status: item.status ?? "UNKNOWN",
    messageId: item.messageId ?? item.id ?? null,
    errorMessage: item.errorMessage ?? item.error ?? null,
  };
};
