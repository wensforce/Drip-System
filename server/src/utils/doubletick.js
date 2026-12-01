/**
 * DoubleTick WhatsApp template client.
 * @see https://docs.doubletick.io/reference/outgoing-messages-whatsapp-template
 */

const BASE_URL =
  process.env.DOUBLETICK_BASE_URL?.replace(/\/$/, "") ||
  "https://public.doubletick.io";

/**
 * @typedef {'TEXT' | 'IMAGE' | 'DOCUMENT' | 'VIDEO' | 'LOCATION'} TemplateHeaderType
 */

/**
 * Header component for a WhatsApp template.
 * Use `placeholder` for TEXT headers, `mediaUrl` for IMAGE/VIDEO/DOCUMENT,
 * `filename` with DOCUMENT, and `latitude`/`longitude` for LOCATION.
 *
 * @typedef {Object} TemplateHeader
 * @property {TemplateHeaderType} type
 * @property {string} [placeholder] - Text header variable value
 * @property {string} [mediaUrl] - Public media URL (IMAGE / VIDEO / DOCUMENT)
 * @property {string} [filename] - Document filename / caption
 * @property {number} [latitude] - Location latitude
 * @property {number} [longitude] - Location longitude
 */

/**
 * Dynamic URL / CTA button parameter for a template with a variable URL button.
 *
 * @typedef {Object} TemplateButton
 * @property {'URL'} type
 * @property {string} [parameter] - Dynamic URL suffix / path segment
 */

/**
 * Body placeholders for a carousel card.
 *
 * @typedef {Object} TemplateCardBody
 * @property {string[]} placeholders
 */

/**
 * Header for a carousel card (IMAGE or VIDEO only).
 *
 * @typedef {Object} TemplateCardHeader
 * @property {'IMAGE' | 'VIDEO'} type
 * @property {string} mediaUrl
 */

/**
 * Single carousel card for templates that use cards.
 *
 * @typedef {Object} TemplateCard
 * @property {number} cardIndex - 0-based card index
 * @property {{ header?: TemplateCardHeader, body?: TemplateCardBody, buttons?: TemplateButton[] }} [components]
 */

/**
 * Options for {@link sendTemplate}.
 *
 * @typedef {Object} SendTemplateOptions
 * @property {string} [to] - Recipient phone with country code (e.g. `+919999999999`). Omit when using `groupId` or `customerId`.
 * @property {string} [groupId] - WhatsApp group id (mutually exclusive with `to`)
 * @property {string} [customerId] - DoubleTick customer id (alternative to `to`)
 * @property {string} [from] - Sender WhatsApp number with country code. Defaults to `DOUBLETICK_FROM`.
 * @property {string} templateName - Approved template name on the sending number
 * @property {string} [language='en'] - Template language (`en`, `en_US`, `en_GB`, `pt_BR`, `es`, `id`)
 * @property {string[] | Record<string, string>} [variables] - Body placeholders in order. Array preferred; object values are used in insertion order.
 * @property {TemplateHeader} [header] - Header variable / media for the template
 * @property {TemplateButton[]} [buttons] - CTA / dynamic URL buttons
 * @property {TemplateCard | TemplateCard[]} [card] - Single carousel card (alias of `cards`)
 * @property {TemplateCard[]} [cards] - Carousel cards (`cardIndex` required per card)
 * @property {string} [messageId] - Optional UUID v4 for tracking
 * @property {Record<string, string>} [customData] - String key-value pairs echoed on webhooks
 */

/**
 * One result entry from DoubleTick (per message).
 *
 * @typedef {Object} SendTemplateResultItem
 * @property {'ENQUEUED' | 'FAILED'} status
 * @property {string} [messageId]
 * @property {string} [errorMessage]
 */

/**
 * Normalize body variables into a string placeholder array.
 *
 * @param {string[] | Record<string, string> | null | undefined} variables
 * @returns {string[] | undefined}
 */
const toPlaceholders = (variables) => {
  if (variables == null) return undefined;
  if (Array.isArray(variables)) {
    return variables.map((v) => String(v));
  }
  if (typeof variables === "object") {
    return Object.values(variables).map((v) => String(v));
  }
  return undefined;
};

/**
 * Build DoubleTick `templateData` from friendly props.
 *
 * @param {Pick<SendTemplateOptions, 'variables' | 'header' | 'buttons' | 'card' | 'cards'>} props
 * @returns {object | undefined}
 */
const buildTemplateData = ({ variables, header, buttons, card, cards }) => {
  const placeholders = toPlaceholders(variables);
  const normalizedCards = cards ?? (card ? (Array.isArray(card) ? card : [card]) : undefined);

  const templateData = {};

  if (header) {
    templateData.header = header;
  }

  if (placeholders) {
    templateData.body = { placeholders };
  }

  if (buttons?.length) {
    templateData.buttons = buttons;
  }

  if (normalizedCards?.length) {
    templateData.cards = normalizedCards;
  }

  return Object.keys(templateData).length ? templateData : undefined;
};

/**
 * Send a WhatsApp template message via DoubleTick.
 *
 * Posts to `POST /whatsapp/message/template` with a single-item `messages` array.
 * Auth uses the public API key from `DOUBLETICK_API_KEY` in the `Authorization` header.
 *
 * @example
 * // TEXT header placeholder + body variables
 * // @see https://docs.doubletick.io/reference/outgoing-messages-whatsapp-template
 * await sendTemplate({
 *   to: '+919999999999',
 *   templateName: 'drip_text_btn_1_quick_1_body',
 *   header: { type: 'TEXT', placeholder: 'Saurav' },
 *   variables: ['Thank you for your interest in WENS Force.'],
 * });
 *
 * @example
 * // Header image + body + dynamic CTA URL button
 * await sendTemplate({
 *   to: '+919999999999',
 *   templateName: 'promo_offer',
 *   language: 'en',
 *   header: { type: 'IMAGE', mediaUrl: 'https://cdn.example.com/banner.png' },
 *   variables: ['Amit', '20% off'],
 *   buttons: [{ type: 'URL', parameter: 'summer-sale' }],
 *   customData: { dripId: 'abc', stepOrder: '1' },
 * });
 *
 * @example
 * // Carousel card
 * await sendTemplate({
 *   to: '+919999999999',
 *   templateName: 'product_carousel',
 *   cards: [
 *     {
 *       cardIndex: 0,
 *       components: {
 *         header: { type: 'IMAGE', mediaUrl: 'https://cdn.example.com/p1.png' },
 *         body: { placeholders: ['Product A'] },
 *         buttons: [{ type: 'URL', parameter: 'product-a' }],
 *       },
 *     },
 *   ],
 * });
 *
 * @param {SendTemplateOptions} options
 * @returns {Promise<{ ok: boolean, status: number, data: SendTemplateResultItem[] | object, raw: object }>}
 * @throws {Error} When `DOUBLETICK_API_KEY` is missing, required fields are invalid, or the HTTP call fails
 */
export const sendTemplate = async (options) => {
  const apiKey = process.env.DOUBLETICK_API_KEY;
  if (!apiKey) {
    throw new Error("DOUBLETICK_API_KEY is not configured");
  }

  const {
    to,
    groupId,
    customerId,
    from = process.env.DOUBLETICK_FROM,
    templateName,
    language = "en",
    variables,
    header,
    buttons,
    card,
    cards,
    messageId,
    customData,
  } = options ?? {};

  if (!templateName) {
    throw new Error("templateName is required");
  }

  if (!to && !groupId && !customerId) {
    throw new Error("One of to, groupId, or customerId is required");
  }

  const content = {
    templateName,
    language,
  };

  const templateData = buildTemplateData({
    variables,
    header,
    buttons,
    card,
    cards,
  });

  if (templateData) {
    content.templateData = templateData;
  }

  /** @type {Record<string, unknown>} */
  const message = { content };

  if (to) message.to = to;
  if (groupId) message.groupId = groupId;
  if (customerId) message.customerId = customerId;
  if (from) message.from = from;
  if (messageId) message.messageId = messageId;
  if (customData) message.customData = customData;

  const response = await fetch(`${BASE_URL}/whatsapp/message/template`, {
    method: "POST",
    headers: {
      Authorization: apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ messages: [message] }),
  });

  let data;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const detail =
      data?.message || data?.error || response.statusText || "Unknown error";
    const error = new Error(`DoubleTick sendTemplate failed: ${detail}`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return {
    ok: true,
    status: response.status,
    data,
    raw: { message },
  };
};

/**
 * Send multiple WhatsApp template messages in one DoubleTick request.
 * Each item accepts the same shape as {@link sendTemplate}.
 *
 * @param {SendTemplateOptions[]} messages
 * @returns {Promise<{ ok: boolean, status: number, data: object }>}
 */
export const sendTemplates = async (messages) => {
  const apiKey = process.env.DOUBLETICK_API_KEY;
  if (!apiKey) {
    throw new Error("DOUBLETICK_API_KEY is not configured");
  }

  if (!Array.isArray(messages) || messages.length === 0) {
    throw new Error("messages must be a non-empty array");
  }

  const payload = {
    messages: messages.map((options) => {
      const {
        to,
        groupId,
        customerId,
        from = process.env.DOUBLETICK_FROM,
        templateName,
        language = "en",
        variables,
        header,
        buttons,
        card,
        cards,
        messageId,
        customData,
      } = options;

      if (!templateName) {
        throw new Error("templateName is required for each message");
      }

      const content = { templateName, language };
      const templateData = buildTemplateData({
        variables,
        header,
        buttons,
        card,
        cards,
      });
      if (templateData) content.templateData = templateData;

      /** @type {Record<string, unknown>} */
      const message = { content };
      if (to) message.to = to;
      if (groupId) message.groupId = groupId;
      if (customerId) message.customerId = customerId;
      if (from) message.from = from;
      if (messageId) message.messageId = messageId;
      if (customData) message.customData = customData;
      return message;
    }),
  };

  const response = await fetch(`${BASE_URL}/whatsapp/message/template`, {
    method: "POST",
    headers: {
      Authorization: apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  let data;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const detail =
      data?.message || data?.error || response.statusText || "Unknown error";
    const error = new Error(`DoubleTick sendTemplates failed: ${detail}`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return { ok: true, status: response.status, data };
};

/**
 * List WhatsApp templates from DoubleTick.
 * @see https://docs.doubletick.io — GET /v2/templates
 *
 * @param {{
 *   status?: 'APPROVED' | 'REJECTED' | 'PENDING' | 'PAUSED' | 'ALL',
 *   name?: string,
 *   language?: string,
 *   category?: 'MARKETING' | 'UTILITY',
 *   wabaPhoneNumbers?: string,
 *   allWabaPhoneNumbers?: boolean,
 * }} [filters]
 * @returns {Promise<object[]>}
 */
export const getTemplates = async (filters = {}) => {
  const apiKey = process.env.DOUBLETICK_API_KEY;
  if (!apiKey) {
    throw new Error("DOUBLETICK_API_KEY is not configured");
  }

  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.name) params.set("name", filters.name);
  if (filters.language) params.set("language", filters.language);
  if (filters.category) params.set("category", filters.category);
  if (filters.wabaPhoneNumbers) {
    params.set("wabaPhoneNumbers", filters.wabaPhoneNumbers);
  }
  if (filters.allWabaPhoneNumbers != null) {
    params.set(
      "allWabaPhoneNumbers",
      String(Boolean(filters.allWabaPhoneNumbers)),
    );
  }

  // Only scope to DOUBLETICK_FROM when explicitly requested.
  // Preview/resolve must search all channels — templates often live on a
  // different WABA than the send-from number.
  if (
    filters.fromChannel &&
    !filters.wabaPhoneNumbers &&
    filters.allWabaPhoneNumbers == null
  ) {
    const from = process.env.DOUBLETICK_FROM?.replace(/^\+/, "");
    if (from) params.set("wabaPhoneNumbers", from);
  }

  const qs = params.toString();
  const url = `${BASE_URL}/v2/templates${qs ? `?${qs}` : ""}`;

  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: apiKey,
      Accept: "application/json",
    },
  });

  let data;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const detail =
      data?.message || data?.error || response.statusText || "Unknown error";
    const error = new Error(`DoubleTick getTemplates failed: ${detail}`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.templates)) return data.templates;
  return [];
};

/**
 * Resolve exact template names (case-insensitive) to DoubleTick template objects.
 * Searches across all WABA numbers by default.
 *
 * @param {string[]} names
 * @param {{ status?: string, language?: string, allWabaPhoneNumbers?: boolean }} [options]
 * @returns {Promise<Record<string, object | null>>}
 */
export const resolveTemplatesByName = async (names, options = {}) => {
  const unique = [
    ...new Set(
      (names ?? [])
        .map((n) => String(n || "").trim())
        .filter(Boolean),
    ),
  ];

  /** @type {Record<string, object | null>} */
  const result = {};
  for (const name of unique) result[name] = null;

  await Promise.all(
    unique.map(async (name) => {
      try {
        const list = await getTemplates({
          name,
          status: options.status || "ALL",
          language: options.language,
          allWabaPhoneNumbers: options.allWabaPhoneNumbers !== false,
        });
        const exact =
          list.find(
            (t) => String(t?.name || "").toLowerCase() === name.toLowerCase(),
          ) ||
          list.find((t) =>
            String(t?.name || "")
              .toLowerCase()
              .includes(name.toLowerCase()),
          ) ||
          null;
        result[name] = exact;
      } catch (err) {
        console.error(`resolveTemplatesByName(${name}):`, err.message);
        result[name] = null;
      }
    }),
  );

  return result;
};

/**
 * Create / register a WhatsApp template via DoubleTick.
 * @see https://docs.doubletick.io/reference/create-template
 *
 * Posts to `POST /template`. New templates start as PENDING until Meta reviews them.
 *
 * @param {{
 *   name: string,
 *   language: string,
 *   category: 'MARKETING' | 'UTILITY',
 *   components: object,
 *   wabaNumbers?: string[],
 *   allowCategoryUpdate?: boolean,
 * }} payload
 * @returns {Promise<{ ok: boolean, status: number, data: object }>}
 */
export const createWhatsAppTemplate = async (payload) => {
  const apiKey = process.env.DOUBLETICK_API_KEY;
  if (!apiKey) {
    throw new Error("DOUBLETICK_API_KEY is not configured");
  }

  if (!payload?.name || !payload?.language || !payload?.category || !payload?.components) {
    throw new Error("name, language, category, and components are required");
  }

  const body = {
    name: String(payload.name).trim(),
    language: String(payload.language).trim(),
    category: String(payload.category).trim().toUpperCase(),
    components: payload.components,
    allowCategoryUpdate:
      payload.allowCategoryUpdate != null
        ? Boolean(payload.allowCategoryUpdate)
        : true,
  };

  if (Array.isArray(payload.wabaNumbers) && payload.wabaNumbers.length > 0) {
    body.wabaNumbers = payload.wabaNumbers.map((n) => String(n).trim()).filter(Boolean);
  } else if (process.env.DOUBLETICK_FROM) {
    const from = String(process.env.DOUBLETICK_FROM).trim();
    body.wabaNumbers = [from.startsWith("+") ? from : `+${from}`];
  }

  const response = await fetch(`${BASE_URL}/template`, {
    method: "POST",
    headers: {
      Authorization: apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
  });

  let data;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const detail =
      data?.message || data?.error || response.statusText || "Unknown error";
    const error = new Error(
      Array.isArray(detail) ? detail.join(", ") : String(detail)
    );
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return { ok: true, status: response.status, data: data ?? { success: true } };
};
