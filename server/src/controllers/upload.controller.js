import { createMediaPresign } from "../lib/s3.js";
import { ok, serverError } from "../utils/response.js";

export const getThumbnailPresign = async (req, res) => {
  try {
    const { fileName, contentType, kind = "thumbnail" } = req.body;
    const data = await createMediaPresign({ fileName, contentType, kind });
    return ok(res, data, "Presigned URL created");
  } catch (error) {
    console.error("getThumbnailPresign error:", error);
    return serverError(res, "Failed to create upload URL");
  }
};
