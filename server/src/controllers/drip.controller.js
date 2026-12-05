import { prisma } from "../lib/prisma.js";
import {
  collectStepAskVars,
  normalizeAskVars,
} from "../constants/leadAskFields.js";
import { buildDripPreview } from "../services/dripPreview.service.js";
import {
  calculateNextRun as computeSchedule,
  computeRetryAt,
  formatRunAtLocal,
  getScheduleConfig,
  isInsideSendWindow,
  localDateString,
  nextWindowOpen,
  resolveDelayMinutes,
  shiftDayAnchorIfNeeded,
} from "../services/dripSchedule.service.js";
import {
  buildSendPayloadFromStep,
  parseProviderResult,
  pickNextStep,
  resolveStepWithAskVars,
} from "../services/dripSend.service.js";
import { sendTemplate } from "../utils/doubletick.js";
import {
  badGateway,
  badRequest,
  conflict,
  created,
  forbidden,
  noContent,
  notFound,
  ok,
  serverError,
} from "../utils/response.js";

const PAGE_SIZE = 20;

const dripInclude = {
  steps: { orderBy: { stepOrder: "asc" } },
  product: {
    select: { id: true, name: true, description: true },
  },
  createdBy: {
    select: { id: true, email: true, role: true },
  },
  approvedBy: {
    select: { id: true, email: true, role: true },
  },
};

const mapSteps = (steps) =>
  steps.map((step) => ({
    stepOrder: step.stepOrder,
    type: step.type,
    delayMinutes: step.delayMinutes ?? null,
    dayNumber: step.dayNumber ?? null,
    sendTime: step.sendTime ? new Date(step.sendTime) : null,
    templateName: step.templateName,
    header: step.header ?? null,
    variables: step.variables ?? null,
    askVars: normalizeAskVars(step.askVars),
    buttons: step.buttons ?? null,
    card: step.card ?? step.cards ?? null,
  }));

const isAdmin = (user) => user?.role?.toLowerCase() === "admin";

export const createDrip = async (req, res) => {
  try {
    const { name, description, thumbnail, productId, leadStatus, steps } =
      req.body;

    const product = await prisma.product.findUnique({
      where: { id: productId },
    });
    if (!product) {
      return badRequest(res, "Product not found");
    }

    const drip = await prisma.drip.create({
      data: {
        name,
        description,
        thumbnail,
        productId,
        leadStatus,
        status: "PENDING",
        createdById: req.user.id,
        steps: {
          create: mapSteps(steps),
        },
      },
      include: dripInclude,
    });

    return created(res, drip, "Drip created successfully");
  } catch (error) {
    console.error("createDrip error:", error);
    return serverError(res, "Failed to create drip");
  }
};

const buildListWhere = ({ status, tag, search, product, leadStatus }) => {
  const where = {};

  if (status) {
    where.status = status;
  }

  if (leadStatus) {
    where.leadStatus = leadStatus;
  }

  const productName = product?.trim();
  if (productName) {
    // Exact product name (case-insensitive) — not a partial search.
    where.product = {
      name: { equals: productName, mode: "insensitive" },
    };
  }

  const searchTerm = search?.trim() || tag?.trim();
  if (searchTerm) {
    where.OR = [
      { name: { contains: searchTerm, mode: "insensitive" } },
      { description: { contains: searchTerm, mode: "insensitive" } },
    ];
  }

  return where;
};

const listDripsWithFilters = async (req, res, { status } = {}) => {
  const { tag, search, product, leadStatus } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const skip = (page - 1) * PAGE_SIZE;

  const where = buildListWhere({
    status: status ?? req.query.status,
    tag,
    search,
    product,
    leadStatus,
  });

  const [items, total] = await Promise.all([
    prisma.drip.findMany({
      where,
      include: dripInclude,
      orderBy: { createdAt: "desc" },
      skip,
      take: PAGE_SIZE,
    }),
    prisma.drip.count({ where }),
  ]);

  return ok(res, {
    items,
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.ceil(total / PAGE_SIZE) || 1,
  });
};

export const listDrips = async (req, res) => {
  try {
    return await listDripsWithFilters(req, res);
  } catch (error) {
    console.error("listDrips error:", error);
    return serverError(res, "Failed to list drips");
  }
};

export const listApprovedDrips = async (req, res) => {
  try {
    return await listDripsWithFilters(req, res, { status: "APPROVED" });
  } catch (error) {
    console.error("listApprovedDrips error:", error);
    return serverError(res, "Failed to list approved drips");
  }
};

export const getDrip = async (req, res) => {
  try {
    const { id } = req.params;
    const drip = await prisma.drip.findUnique({
      where: { id },
      include: dripInclude,
    });

    if (!drip) {
      return notFound(res, "Drip not found");
    }

    return ok(res, drip);
  } catch (error) {
    console.error("getDrip error:", error);
    return serverError(res, "Failed to fetch drip");
  }
};

/**
 * External WhatsApp-style preview for one APPROVED drip (API key).
 * Resolves unique DoubleTick template names once, merges sample lead fills.
 * Query: language? (optional DoubleTick language filter)
 */
export const getDripPreview = async (req, res) => {
  try {
    const { id } = req.params;
    const language = req.query.language
      ? String(req.query.language).trim()
      : undefined;

    const drip = await prisma.drip.findUnique({
      where: { id },
      include: {
        steps: { orderBy: { stepOrder: "asc" } },
      },
    });

    if (!drip) {
      return notFound(res, "Drip not found");
    }
    if (drip.status !== "APPROVED") {
      return conflict(res, "Drip is not APPROVED");
    }

    const preview = await buildDripPreview(drip, { language });
    return ok(res, preview, "Drip preview ready");
  } catch (error) {
    console.error("getDripPreview error:", error);
    return serverError(res, "Failed to build drip preview");
  }
};

export const updateDrip = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, thumbnail, productId, leadStatus, steps } =
      req.body;

    const existing = await prisma.drip.findUnique({ where: { id } });
    if (!existing) {
      return notFound(res, "Drip not found");
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
    });
    if (!product) {
      return badRequest(res, "Product not found");
    }

    const drip = await prisma.$transaction(async (tx) => {
      await tx.dripStep.deleteMany({ where: { dripId: id } });

      return tx.drip.update({
        where: { id },
        data: {
          name,
          description,
          thumbnail,
          productId,
          leadStatus,
          status: "PENDING",
          approvedById: null,
          steps: {
            create: mapSteps(steps),
          },
        },
        include: dripInclude,
      });
    });

    return ok(res, drip, "Drip updated successfully");
  } catch (error) {
    console.error("updateDrip error:", error);
    return serverError(res, "Failed to update drip");
  }
};

export const deleteDrip = async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await prisma.drip.findUnique({ where: { id } });
    if (!existing) {
      return notFound(res, "Drip not found");
    }

    // Admin: any status. Marketing: own PENDING only.
    if (!isAdmin(req.user)) {
      if (existing.status !== "PENDING") {
        return badRequest(res, "Only PENDING drips can be deleted");
      }
      if (existing.createdById !== req.user.id) {
        return forbidden(res, "You can only delete your own PENDING drips");
      }
    }

    await prisma.drip.delete({ where: { id } });
    return noContent(res);
  } catch (error) {
    console.error("deleteDrip error:", error);
    return serverError(res, "Failed to delete drip");
  }
};

export const approveDrip = async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await prisma.drip.findUnique({ where: { id } });
    if (!existing) {
      return notFound(res, "Drip not found");
    }

    if (existing.status !== "PENDING") {
      return badRequest(res, "Only PENDING drips can be approved");
    }

    const drip = await prisma.drip.update({
      where: { id },
      data: {
        status: "APPROVED",
        approvedById: req.user.id,
      },
      include: dripInclude,
    });

    return ok(res, drip, "Drip approved successfully");
  } catch (error) {
    console.error("approveDrip error:", error);
    return serverError(res, "Failed to approve drip");
  }
};

export const rejectDrip = async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await prisma.drip.findUnique({ where: { id } });
    if (!existing) {
      return notFound(res, "Drip not found");
    }

    if (existing.status !== "PENDING") {
      return badRequest(res, "Only PENDING drips can be rejected");
    }

    const drip = await prisma.drip.update({
      where: { id },
      data: {
        status: "REJECTED",
        approvedById: null,
      },
      include: dripInclude,
    });

    return ok(res, drip, "Drip rejected successfully");
  } catch (error) {
    console.error("rejectDrip error:", error);
    return serverError(res, "Failed to reject drip");
  }
};

export const disableDrip = async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await prisma.drip.findUnique({ where: { id } });
    if (!existing) {
      return notFound(res, "Drip not found");
    }

    if (existing.status !== "APPROVED") {
      return badRequest(res, "Only APPROVED drips can be disabled");
    }

    const drip = await prisma.drip.update({
      where: { id },
      data: { status: "DISABLED" },
      include: dripInclude,
    });

    return ok(res, drip, "Drip disabled successfully");
  } catch (error) {
    console.error("disableDrip error:", error);
    return serverError(res, "Failed to disable drip");
  }
};

export const enableDrip = async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await prisma.drip.findUnique({ where: { id } });
    if (!existing) {
      return notFound(res, "Drip not found");
    }

    if (existing.status !== "DISABLED") {
      return badRequest(res, "Only DISABLED drips can be enabled");
    }

    const drip = await prisma.drip.update({
      where: { id },
      data: { status: "APPROVED" },
      include: dripInclude,
    });

    return ok(res, drip, "Drip enabled successfully");
  } catch (error) {
    console.error("enableDrip error:", error);
    return serverError(res, "Failed to enable drip");
  }
};

const dripSummary = (drip) => ({
  id: drip.id,
  name: drip.name,
  status: drip.status,
});

const stepSummary = (step, delayOverrides = null) => {
  if (!step) return null;
  const type = String(step.type || "").toLowerCase();
  return {
    id: step.id,
    stepOrder: step.stepOrder,
    type: step.type,
    dayNumber: step.dayNumber ?? null,
    delayMinutes:
      type === "delayed"
        ? resolveDelayMinutes(step, delayOverrides)
        : step.delayMinutes ?? null,
    sendTime: step.sendTime ?? null,
    templateName: step.templateName,
  };
};

const scheduleMeta = ({ dayAnchor, nextRunLocal, adjustments, leadStatus }) => ({
  dayAnchor,
  nextRunLocal: nextRunLocal ?? null,
  adjustments: adjustments ?? [],
  ...(leadStatus != null && leadStatus !== ""
    ? { leadStatus: String(leadStatus) }
    : {}),
});

/**
 * Load drip by id or name. Distinguishes missing (404) vs not APPROVED (409).
 */
const findDripForExternal = async ({ dripId, dripName }) => {
  const drip = await prisma.drip.findFirst({
    where: dripId ? { id: dripId } : { name: dripName },
    include: { steps: { orderBy: { stepOrder: "asc" } } },
  });
  return drip;
};

/**
 * Send the next drip step template via DoubleTick (scheduling v2).
 */
export const sendDripStep = async (req, res) => {
  try {
    const {
      dripId,
      dripName,
      mobile,
      leadId,
      leadStatus = null,
      lastStepOrder = 0,
      values = [],
      timezone = "UTC",
      language = "en",
      dayAnchor: dayAnchorIn = null,
      delayOverrides = null,
    } = req.body;

    if (!dripId && !dripName) {
      return badRequest(res, "dripId or dripName is required");
    }

    const drip = await findDripForExternal({ dripId, dripName });
    if (!drip) {
      return notFound(res, "Drip not found");
    }
    if (drip.status !== "APPROVED") {
      return conflict(res, "Drip is not APPROVED");
    }

    if (!drip.steps.length) {
      return badRequest(res, "Drip has no steps");
    }

    const config = getScheduleConfig();
    const now = new Date();
    const tz = timezone || "UTC";
    let dayAnchor =
      dayAnchorIn && /^\d{4}-\d{2}-\d{2}$/.test(String(dayAnchorIn))
        ? String(dayAnchorIn)
        : localDateString(now, tz);

    const { current, next, done } = pickNextStep(drip.steps, lastStepOrder);

    if (done || !current) {
      return ok(
        res,
        {
          status: "SENT",
          drip: dripSummary(drip),
          currentStep: null,
          sentAt: null,
          completed: true,
          nextStepOrder: null,
          nextStepType: null,
          nextRunAt: null,
          nextRunLocal: null,
          dayAnchor,
          adjustments: [],
          nextAskVars: [],
          provider: null,
          log: null,
        },
        "Drip sequence is complete"
      );
    }

    // Window guard — defer without sending
    if (
      !isInsideSendWindow(now, tz, config.windowStart, config.windowEnd)
    ) {
      const { date: deferredAt, moved } = nextWindowOpen(
        now,
        tz,
        config.windowStart,
        config.windowEnd
      );
      const adjustments = moved ? ["SEND_WINDOW"] : [];
      const finalYmd = localDateString(deferredAt, tz);
      const shift = shiftDayAnchorIfNeeded(
        drip.steps,
        current,
        dayAnchor,
        finalYmd,
        tz
      );
      if (shift.shifted) {
        dayAnchor = shift.dayAnchor;
        adjustments.push("DAY_SHIFT");
      }

      return ok(
        res,
        {
          status: "DEFERRED",
          drip: dripSummary(drip),
          completed: false,
          currentStep: null,
          nextStepOrder: current.stepOrder,
          nextStepType: current.type ?? null,
          nextRunAt: deferredAt.toISOString(),
          nextRunLocal: formatRunAtLocal(deferredAt, tz),
          dayAnchor,
          adjustments,
        },
        "Outside sending window, rescheduled"
      );
    }

    // Idempotency — already SENT for this lead/drip/step
    const existingSent = await prisma.dripLog.findFirst({
      where: {
        leadId: String(leadId),
        dripId: drip.id,
        stepOrder: current.stepOrder,
        status: "SENT",
      },
      orderBy: { sentAt: "desc" },
    });

    if (existingSent) {
      const existingMeta =
        existingSent.meta && typeof existingSent.meta === "object"
          ? existingSent.meta
          : {};
      if (existingMeta.dayAnchor) {
        dayAnchor = String(existingMeta.dayAnchor);
      }

      if (!next) {
        return ok(
          res,
          {
            status: "ALREADY_SENT",
            drip: dripSummary(drip),
            currentStep: stepSummary(current, delayOverrides),
            sentAt: existingSent.sentAt,
            completed: true,
            nextStepOrder: null,
            nextStepType: null,
            nextRunAt: null,
            nextRunLocal: null,
            dayAnchor,
            adjustments: [],
            nextAskVars: [],
            provider: {
              status: "ALREADY_SENT",
              messageId: existingSent.providerMessageId,
              errorMessage: null,
            },
            log: existingSent,
          },
          "Step already sent"
        );
      }

      const scheduled = computeSchedule({
        steps: drip.steps,
        targetStepOrder: next.stepOrder,
        baseTime: existingSent.sentAt,
        timezone: tz,
        dayAnchor,
        delayOverrides,
        now,
        config,
      });

      return ok(
        res,
        {
          status: "ALREADY_SENT",
          drip: dripSummary(drip),
          currentStep: stepSummary(current, delayOverrides),
          sentAt: existingSent.sentAt,
          completed: false,
          nextStepOrder: next.stepOrder,
          nextStepType: next.type ?? null,
          nextRunAt: scheduled.runAtUtc.toISOString(),
          nextRunLocal: scheduled.runAtLocal,
          dayAnchor: scheduled.dayAnchor,
          adjustments: scheduled.adjustments,
          nextAskVars: collectStepAskVars(next),
          provider: {
            status: "ALREADY_SENT",
            messageId: existingSent.providerMessageId,
            errorMessage: null,
          },
          log: existingSent,
        },
        "Step already sent"
      );
    }

    const resolvedStep = resolveStepWithAskVars(current, req.body);
    const payload = buildSendPayloadFromStep(resolvedStep, {
      to: mobile,
      values,
      language,
      customData: {
        dripId: drip.id,
        stepId: current.id,
        stepOrder: String(current.stepOrder),
        leadId: String(leadId),
      },
    });

    const sentAt = now;
    let provider;
    let providerMessageId = null;
    let errorMessage = null;

    try {
      const result = await sendTemplate(payload);
      provider = parseProviderResult(result.data);

      if (provider.status === "FAILED") {
        errorMessage =
          provider.errorMessage || "Provider marked message as FAILED";
      } else {
        providerMessageId = provider.messageId;
      }
    } catch (err) {
      errorMessage = err.message || "Failed to send template";
      provider = { status: "FAILED", messageId: null, errorMessage };
    }

    if (errorMessage || provider?.status === "FAILED") {
      const retryAt = computeRetryAt(now, tz, config);
      await prisma.dripLog.create({
        data: {
          leadId: String(leadId),
          mobile: String(mobile),
          dripId: drip.id,
          stepId: current.id,
          stepOrder: current.stepOrder,
          templateName: current.templateName,
          timezone: tz,
          status: "FAILED",
          error: errorMessage || provider?.errorMessage || "Provider failed",
          nextStepOrder: current.stepOrder,
          nextRunAt: retryAt,
          sentAt,
          requestPayload: payload,
          meta: scheduleMeta({
            dayAnchor,
            nextRunLocal: formatRunAtLocal(retryAt, tz),
            adjustments: ["RETRY"],
            leadStatus,
          }),
        },
      });

      return badGateway(res, errorMessage || "Provider failed", {
        status: "FAILED",
        retryAt: retryAt.toISOString(),
        retryAtLocal: formatRunAtLocal(retryAt, tz),
        dayAnchor,
      });
    }

    // Shift dayAnchor if actual send local date > planned date
    const sendYmd = localDateString(sentAt, tz);
    const shift = shiftDayAnchorIfNeeded(
      drip.steps,
      current,
      dayAnchor,
      sendYmd,
      tz
    );
    const sendAdjustments = [];
    if (shift.shifted) {
      dayAnchor = shift.dayAnchor;
      sendAdjustments.push("DAY_SHIFT");
    }

    let nextStepOrder = null;
    let nextStepType = null;
    let nextRunAt = null;
    let nextRunLocal = null;
    let adjustments = [...sendAdjustments];
    let nextAskVars = [];
    let completed = true;

    if (next) {
      completed = false;
      const scheduled = computeSchedule({
        steps: drip.steps,
        targetStepOrder: next.stepOrder,
        baseTime: sentAt,
        timezone: tz,
        dayAnchor,
        delayOverrides,
        now: sentAt,
        config,
      });
      nextStepOrder = next.stepOrder;
      nextStepType = next.type ?? null;
      nextRunAt = scheduled.runAtUtc;
      nextRunLocal = scheduled.runAtLocal;
      dayAnchor = scheduled.dayAnchor;
      adjustments = [...sendAdjustments, ...scheduled.adjustments];
      nextAskVars = collectStepAskVars(next);
    }

    const log = await prisma.dripLog.create({
      data: {
        leadId: String(leadId),
        mobile: String(mobile),
        dripId: drip.id,
        stepId: current.id,
        stepOrder: current.stepOrder,
        templateName: current.templateName,
        timezone: tz,
        status: "SENT",
        providerMessageId,
        error: null,
        nextStepOrder,
        nextRunAt,
        sentAt,
        requestPayload: payload,
        meta: scheduleMeta({
          dayAnchor,
          nextRunLocal,
          adjustments,
          leadStatus,
        }),
      },
    });

    return ok(
      res,
      {
        status: "SENT",
        drip: dripSummary(drip),
        currentStep: stepSummary(current, delayOverrides),
        sentAt: sentAt.toISOString(),
        completed,
        nextStepOrder,
        nextStepType,
        nextRunAt: nextRunAt ? nextRunAt.toISOString() : null,
        nextRunLocal,
        dayAnchor,
        adjustments,
        nextAskVars,
        provider,
        log,
      },
      "Drip step sent successfully"
    );
  } catch (error) {
    console.error("sendDripStep error:", error);
    return serverError(res, "Failed to send drip step");
  }
};

/**
 * Calculate when the next drip step should run (no send). Lead-status change / enrollment.
 * baseTime is always now (never last-sent time).
 */
export const calculateNextRun = async (req, res) => {
  try {
    const {
      dripId,
      timezone = "UTC",
      lastStepOrder = 0,
      dayAnchor = null,
      delayOverrides = null,
    } = req.body;

    const drip = await findDripForExternal({ dripId });
    if (!drip) {
      return notFound(res, "Drip not found");
    }
    if (drip.status !== "APPROVED") {
      return conflict(res, "Drip is not APPROVED");
    }

    if (!drip.steps.length) {
      return badRequest(res, "Drip has no steps");
    }

    const lastOrder = Number(lastStepOrder) || 0;
    const upcoming = drip.steps.find((s) => s.stepOrder === lastOrder + 1);

    if (!upcoming) {
      return ok(res, {
        drip: dripSummary(drip),
        completed: true,
        nextStepOrder: null,
        nextStepType: null,
        nextRunAt: null,
        nextRunLocal: null,
        dayAnchor:
          dayAnchor && /^\d{4}-\d{2}-\d{2}$/.test(String(dayAnchor))
            ? String(dayAnchor)
            : localDateString(new Date(), timezone || "UTC"),
        adjustments: [],
        step: null,
      });
    }

    const now = new Date();
    const scheduled = computeSchedule({
      steps: drip.steps,
      targetStepOrder: upcoming.stepOrder,
      baseTime: now,
      timezone: timezone || "UTC",
      dayAnchor,
      delayOverrides,
      now,
    });

    return ok(res, {
      drip: dripSummary(drip),
      completed: false,
      nextStepOrder: upcoming.stepOrder,
      nextStepType: upcoming.type ?? null,
      nextRunAt: scheduled.runAtUtc.toISOString(),
      nextRunLocal: scheduled.runAtLocal,
      dayAnchor: scheduled.dayAnchor,
      adjustments: scheduled.adjustments,
      step: stepSummary(upcoming, delayOverrides),
    });
  } catch (error) {
    console.error("calculateNextRun error:", error);
    return serverError(res, "Failed to calculate next run time");
  }
};
