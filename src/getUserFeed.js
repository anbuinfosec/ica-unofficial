"use strict";

/**
 * Get Instagram user posts feed
 * Dual-mode: Web GraphQL (PolarisProfilePostsQuery) + App REST (/api/v1/feed/user/{userId}/)
 */

const { DOC_IDS } = require("../utils/web-graphql");

module.exports = function(defaultFuncs, api, ctx) {
  return async function getUserFeed(userIdOrUsername, options = {}, callback) {
    if (typeof options === "function") {
      callback = options;
      options = {};
    }

    try {
      const target = String(userIdOrUsername || ctx.userID);
      const useWeb = ctx.state.mode === "web" || (ctx.state.mode !== "app" && ctx.state.isWebSession && !ctx.state.authorization);

      if (useWeb) {
        try {
          let username = target.replace(/^@/, "");
          if (/^\d+$/.test(username)) {
            const info = await api.getUserInfo(username);
            username = info?.user?.username || username;
          }
          const res = await ctx.request.graphql(DOC_IDS.PROFILE_POSTS, {
            data: {
              count: options.count || 12,
              include_reel_media_seen_timestamp: true,
              include_relationship_info: true,
              latest_besties_reel_media: true,
              latest_reel_media: true
            },
            username,
            __relay_internal__pv__PolarisProductTagIndicatorEnabledrelayprovider: true,
            __relay_internal__pv__PolarisLinksInMediaEnabledrelayprovider: true,
            __relay_internal__pv__PolarisMultiCaptionCarouselEnabledrelayprovider: false,
            __relay_internal__pv__PolarisShortDramaEnabledrelayprovider: true,
            __relay_internal__pv__PolarisFeaturesViewCountEnabledrelayprovider: true,
            __relay_internal__pv__PolarisSEOIsCrawlerrelayprovider: false,
            __relay_internal__pv__PolarisThreadsStyleCommentsEnabledrelayprovider: false,
            __relay_internal__pv__PolarisReelsRecoDebugOverlayEnabledrelayprovider: false,
            __relay_internal__pv__PolarisIsMobileWebrelayprovider: false
          });
          const conn = res?.data?.xdt_api__v1__feed__user_timeline_graphql_connection;
          if (conn) {
            const items = (conn.edges || []).map(e => e.node);
            const payload = { items, edges: conn.edges || [], page_info: conn.page_info || {}, status: "ok" };
            if (callback) callback(null, payload);
            return payload;
          }
        } catch (webErr) {
          if (ctx.state.mode === "web") throw webErr;
        }
      }

      const result = await ctx.request.sendApp({
        method: "GET",
        url: `/api/v1/feed/user/${target}/`,
        qs: { count: options.count || 12 }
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
