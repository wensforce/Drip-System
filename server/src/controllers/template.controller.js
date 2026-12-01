import {
  createWhatsAppTemplate,
  getTemplates,
  resolveTemplatesByName,
} from "../utils/doubletick.js";
import {
  badRequest,
  conflict,
  created,
  ok,
  serverError,
} from "../utils/response.js";

const DRIP_PREFIX = "drip";
const DEFAULT_PAGE_SIZE = 20;

const templateName = (tpl) => String(tpl?.name || "").trim();

/**
 * GET /api/v1/templates
 * Query: status?, search?, language?, page?, pageSize?
 * Returns DoubleTick WhatsApp templates whose name starts with `drip`.
 * DoubleTick has no pagination — we filter then paginate locally.
 */
export const listTemplates = async (req, res) => {
  try {
    const status = String(req.query.status || "ALL").toUpperCase();
    const search = String(req.query.search || "").trim().toLowerCase();
    const language = req.query.language
      ? String(req.query.language).trim()
      : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(
      100,
      Math.max(1, Number(req.query.pageSize) || DEFAULT_PAGE_SIZE)
    );

    const list = await getTemplates({
      status,
      language,
      allWabaPhoneNumbers: true,
    });

    let templates = (Array.isArray(list) ? list : []).filter((tpl) =>
      templateName(tpl).toLowerCase().startsWith(DRIP_PREFIX)
    );

    if (search) {
      templates = templates.filter((tpl) => {
        const name = templateName(tpl).toLowerCase();
        const lang = String(tpl?.language || "").toLowerCase();
        const category = String(tpl?.category || "").toLowerCase();
        const tplStatus = String(tpl?.status || "").toLowerCase();
        return (
          name.includes(search) ||
          lang.includes(search) ||
          category.includes(search) ||
          tplStatus.includes(search)
        );
      });
    }

    templates.sort((a, b) =>
      templateName(a).localeCompare(templateName(b), undefined, {
        sensitivity: "base",
      })
    );

    const total = templates.length;
    const totalPages = Math.ceil(total / pageSize) || 1;
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    const items = templates.slice(start, start + pageSize);

    return ok(
      res,
      {
        items,
        page: safePage,
        pageSize,
        total,
        totalPages,
        filters: {
          status,
          search: search || null,
          language: language || null,
          prefix: DRIP_PREFIX,
        },
      },
      "Templates fetched"
    );
  } catch (error) {
    console.error("listTemplates error:", error);
    return serverError(res, error.message || "Failed to list templates");
  }
};

/**
 * POST /api/v1/templates
 * Registers a new WhatsApp template on DoubleTick (starts as PENDING).
 * @see https://docs.doubletick.io/reference/create-template
 */
export const createTemplate = async (req, res) => {
  try {
    const {
      name,
      language,
      category,
      components,
      wabaNumbers,
      allowCategoryUpdate,
    } = req.body;

    const result = await createWhatsAppTemplate({
      name,
      language,
      category,
      components,
      wabaNumbers,
      allowCategoryUpdate,
    });

    return created(
      res,
      {
        success: result.data?.success !== false,
        name,
        language,
        category: String(category).toUpperCase(),
        provider: result.data,
      },
      "Template submitted for approval"
    );
  } catch (error) {
    console.error("createTemplate error:", error);
    const status = error.status || 500;
    const message = error.message || "Failed to create template";

    if (status === 400) return badRequest(res, message, error.data);
    if (status === 409) return conflict(res, message);
    if (status === 429) {
      return res.status(429).json({
        success: false,
        message: message || "Too many requests",
      });
    }
    return serverError(res, message);
  }
};

/**
 * POST /api/v1/templates/resolve
 * Body: { names: string[], language?, status? }
 * Returns DoubleTick template objects keyed by requested name.
 */
export const resolveTemplates = async (req, res) => {
  try {
    const { names, language, status } = req.body ?? {};

    if (!Array.isArray(names) || names.length === 0) {
      return badRequest(res, "names must be a non-empty array");
    }

    const templates = await resolveTemplatesByName(names, {
      language,
      status: status || "ALL",
    });

    return ok(res, { templates }, "Templates resolved");
  } catch (error) {
    console.error("resolveTemplates error:", error);
    return serverError(res, error.message || "Failed to resolve templates");
  }
};
