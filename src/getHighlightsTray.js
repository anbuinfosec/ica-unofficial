"use strict";

/**
 * Get Instagram highlights tray for a user
 * Dual-mode: Web GraphQL (PolarisProfileStoryHighlightsTrayContentQuery) + App REST (/api/v1/highlights/{id}/highlights_tray/)
 */

const { DOC_IDS } = require("../utils/web-graphql");

module.exports = function(defaultFuncs, api, ctx) {
  return async function getHighlightsTray(userId, callback) {
    if (typeof userId === "function") {
      callback = userId;
      userId = ctx.userID;
    }

    try {
      const targetUserId = String(userId || ctx.userID);
      const useWeb = ctx.state.mode === "web" || (ctx.state.mode !== "app" && ctx.state.isWebSession && !ctx.state.authorization);

      if (useWeb) {
        try {
          const res = await ctx.request.graphql(DOC_IDS.PROFILE_HIGHLIGHTS, {
            first: "12",
            user_id: targetUserId
          });
          const highlights = res?.data?.highlights;
          if (highlights) {
            const tray = (highlights.edges || []).map(e => e.node);
            const payload = { tray, edges: highlights.edges || [], page_info: highlights.page_info || {}, status: "ok" };
            if (callback) callback(null, payload);
            return payload;
          }
        } catch (webErr) {
          if (ctx.state.mode === "web") throw webErr;
        }
      }

      const result = await ctx.request.sendApp({
        method: "GET",
        url: `/api/v1/highlights/${targetUserId}/highlights_tray/`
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
