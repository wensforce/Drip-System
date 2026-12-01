const send = (res, statusCode, payload = {}) => {
  return res.status(statusCode).json({
    success: statusCode >= 200 && statusCode < 300,
    ...payload,
  });
};

export const ok = (res, data = null, message = "OK") => {
  return send(res, 200, { message, ...(data !== null && { data }) });
};

export const created = (res, data = null, message = "Created") => {
  return send(res, 201, { message, ...(data !== null && { data }) });
};

export const noContent = (res) => {
  return res.status(204).send();
};

export const badRequest = (res, message = "Bad request", errors = null) => {
  return send(res, 400, { message, ...(errors && { errors }) });
};

export const unauthorized = (res, message = "Unauthorized") => {
  return send(res, 401, { message });
};

export const forbidden = (res, message = "Forbidden") => {
  return send(res, 403, { message });
};

export const notFound = (res, message = "Not found") => {
  return send(res, 404, { message });
};

export const conflict = (res, message = "Conflict") => {
  return send(res, 409, { message });
};

export const unprocessable = (res, message = "Unprocessable entity", errors = null) => {
  return send(res, 422, { message, ...(errors && { errors }) });
};

export const badGateway = (res, message = "Bad gateway", data = null) => {
  return send(res, 502, { message, ...(data !== null && { data }) });
};

export const serverError = (res, message = "Internal server error") => {
  return send(res, 500, { message });
};
