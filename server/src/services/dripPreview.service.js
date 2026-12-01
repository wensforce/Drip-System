/**
 * External drip preview — unique DoubleTick resolve + WhatsApp-ready merge.
 */

import {
  LEAD_ASK_FIELD_VALUES,
  normalizeAskVars,
} from "../constants/leadAskFields.js";
import { resolveTemplatesByName } from "../utils/doubletick.js";
import {
  effectiveDayOfStep,
  wallClockFromSendTime,
} from "./dripSchedule.service.js";

/** Sample lead fills for askVar slots in preview only. */
export const SAMPLE_LEAD = {
  "customer.name": "Amit Sharma",
  "customer.mobile": "+91 98765 43210",
};

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&w=800&q=80";
const FALLBACK_VIDEO =
  "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4";

const isAskKey = (key) =>
  key != null && LEAD_ASK_FIELD_VALUES.includes(String(key).trim());

/**
 * Unique non-empty template names from steps (Set → array).
 * @param {Array<{ templateName?: string }>} steps
 * @returns {string[]}
 */
export const uniqueTemplateNames = (steps) => [
  ...new Set(
    (steps ?? [])
      .map((s) => String(s?.templateName || "").trim())
      .filter(Boolean)
  ),
];

const findComponent = (components, type) =>
  (components ?? []).find(
    (c) => String(c?.type || "").toUpperCase() === type
  );

const resolvePreviewSlot = (value, askKey) => {
  if (isAskKey(askKey)) {
    const key = String(askKey).trim();
    return SAMPLE_LEAD[key] ?? key;
  }
  const text = String(value ?? "").trim();
  return text || null;
};

const fillText = (text, componentVariables, values) => {
  if (!text) return "";
  const defs = Array.isArray(componentVariables) ? componentVariables : [];
  const vals = Array.isArray(values) ? values : [];

  let result = String(text);
  const replaceToken = (input, token, value) =>
    input.split(`{{${token}}}`).join(value);

  defs.forEach((def, index) => {
    const key = def?.name != null ? String(def.name) : String(index + 1);
    if (vals[index] == null) return;
    result = replaceToken(result, key, String(vals[index]));
  });

  vals.forEach((value, index) => {
    if (value == null) return;
    result = replaceToken(result, String(index + 1), String(value));
  });

  return result;
};

const mediaUrlFromHeader = (headerComp, fallbackType = "image") => {
  const fromDt = headerComp?.variables?.[0]?.mediaUrl;
  if (fromDt) return String(fromDt);
  return fallbackType === "video" ? FALLBACK_VIDEO : FALLBACK_IMAGE;
};

const toStringList = (input) => {
  if (input == null) return [];
  if (Array.isArray(input)) {
    return input.map((v) => (v == null ? "" : String(v)));
  }
  if (typeof input === "object") {
    return Object.values(input).map((v) => (v == null ? "" : String(v)));
  }
  return [String(input)];
};

/**
 * Split preview fills for header vs body.
 *
 * Campaign create stores TEXT header on `step.header` (`askVar` / `placeholder`)
 * and body-only slots in `variables` + `askVars`. Do not steal variables[0]
 * for the header when `step.header` already carries the header fill.
 */
const splitPreviewValues = (step, headerComp) => {
  const userVars = toStringList(step?.variables);
  const askVars = normalizeAskVars(step?.askVars) ?? [];
  const formHeader =
    step?.header && typeof step.header === "object" ? step.header : null;

  const headerFormat = String(headerComp?.format || "").toUpperCase();
  const headerNeedsValue =
    headerFormat === "TEXT" && (headerComp?.variables?.length ?? 0) > 0;

  const hasFormHeaderFill =
    Boolean(formHeader) &&
    (isAskKey(formHeader.askVar) ||
      String(formHeader.placeholder ?? formHeader.text ?? "").trim().length > 0);

  const resolveBody = (vars, asks) => {
    const len = Math.max(vars.length, asks.length);
    return Array.from({ length: len }, (_, i) =>
      resolvePreviewSlot(vars[i], asks[i])
    );
  };

  // Preferred: header from step.header (askVar → SAMPLE_LEAD), body = all variables
  if (headerNeedsValue && hasFormHeaderFill) {
    return {
      headerValues: [
        resolvePreviewSlot(
          formHeader.placeholder ?? formHeader.text,
          formHeader.askVar
        ),
      ],
      bodyValues: resolveBody(userVars, askVars),
    };
  }

  // Legacy fallback: header slot packed as variables[0]
  const resolved = resolveBody(userVars, askVars);
  if (headerNeedsValue) {
    return {
      headerValues: resolved.length ? [resolved[0]] : [],
      bodyValues: resolved.slice(1),
    };
  }
  return { headerValues: [], bodyValues: resolved };
};

const mapCarouselCards = (carouselComp, stepCards = []) => {
  const formCards = Array.isArray(stepCards)
    ? stepCards
    : stepCards
      ? [stepCards]
      : [];
  const dtCards = Array.isArray(carouselComp?.cards) ? carouselComp.cards : [];

  if (dtCards.length === 0) {
    return formCards.map((c, i) => ({
      mediaType: String(c.type || c.mediaType || "image").toLowerCase(),
      body: c.body || "",
      url: c.url || c.mediaUrl || `${FALLBACK_IMAGE}&sig=${i}`,
      buttons: [],
    }));
  }

  return dtCards.map((card, index) => {
    const comps = card?.components ?? [];
    const header = findComponent(comps, "HEADER");
    const body = findComponent(comps, "BODY");
    const button = findComponent(comps, "BUTTON");
    const formCard = formCards[index];
    const format = String(header?.format || "IMAGE").toUpperCase();
    const mediaType = format === "VIDEO" ? "video" : "image";

    return {
      mediaType,
      url:
        formCard?.url ||
        formCard?.mediaUrl ||
        mediaUrlFromHeader(header, mediaType) ||
        `${FALLBACK_IMAGE}&sig=${index}`,
      body: body?.text
        ? fillText(
            body.text,
            body.variables,
            formCard?.body ? [formCard.body] : []
          )
        : formCard?.body || "",
      buttons: (button?.buttons ?? []).map((b) => ({
        type: String(b.type || "").toUpperCase() === "URL" ? "url" : "quick_reply",
        text: b.text || "",
        url: b.url || null,
      })),
    };
  });
};

/**
 * Merge DoubleTick template + drip step into a render-ready message preview.
 * @param {object | null} dtTemplate
 * @param {object} step
 */
export const mergeStepMessagePreview = (dtTemplate, step) => {
  const components = dtTemplate?.components ?? [];
  const headerComp = findComponent(components, "HEADER");
  const bodyComp = findComponent(components, "BODY");
  const footerComp = findComponent(components, "FOOTER");
  const buttonComp = findComponent(components, "BUTTON");
  const carouselComp = findComponent(components, "CAROUSEL");

  const headerFormat = String(headerComp?.format || "").toUpperCase();
  const formHeader = step?.header && typeof step.header === "object" ? step.header : null;
  const { headerValues, bodyValues } = splitPreviewValues(step, headerComp);

  let header = null;
  if (headerComp) {
    if (headerFormat === "IMAGE" || headerFormat === "VIDEO") {
      const kind = headerFormat === "VIDEO" ? "video" : "image";
      header = {
        type: kind,
        url: formHeader?.url || formHeader?.mediaUrl || mediaUrlFromHeader(headerComp, kind),
      };
    } else if (headerFormat === "TEXT") {
      header = {
        type: "text",
        text: fillText(headerComp.text || "", headerComp.variables, headerValues),
      };
    }
  } else if (formHeader?.url || formHeader?.mediaUrl) {
    header = {
      type: String(formHeader.type || "image").toLowerCase(),
      url: formHeader.url || formHeader.mediaUrl,
    };
  } else if (
    String(formHeader?.type || "").toUpperCase() === "TEXT" &&
    (formHeader?.placeholder != null ||
      formHeader?.text != null ||
      formHeader?.askVar)
  ) {
    const sample = resolvePreviewSlot(
      formHeader.placeholder ?? formHeader.text,
      formHeader.askVar
    );
    header = { type: "text", text: sample != null ? String(sample) : "" };
  }

  const formButtons = Array.isArray(step?.buttons) ? step.buttons : [];
  const dtButtons = buttonComp?.buttons ?? [];
  const cards = mapCarouselCards(carouselComp, step?.card ?? step?.cards);
  const cardEnabled = cards.length > 0 || Boolean(carouselComp);

  const buttons = cardEnabled
    ? []
    : dtButtons.length > 0
      ? dtButtons.map((b, i) => {
          const formBtn = formButtons[i];
          const type = String(b.type || "").toUpperCase();
          return {
            type:
              type === "URL" || String(formBtn?.type || "").toLowerCase() === "url"
                ? "url"
                : "quick_reply",
            text: formBtn?.text?.trim() || b.text || `Button ${i + 1}`,
            url: formBtn?.url || b.url || null,
          };
        })
      : formButtons.map((b) => ({
          type: String(b.type || "").toLowerCase() === "url" ? "url" : "quick_reply",
          text: b.text || "",
          url: b.url || null,
        }));

  return {
    found: Boolean(dtTemplate),
    templateName: step?.templateName || dtTemplate?.name || null,
    status: dtTemplate?.status || null,
    language: dtTemplate?.language || null,
    qualityScore: dtTemplate?.qualityScore ?? null,
    header,
    bodyText: fillText(bodyComp?.text || "", bodyComp?.variables, bodyValues) ||
      (dtTemplate ? "No body text in template" : "Template not found on DoubleTick"),
    footerText: footerComp?.text ? String(footerComp.text) : null,
    buttons,
    cards,
    cardEnabled,
  };
};

const pad2 = (n) => String(n).padStart(2, "0");

/**
 * Human-readable schedule for agents.
 * @param {object} step
 */
export const buildScheduleLabel = (step) => {
  const type = String(step?.type || "").toLowerCase();
  if (type === "delayed") {
    const mins = Number(step.delayMinutes) || 0;
    if (mins === 0) return "Immediately after previous (or on enrollment)";
    if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} after previous`;
    const hours = mins / 60;
    if (Number.isInteger(hours)) {
      return `${hours} hour${hours === 1 ? "" : "s"} after previous`;
    }
    return `${mins} minutes after previous`;
  }

  const day = Number(step.dayNumber) || 1;
  const clock = wallClockFromSendTime(step.sendTime);
  return `Day ${day} at ${pad2(clock.hour)}:${pad2(clock.minute)} (lead timezone)`;
};

/**
 * Collect askVar keys used by a step (header + body).
 * @param {object} step
 */
const stepAskKeys = (step) => {
  const keys = [];
  const headerAsk = step?.header?.askVar;
  if (isAskKey(headerAsk)) keys.push(String(headerAsk).trim());
  for (const key of normalizeAskVars(step?.askVars) ?? []) {
    if (key && !keys.includes(key)) keys.push(key);
  }
  return keys;
};

/**
 * Build full external preview payload for one drip.
 * Resolves each unique template name once via Set + DoubleTick.
 *
 * @param {object} drip — prisma drip with steps
 * @param {{ language?: string }} [options]
 */
export const buildDripPreview = async (drip, options = {}) => {
  const steps = [...(drip.steps ?? [])].sort(
    (a, b) => a.stepOrder - b.stepOrder
  );
  const names = uniqueTemplateNames(steps);

  const templatesByName = names.length
    ? await resolveTemplatesByName(names, {
        status: "ALL",
        language: options.language,
      })
    : {};

  const missing = names.filter((n) => !templatesByName[n]);

  /** @type {Map<number, object[]>} */
  const byDay = new Map();

  for (const step of steps) {
    const dayNumber = effectiveDayOfStep(steps, step);
    const dt = templatesByName[step.templateName] ?? null;
    const message = mergeStepMessagePreview(dt, step);

    const item = {
      stepOrder: step.stepOrder,
      type: step.type,
      dayNumber: step.dayNumber ?? null,
      delayMinutes: step.delayMinutes ?? null,
      sendTime: step.sendTime ?? null,
      scheduleLabel: buildScheduleLabel(step),
      templateName: step.templateName,
      askVars: stepAskKeys(step),
      message,
    };

    if (!byDay.has(dayNumber)) byDay.set(dayNumber, []);
    byDay.get(dayNumber).push(item);
  }

  const days = [...byDay.entries()]
    .sort(([a], [b]) => a - b)
    .map(([dayNumber, daySteps]) => ({
      dayNumber,
      stepCount: daySteps.length,
      steps: daySteps,
    }));

  return {
    drip: {
      id: drip.id,
      name: drip.name,
      description: drip.description,
      thumbnail: drip.thumbnail,
      leadStatus: drip.leadStatus,
      status: drip.status,
      stepCount: steps.length,
      dayCount: days.length,
    },
    sampleLead: { ...SAMPLE_LEAD },
    templates: {
      requested: names,
      resolved: names.length - missing.length,
      missing,
    },
    days,
  };
};
