"use strict";

/**
 * Like an Instagram post or reel (by media ID, shortcode, or URL)
 * Dual-mode: Web GraphQL (PolarisAPILikePostMutation) + App REST (/api/v1/media/{id}/like/)
 */

const { DOC_IDS } = require("../utils/web-graphql");
const { parseInstagramUrl } = require("../utils/media-helper");

module.exports = function(defaultFuncs, api, ctx) {
  return async function likeMedia(mediaIdOrUrl, callback) {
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
          const tokens = await ctx.request.ensureWebTokens();
          const res = await ctx.request.graphql(DOC_IDS.LIKE_POST, {
            include_hidden_likes_string_variant: false,
            input: {
              actor_id: tokens.fbid || String(ctx.userID),
              client_mutation_id: String(Date.now()),
              container_module: "single_post",
              media_id: mediaId
            }
          });
          const payload = { ...(res?.data || {}), mediaId, status: "ok" };
          if (callback) callback(null, payload);
          return payload;
        } catch (webErr) {
          if (ctx.state.mode === "web") throw webErr;
        }
      }

      const result = await ctx.request.sendApp({
        method: "POST",
        url: `/api/v1/media/${mediaId}/like/`,
        form: {
          _csrftoken: ctx.state.cookieCsrfToken,
          _uid: ctx.userID || ctx.state.cookieUserId,
          _uuid: ctx.uuid || ctx.state.uuid,
          media_id: mediaId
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
