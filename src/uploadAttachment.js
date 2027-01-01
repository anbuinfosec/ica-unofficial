"use strict";

/**
 * Upload attachment (photo/video) to Instagram
 */

const fs = require("fs");
const FormData = require("form-data");

module.exports = function(defaultFuncs, api, ctx) {
  return async function uploadAttachment(attachments, callback) {
    try {
      const attachmentArray = Array.isArray(attachments) ? attachments : [attachments];
      const results = [];

      for (const attachment of attachmentArray) {
        let dataBuffer = attachment;
        if (typeof attachment === "string" && fs.existsSync(attachment)) {
          dataBuffer = fs.readFileSync(attachment);
        }

        if (!Buffer.isBuffer(dataBuffer) && !(dataBuffer && typeof dataBuffer.pipe === "function")) {
          throw new Error("Attachment must be a file path, Buffer, or ReadableStream");
        }

        const uploadId = Date.now().toString();
        const form = new FormData();
        form.append("upload_id", uploadId);
        form.append("_uuid", ctx.uuid || ctx.state.uuid);
        form.append("_csrftoken", ctx.state.cookieCsrfToken);
        form.append("image_compression", JSON.stringify({ lib_name: "jt", lib_version: "1.3.0", quality: "87" }));
        form.append("photo", dataBuffer, {
          filename: `photo_${uploadId}.jpg`,
          contentType: "image/jpeg"
        });

        const res = await ctx.request.send({
          method: "POST",
          url: "/api/v1/upload/photo/",
          headers: form.getHeaders(),
          data: form
        });

        results.push({ upload_id: uploadId, ...(res.body || {}) });
      }

      const finalResult = results.length === 1 ? results[0] : results;
      if (callback) callback(null, finalResult);
      return finalResult;
    } catch (error) {
      if (callback) callback(error);
      throw error;
    }
  };
};
