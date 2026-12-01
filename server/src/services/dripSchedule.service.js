/**
 * Drip scheduling v2 — sending window + day anchor.
 * Pure helpers; unit-test `calculateNextRun`.
 */

import {
  getZonedParts,
  zonedWallTimeToUtc,
} from "./dripSend.service.js";

const DEFAULT_WINDOW_START = "10:00";
const DEFAULT_WINDOW_END = "21:00";
const DEFAULT_RETRY_MINUTES = 15;
const DEFAULT_MIN_LEAD_MINUTES = 2;

/**
 * Parse "HH:MM" → { hour, minute }. Invalid → null.
 * @param {string} value
 */
export const parseHm = (value) => {
  const m = String(value ?? "")
    .trim()
    .match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }
  return { hour, minute };
};

/**
 * Read scheduling env (with defaults). Injectable for tests via overrides.
 * @param {Partial<{ windowStart: string, windowEnd: string, retryMinutes: number, minLeadMinutes: number }> } [overrides]
 */
export const getScheduleConfig = (overrides = {}) => {
  const start =
    parseHm(overrides.windowStart ?? process.env.DRIP_SEND_WINDOW_START) ??
    parseHm(DEFAULT_WINDOW_START);
  const end =
    parseHm(overrides.windowEnd ?? process.env.DRIP_SEND_WINDOW_END) ??
    parseHm(DEFAULT_WINDOW_END);
  const retryMinutes = Number(
    overrides.retryMinutes ?? process.env.DRIP_RETRY_MINUTES ?? DEFAULT_RETRY_MINUTES
  );
  const minLeadMinutes = Number(
    overrides.minLeadMinutes ??
      process.env.DRIP_MIN_LEAD_MINUTES ??
      DEFAULT_MIN_LEAD_MINUTES
  );
  return {
    windowStart: start,
    windowEnd: end,
    retryMinutes: Number.isFinite(retryMinutes) ? retryMinutes : DEFAULT_RETRY_MINUTES,
    minLeadMinutes: Number.isFinite(minLeadMinutes)
      ? minLeadMinutes
      : DEFAULT_MIN_LEAD_MINUTES,
  };
};

/** Minutes since midnight for HH:MM parts. */
const toMinutes = ({ hour, minute }) => hour * 60 + minute;

/**
 * @param {Date} date
 * @param {string} timeZone
 * @returns {string} YYYY-MM-DD
 */
export const localDateString = (date, timeZone = "UTC") => {
  const p = getZonedParts(date, timeZone);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
};

/**
 * @param {string} ymd YYYY-MM-DD
 * @returns {{ year: number, month: number, day: number }}
 */
export const parseYmd = (ymd) => {
  const [y, m, d] = String(ymd).split("-").map(Number);
  return { year: y, month: m, day: d };
};

/**
 * Add calendar days to a YYYY-MM-DD in a timezone (noon anchor).
 * @param {string} ymd
 * @param {number} days
 * @param {string} timeZone
 */
export const addDaysToYmd = (ymd, days, timeZone = "UTC") => {
  const parts = parseYmd(ymd);
  const noon = zonedWallTimeToUtc(
    { ...parts, hour: 12, minute: 0, second: 0 },
    timeZone
  );
  return localDateString(
    new Date(noon.getTime() + days * 24 * 60 * 60 * 1000),
    timeZone
  );
};

/**
 * Difference in local calendar days: laterYmd − earlierYmd.
 * @param {string} earlierYmd
 * @param {string} laterYmd
 * @param {string} timeZone
 */
export const diffYmdDays = (earlierYmd, laterYmd, timeZone = "UTC") => {
  const a = zonedWallTimeToUtc(
    { ...parseYmd(earlierYmd), hour: 12, minute: 0, second: 0 },
    timeZone
  );
  const b = zonedWallTimeToUtc(
    { ...parseYmd(laterYmd), hour: 12, minute: 0, second: 0 },
    timeZone
  );
  return Math.round((b.getTime() - a.getTime()) / (24 * 60 * 60 * 1000));
};

/**
 * Wall clock from stored sendTime (UTC h/m/s = intended local wall clock).
 * @param {Date | string | null | undefined} sendTime
 */
export const wallClockFromSendTime = (sendTime) => {
  if (!sendTime) return { hour: 0, minute: 0, second: 0 };
  const t = new Date(sendTime);
  return {
    hour: t.getUTCHours(),
    minute: t.getUTCMinutes(),
    second: t.getUTCSeconds(),
  };
};

/**
 * Format local display: "2026-11-27 20:59 Asia/Kolkata"
 * @param {Date} utcDate
 * @param {string} timeZone
 */
export const formatRunAtLocal = (utcDate, timeZone = "UTC") => {
  const p = getZonedParts(utcDate, timeZone);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")} ${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")} ${timeZone}`;
};

/**
 * Is local wall time of `date` inside [START, END] inclusive?
 * @param {Date} date
 * @param {string} timeZone
 * @param {{ hour: number, minute: number }} windowStart
 * @param {{ hour: number, minute: number }} windowEnd
 */
export const isInsideSendWindow = (
  date,
  timeZone,
  windowStart,
  windowEnd
) => {
  const p = getZonedParts(date, timeZone);
  const mins = toMinutes({ hour: p.hour, minute: p.minute });
  return mins >= toMinutes(windowStart) && mins <= toMinutes(windowEnd);
};

/**
 * Clamp a candidate UTC instant into the sending window (lead tz).
 * Before START → same local date at START.
 * After END → next local date at START.
 * @returns {{ date: Date, moved: boolean }}
 */
export const applySendWindow = (
  candidate,
  timeZone,
  windowStart,
  windowEnd
) => {
  if (isInsideSendWindow(candidate, timeZone, windowStart, windowEnd)) {
    return { date: candidate, moved: false };
  }

  const p = getZonedParts(candidate, timeZone);
  const mins = toMinutes({ hour: p.hour, minute: p.minute });
  const startMins = toMinutes(windowStart);

  let ymd = localDateString(candidate, timeZone);
  if (mins > toMinutes(windowEnd)) {
    ymd = addDaysToYmd(ymd, 1, timeZone);
  }
  // before START → same day at START; after END already rolled

  const next = zonedWallTimeToUtc(
    {
      ...parseYmd(ymd),
      hour: windowStart.hour,
      minute: windowStart.minute,
      second: 0,
    },
    timeZone
  );
  return { date: next, moved: true };
};

/**
 * Resolve DELAY minutes: valid positive override for stepOrder, else step.delayMinutes.
 * @param {object} step
 * @param {Record<string, unknown> | null | undefined} delayOverrides
 */
export const resolveDelayMinutes = (step, delayOverrides) => {
  const orderKey = String(step.stepOrder);
  const raw =
    delayOverrides && typeof delayOverrides === "object"
      ? delayOverrides[orderKey] ?? delayOverrides[step.stepOrder]
      : undefined;
  if (raw != null && raw !== "") {
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) return Math.floor(n);
  }
  const fallback = Number(step.delayMinutes);
  return Number.isFinite(fallback) && fallback >= 0 ? fallback : 0;
};

/**
 * Effective campaign day of a step (1-based).
 * FIXED → dayNumber; DELAY → previous step's day (step 1 DELAY → 1).
 * @param {Array<object>} steps
 * @param {object} step
 */
export const effectiveDayOfStep = (steps, step) => {
  if (!step) return 1;
  const type = String(step.type || "").toLowerCase();
  if (type === "fixed") {
    return Math.max(1, Number(step.dayNumber) || 1);
  }
  if (Number(step.stepOrder) <= 1) return 1;
  const prev = steps.find((s) => s.stepOrder === step.stepOrder - 1);
  if (!prev) return 1;
  return effectiveDayOfStep(steps, prev);
};

/**
 * Planned local YYYY-MM-DD for a step under the given dayAnchor.
 * @param {Array<object>} steps
 * @param {object} step
 * @param {string} dayAnchor YYYY-MM-DD
 * @param {string} timeZone
 */
export const plannedDateForStep = (steps, step, dayAnchor, timeZone) => {
  const day = effectiveDayOfStep(steps, step);
  return addDaysToYmd(dayAnchor, day - 1, timeZone);
};

/**
 * Shift dayAnchor so that localDate becomes the planned date for `step`.
 * If localDate > planned → dayAnchor += difference.
 * @returns {{ dayAnchor: string, shifted: boolean, days: number }}
 */
export const shiftDayAnchorIfNeeded = (
  steps,
  step,
  dayAnchor,
  localYmd,
  timeZone
) => {
  const planned = plannedDateForStep(steps, step, dayAnchor, timeZone);
  const days = diffYmdDays(planned, localYmd, timeZone);
  if (days > 0) {
    return {
      dayAnchor: addDaysToYmd(dayAnchor, days, timeZone),
      shifted: true,
      days,
    };
  }
  return { dayAnchor, shifted: false, days: 0 };
};

/**
 * Next window-open instant at or after `from` (lead tz).
 * If already inside window, returns `from` unchanged.
 */
export const nextWindowOpen = (from, timeZone, windowStart, windowEnd) => {
  if (isInsideSendWindow(from, timeZone, windowStart, windowEnd)) {
    return { date: from, moved: false };
  }
  return applySendWindow(from, timeZone, windowStart, windowEnd);
};

/**
 * Apply window to (now + retryMinutes) for provider failure retry.
 */
export const computeRetryAt = (now, timeZone, config = getScheduleConfig()) => {
  const candidate = new Date(
    now.getTime() + config.retryMinutes * 60 * 1000
  );
  return applySendWindow(
    candidate,
    timeZone,
    config.windowStart,
    config.windowEnd
  ).date;
};

/**
 * Pure next-run calculator.
 *
 * @param {{
 *   steps: Array<object>,
 *   targetStepOrder: number,
 *   baseTime: Date,
 *   timezone?: string,
 *   dayAnchor?: string | null,
 *   delayOverrides?: Record<string, unknown> | null,
 *   now?: Date,
 *   config?: ReturnType<typeof getScheduleConfig>,
 * }} input
 * @returns {{
 *   runAtUtc: Date,
 *   runAtLocal: string,
 *   dayAnchor: string,
 *   adjustments: string[],
 *   step: object,
 * } | null}
 */
export const calculateNextRun = ({
  steps,
  targetStepOrder,
  baseTime,
  timezone = "UTC",
  dayAnchor = null,
  delayOverrides = null,
  now = new Date(),
  config = getScheduleConfig(),
}) => {
  const ordered = [...(steps || [])].sort(
    (a, b) => a.stepOrder - b.stepOrder
  );
  const step = ordered.find((s) => s.stepOrder === Number(targetStepOrder));
  if (!step) return null;

  let anchor =
    dayAnchor && /^\d{4}-\d{2}-\d{2}$/.test(String(dayAnchor))
      ? String(dayAnchor)
      : localDateString(baseTime, timezone);

  const adjustments = [];
  const type = String(step.type || "").toLowerCase();
  const minLeadMs = config.minLeadMinutes * 60 * 1000;
  const minLeadFloor = () => new Date(now.getTime() + minLeadMs);

  /** @type {Date} */
  let runAt;
  if (type === "delayed") {
    const minutes = resolveDelayMinutes(step, delayOverrides);
    runAt = new Date(baseTime.getTime() + minutes * 60 * 1000);
  } else {
    const clock = wallClockFromSendTime(step.sendTime);
    const dayNum = Math.max(1, Number(step.dayNumber) || 1);
    const ymd = addDaysToYmd(anchor, dayNum - 1, timezone);
    runAt = zonedWallTimeToUtc(
      { ...parseYmd(ymd), ...clock },
      timezone
    );
  }

  // Stabilize: min-lead / past-time ↔ send window (max 3)
  for (let i = 0; i < 3; i++) {
    let changed = false;
    const floor = minLeadFloor();

    if (runAt.getTime() < floor.getTime()) {
      if (type === "fixed") {
        const p = getZonedParts(runAt, timezone);
        const nextYmd = addDaysToYmd(localDateString(runAt, timezone), 1, timezone);
        runAt = zonedWallTimeToUtc(
          {
            ...parseYmd(nextYmd),
            hour: p.hour,
            minute: p.minute,
            second: p.second,
          },
          timezone
        );
        if (!adjustments.includes("PAST_TIME")) adjustments.push("PAST_TIME");
      } else {
        runAt = floor;
        if (!adjustments.includes("MIN_LEAD")) adjustments.push("MIN_LEAD");
      }
      changed = true;
    }

    const windowed = applySendWindow(
      runAt,
      timezone,
      config.windowStart,
      config.windowEnd
    );
    if (windowed.moved) {
      runAt = windowed.date;
      if (!adjustments.includes("SEND_WINDOW")) adjustments.push("SEND_WINDOW");
      changed = true;
    }

    if (!changed) break;
  }

  const finalYmd = localDateString(runAt, timezone);
  const shift = shiftDayAnchorIfNeeded(
    ordered,
    step,
    anchor,
    finalYmd,
    timezone
  );
  if (shift.shifted) {
    anchor = shift.dayAnchor;
    if (!adjustments.includes("DAY_SHIFT")) adjustments.push("DAY_SHIFT");
  }

  return {
    runAtUtc: runAt,
    runAtLocal: formatRunAtLocal(runAt, timezone),
    dayAnchor: anchor,
    adjustments,
    step,
  };
};

/**
 * Validate FIXED sendTime wall clock is inside the configured window.
 * @param {Date | string | null | undefined} sendTime
 * @param {ReturnType<typeof getScheduleConfig>} [config]
 */
export const isSendTimeInsideWindow = (sendTime, config = getScheduleConfig()) => {
  const clock = wallClockFromSendTime(sendTime);
  const mins = toMinutes({ hour: clock.hour, minute: clock.minute });
  return (
    mins >= toMinutes(config.windowStart) &&
    mins <= toMinutes(config.windowEnd)
  );
};

/**
 * Same-day FIXED steps must have strictly increasing sendTime (by stepOrder).
 * @param {Array<object>} steps
 * @returns {string | null} error message or null
 */
export const validateFixedSendTimesIncreasing = (steps) => {
  const fixed = (steps || [])
    .filter((s) => String(s.type).toLowerCase() === "fixed")
    .sort((a, b) => a.stepOrder - b.stepOrder);

  /** @type {Map<number, { stepOrder: number, mins: number }>} */
  const lastByDay = new Map();

  for (const step of fixed) {
    const day = Number(step.dayNumber) || 1;
    const clock = wallClockFromSendTime(step.sendTime);
    const mins = toMinutes({ hour: clock.hour, minute: clock.minute });
    const prev = lastByDay.get(day);
    if (prev && mins <= prev.mins) {
      return `FIXED steps on day ${day} must have increasing sendTime (step ${prev.stepOrder} then ${step.stepOrder})`;
    }
    lastByDay.set(day, { stepOrder: step.stepOrder, mins });
  }
  return null;
};
