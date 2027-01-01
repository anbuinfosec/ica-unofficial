"use strict";

/**
 * Save (bookmark) an Instagram post or reel
 * Dual-mode: Web GraphQL (PolarisAPISavePostMutation) + App REST (/api/v1/media/{id}/save/)
 */

const { DOC_IDS } = require("../utils/web-graphql");
const { parseInstagramUrl } = require("../utils/media-helper");

module.exports = function(defaultFuncs, api, ctx) {
  return async function saveMedia(mediaIdOrUrl, callback) {
    try {
      let mediaId = String(mediaIdOrUrl || "").trim();
      if (!mediaId) throw new Error("mediaId or URL is required");
      if (!/^\d+$/.test(mediaId)) {
        const parsed = parseInstagramUrl(mediaId);
        if (parsed.mediaId) mediaId = parsed.mediaId;
      }

      const useWeb = ctx.state.mode === "web" || (ctx.state.mode !== "app" && ctx.state.isWebSession && !ctx.state.authorization);

      if (useWeb) {
        try {
          const res = await ctx.request.graphql(DOC_IDS.SAVE_POST, { input: { media_id: mediaId } });
          const payload = { ...(res?.data || {}), mediaId, status: "ok" };
          if (callback) callback(null, payload);
          return payload;
        } catch (webErr) {
          if (ctx.state.mode === "web") throw webErr;
        }
      }

      const result = await ctx.request.sendApp({
        method: "POST",
        url: `/api/v1/media/${mediaId}/save/`,
        form: {
          _csrftoken: ctx.state.cookieCsrfToken,
          _uid: ctx.userID || ctx.state.cookieUserId,
          _uuid: ctx.uuid || ctx.state.uuid
        }
      });
      const data = result.body || result;
      if (callback) callback(null, data);
      return data;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
