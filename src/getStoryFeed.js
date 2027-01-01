"use strict";

/**
 * Get Instagram story feed (reels tray)
 * Dual-mode: Web GraphQL (PolarisStoriesV3TrayContainerQuery) + App REST (/api/v1/feed/reels_tray/)
 */

const { DOC_IDS } = require("../utils/web-graphql");

module.exports = function(defaultFuncs, api, ctx) {
  return async function getStoryFeed(callback) {
    try {
      const useWeb = ctx.state.mode === "web" || (ctx.state.mode !== "app" && ctx.state.isWebSession && !ctx.state.authorization);

      if (useWeb) {
        try {
          const res = await ctx.request.graphql(DOC_IDS.STORIES_TRAY, {
            data: { is_following_feed: false, reason: "web_home" }
          });
          const tray = res?.data?.xdt_api__v1__feed__reels_tray;
          if (tray) {
            const payload = { ...tray, viewer: res?.data?.xdt_viewer?.user || null, status: "ok" };
            if (callback) callback(null, payload);
            return payload;
          }
        } catch (webErr) {
          if (ctx.state.mode === "web") throw webErr;
        }
      }

      const result = await ctx.request.sendApp({
        method: "GET",
        url: "/api/v1/feed/reels_tray/"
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
