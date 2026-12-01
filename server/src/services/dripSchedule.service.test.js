/**
 * Unit tests for drip scheduling v2 — run with: npm test
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateNextRun,
  formatRunAtLocal,
  getScheduleConfig,
  isInsideSendWindow,
  localDateString,
  nextWindowOpen,
  resolveDelayMinutes,
} from "./dripSchedule.service.js";
import {
  getZonedParts,
  zonedWallTimeToUtc,
} from "./dripSend.service.js";

const CONFIG = getScheduleConfig({
  windowStart: "10:00",
  windowEnd: "21:00",
  retryMinutes: 15,
  minLeadMinutes: 2,
});

/** Wall-clock ISO (UTC components = intended local time). */
const atClock = (hour, minute = 0) =>
  new Date(Date.UTC(2026, 0, 1, hour, minute, 0));

const stepsWelcome = [
  {
    id: "s1",
    stepOrder: 1,
    type: "delayed",
    delayMinutes: 60,
    dayNumber: null,
    sendTime: null,
    templateName: "welcome_day_1",
  },
  {
    id: "s2",
    stepOrder: 2,
    type: "delayed",
    delayMinutes: 60,
    dayNumber: null,
    sendTime: null,
    templateName: "welcome_day_1b",
  },
  {
    id: "s3",
    stepOrder: 3,
    type: "fixed",
    delayMinutes: null,
    dayNumber: 2,
    sendTime: atClock(10, 0),
    templateName: "welcome_day_2",
  },
];

/** Build a Date that is `ymd HH:MM` in `tz`. */
const localInstant = (ymd, hm, tz) => {
  const [hour, minute] = hm.split(":").map(Number);
  const [y, m, d] = ymd.split("-").map(Number);
  return zonedWallTimeToUtc(
    { year: y, month: m, day: d, hour, minute, second: 0 },
    tz
  );
};

describe("calculateNextRun — IST happy path", () => {
  const tz = "Asia/Kolkata";

  it("1. status change 27 Nov 19:59, step 1 DELAY 60 → 20:59, anchor 27 Nov", () => {
    const now = localInstant("2026-11-27", "19:59", tz);
    const result = calculateNextRun({
      steps: stepsWelcome,
      targetStepOrder: 1,
      baseTime: now,
      timezone: tz,
      dayAnchor: null,
      delayOverrides: null,
      now,
      config: CONFIG,
    });

    assert.equal(result.dayAnchor, "2026-11-27");
    assert.equal(localDateString(result.runAtUtc, tz), "2026-11-27");
    const p = getZonedParts(result.runAtUtc, tz);
    assert.equal(p.hour, 20);
    assert.equal(p.minute, 59);
    assert.deepEqual(result.adjustments, []);
  });

  it("2. step 1 sent 20:59, step 2 DELAY 60 → 28 Nov 10:00, anchor 28 Nov", () => {
    const sentAt = localInstant("2026-11-27", "20:59", tz);
    const result = calculateNextRun({
      steps: stepsWelcome,
      targetStepOrder: 2,
      baseTime: sentAt,
      timezone: tz,
      dayAnchor: "2026-11-27",
      delayOverrides: null,
      now: sentAt,
      config: CONFIG,
    });

    assert.equal(result.dayAnchor, "2026-11-28");
    assert.equal(localDateString(result.runAtUtc, tz), "2026-11-28");
    const p = getZonedParts(result.runAtUtc, tz);
    assert.equal(p.hour, 10);
    assert.equal(p.minute, 0);
    assert.ok(result.adjustments.includes("SEND_WINDOW"));
    assert.ok(result.adjustments.includes("DAY_SHIFT"));
  });

  it("3. Day 2 FIXED 10:00 with anchor 28 Nov → 29 Nov 10:00", () => {
    const now = localInstant("2026-11-28", "10:00", tz);
    const result = calculateNextRun({
      steps: stepsWelcome,
      targetStepOrder: 3,
      baseTime: now,
      timezone: tz,
      dayAnchor: "2026-11-28",
      delayOverrides: null,
      now,
      config: CONFIG,
    });

    assert.equal(result.dayAnchor, "2026-11-28");
    assert.equal(localDateString(result.runAtUtc, tz), "2026-11-29");
    const p = getZonedParts(result.runAtUtc, tz);
    assert.equal(p.hour, 10);
    assert.equal(p.minute, 0);
  });
});

describe("calculateNextRun — New York (no shift)", () => {
  const tz = "America/New_York";

  it("4. same UTC instant as IST 19:59 → 09:29 ET; delays stay in-window; Day 2 = 28 Nov", () => {
    // IST 27 Nov 19:59 = ET 27 Nov 09:29
    const now = localInstant("2026-11-27", "09:29", tz);

    const step1 = calculateNextRun({
      steps: stepsWelcome,
      targetStepOrder: 1,
      baseTime: now,
      timezone: tz,
      dayAnchor: null,
      now,
      config: CONFIG,
    });
    assert.equal(step1.dayAnchor, "2026-11-27");
    let p = getZonedParts(step1.runAtUtc, tz);
    assert.equal(p.hour, 10);
    assert.equal(p.minute, 29);

    const step2 = calculateNextRun({
      steps: stepsWelcome,
      targetStepOrder: 2,
      baseTime: step1.runAtUtc,
      timezone: tz,
      dayAnchor: step1.dayAnchor,
      now: step1.runAtUtc,
      config: CONFIG,
    });
    p = getZonedParts(step2.runAtUtc, tz);
    assert.equal(p.hour, 11);
    assert.equal(p.minute, 29);
    assert.equal(step2.dayAnchor, "2026-11-27");
    assert.ok(!step2.adjustments.includes("DAY_SHIFT"));

    const step3 = calculateNextRun({
      steps: stepsWelcome,
      targetStepOrder: 3,
      baseTime: step2.runAtUtc,
      timezone: tz,
      dayAnchor: step2.dayAnchor,
      now: step2.runAtUtc,
      config: CONFIG,
    });
    assert.equal(localDateString(step3.runAtUtc, tz), "2026-11-28");
    p = getZonedParts(step3.runAtUtc, tz);
    assert.equal(p.hour, 10);
    assert.equal(p.minute, 0);
  });
});

describe("calculateNextRun — window + past + overrides", () => {
  it("5. Dubai 01:00 local → clamped to 10:00 same day", () => {
    const tz = "Asia/Dubai";
    const now = localInstant("2026-11-27", "01:00", tz);
    const steps = [
      {
        stepOrder: 1,
        type: "delayed",
        delayMinutes: 0,
        dayNumber: null,
        sendTime: null,
      },
    ];
    // delay 0 → raw = now (01:00) → window → 10:00
    const result = calculateNextRun({
      steps,
      targetStepOrder: 1,
      baseTime: now,
      timezone: tz,
      dayAnchor: null,
      now,
      config: CONFIG,
    });
    // MIN_LEAD may push slightly; then window to 10:00
    const p = getZonedParts(result.runAtUtc, tz);
    assert.equal(localDateString(result.runAtUtc, tz), "2026-11-27");
    assert.equal(p.hour, 10);
    assert.equal(p.minute, 0);
    assert.ok(result.adjustments.includes("SEND_WINDOW"));
  });

  it("6. FIXED time already passed → next day + DAY_SHIFT", () => {
    const tz = "Asia/Kolkata";
    const now = localInstant("2026-11-27", "15:00", tz);
    const steps = [
      {
        stepOrder: 1,
        type: "fixed",
        dayNumber: 1,
        delayMinutes: null,
        sendTime: atClock(10, 0),
      },
    ];
    const result = calculateNextRun({
      steps,
      targetStepOrder: 1,
      baseTime: now,
      timezone: tz,
      dayAnchor: null,
      now,
      config: CONFIG,
    });
    assert.equal(localDateString(result.runAtUtc, tz), "2026-11-28");
    assert.equal(result.dayAnchor, "2026-11-28");
    assert.ok(result.adjustments.includes("PAST_TIME"));
    assert.ok(result.adjustments.includes("DAY_SHIFT"));
  });

  it('7. delayOverrides {"2":"30"} → 30 min; {"2":"abc"} → step default', () => {
    const step = { stepOrder: 2, type: "delayed", delayMinutes: 60 };
    assert.equal(resolveDelayMinutes(step, { "2": "30" }), 30);
    assert.equal(resolveDelayMinutes(step, { "2": "abc" }), 60);
    assert.equal(resolveDelayMinutes(step, { "2": "-5" }), 60);
  });

  it("8. 21:05 local is outside window → next open 10:00 next day", () => {
    const tz = "Asia/Kolkata";
    const now = localInstant("2026-11-27", "21:05", tz);
    assert.equal(
      isInsideSendWindow(now, tz, CONFIG.windowStart, CONFIG.windowEnd),
      false
    );
    const { date, moved } = nextWindowOpen(
      now,
      tz,
      CONFIG.windowStart,
      CONFIG.windowEnd
    );
    assert.equal(moved, true);
    assert.equal(localDateString(date, tz), "2026-11-28");
    const p = getZonedParts(date, tz);
    assert.equal(p.hour, 10);
    assert.equal(p.minute, 0);
  });

  it("9. DST New York Mar / Nov — FIXED 10:00 stays 10:00 local", () => {
    const tz = "America/New_York";
    // After spring forward 2026-03-08
    const spring = localInstant("2026-03-10", "09:00", tz);
    const stepsSpring = [
      {
        stepOrder: 1,
        type: "fixed",
        dayNumber: 1,
        sendTime: atClock(10, 0),
      },
    ];
    const r1 = calculateNextRun({
      steps: stepsSpring,
      targetStepOrder: 1,
      baseTime: spring,
      timezone: tz,
      dayAnchor: "2026-03-10",
      now: spring,
      config: CONFIG,
    });
    assert.equal(getZonedParts(r1.runAtUtc, tz).hour, 10);

    // After fall back 2026-11-01
    const fall = localInstant("2026-11-03", "09:00", tz);
    const r2 = calculateNextRun({
      steps: stepsSpring,
      targetStepOrder: 1,
      baseTime: fall,
      timezone: tz,
      dayAnchor: "2026-11-03",
      now: fall,
      config: CONFIG,
    });
    assert.equal(getZonedParts(r2.runAtUtc, tz).hour, 10);
  });

  it("10. result never earlier than now + 2 min (MIN_LEAD)", () => {
    const tz = "Asia/Kolkata";
    const now = localInstant("2026-11-27", "12:00", tz);
    const steps = [
      {
        stepOrder: 1,
        type: "delayed",
        delayMinutes: 0,
        sendTime: null,
      },
    ];
    const result = calculateNextRun({
      steps,
      targetStepOrder: 1,
      baseTime: now,
      timezone: tz,
      dayAnchor: null,
      now,
      config: CONFIG,
    });
    const floor = now.getTime() + 2 * 60 * 1000;
    assert.ok(result.runAtUtc.getTime() >= floor);
    assert.ok(result.adjustments.includes("MIN_LEAD"));
  });
});

describe("formatRunAtLocal", () => {
  it("includes timezone label", () => {
    const tz = "Asia/Kolkata";
    const d = localInstant("2026-11-27", "20:59", tz);
    assert.equal(formatRunAtLocal(d, tz), "2026-11-27 20:59 Asia/Kolkata");
  });
});
