import { prisma } from "../lib/prisma.js";
import { notFound, ok, serverError } from "../utils/response.js";

const PAGE_SIZE = 20;

const logInclude = {
  drip: {
    select: {
      id: true,
      name: true,
      status: true,
      thumbnail: true,
    },
  },
  step: {
    select: {
      id: true,
      stepOrder: true,
      type: true,
      templateName: true,
    },
  },
};

const buildLogWhere = (query, { dripId } = {}) => {
  const {
    status,
    search,
    leadId,
    mobile,
    templateName,
    stepOrder,
    from,
    to,
  } = query;

  const where = {};

  if (dripId) where.dripId = dripId;
  else if (query.dripId) where.dripId = query.dripId;

  if (status) where.status = status;
  if (leadId) where.leadId = String(leadId);
  if (mobile) where.mobile = { contains: String(mobile) };
  if (templateName) {
    where.templateName = {
      contains: String(templateName),
      mode: "insensitive",
    };
  }
  if (stepOrder != null) where.stepOrder = Number(stepOrder);

  if (from || to) {
    where.sentAt = {};
    if (from) where.sentAt.gte = new Date(from);
    if (to) where.sentAt.lte = new Date(to);
  }

  const searchTerm = search?.trim();
  if (searchTerm) {
    where.OR = [
      { leadId: { contains: searchTerm, mode: "insensitive" } },
      { mobile: { contains: searchTerm, mode: "insensitive" } },
      { templateName: { contains: searchTerm, mode: "insensitive" } },
      { providerMessageId: { contains: searchTerm, mode: "insensitive" } },
      { error: { contains: searchTerm, mode: "insensitive" } },
      { drip: { name: { contains: searchTerm, mode: "insensitive" } } },
    ];
  }

  return where;
};

const listLogs = async (req, res, { dripId } = {}) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const skip = (page - 1) * PAGE_SIZE;
  const where = buildLogWhere(req.query, { dripId });

  const [items, total] = await Promise.all([
    prisma.dripLog.findMany({
      where,
      include: logInclude,
      orderBy: { sentAt: "desc" },
      skip,
      take: PAGE_SIZE,
    }),
    prisma.dripLog.count({ where }),
  ]);

  return ok(res, {
    items,
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.ceil(total / PAGE_SIZE) || 1,
  });
};

/** GET /api/v1/drip-logs — all logs with search & filters */
export const listDripLogs = async (req, res) => {
  try {
    return await listLogs(req, res);
  } catch (error) {
    console.error("listDripLogs error:", error);
    return serverError(res, "Failed to list drip logs");
  }
};

/** GET /api/v1/drips/:id/logs — logs for one drip */
export const listDripLogsByDrip = async (req, res) => {
  try {
    const { id: dripId } = req.params;

    const drip = await prisma.drip.findUnique({
      where: { id: dripId },
      select: { id: true },
    });
    if (!drip) {
      return notFound(res, "Drip not found");
    }

    return await listLogs(req, res, { dripId });
  } catch (error) {
    console.error("listDripLogsByDrip error:", error);
    return serverError(res, "Failed to list drip logs");
  }
};

/** GET /api/v1/drip-logs/:id — single log */
export const getDripLog = async (req, res) => {
  try {
    const id = Number(req.params.id);

    const log = await prisma.dripLog.findUnique({
      where: { id },
      include: logInclude,
    });

    if (!log) {
      return notFound(res, "Drip log not found");
    }

    return ok(res, log);
  } catch (error) {
    console.error("getDripLog error:", error);
    return serverError(res, "Failed to fetch drip log");
  }
};
