"use strict";

/**
 * Get Instagram home timeline feed
 * Dual-mode: Web GraphQL (PolarisFeedTimelineRootV2Query) + App REST (/api/v1/feed/timeline/)
 */

const { DOC_IDS } = require("../utils/web-graphql");

module.exports = function(defaultFuncs, api, ctx) {
  return async function getFeed(options = {}, callback) {
    if (typeof options === "function") {
      callback = options;
      options = {};
    }

    try {
      const useWeb = ctx.state.mode === "web" || (ctx.state.mode !== "app" && ctx.state.isWebSession && !ctx.state.authorization);

      if (useWeb) {
        try {
          const tokens = await ctx.request.ensureWebTokens();
          const res = await ctx.request.graphql(DOC_IDS.FEED_TIMELINE, {
            after: options.after || null,
            before: null,
            data: {
              device_id: tokens.mqttClientId || ctx.uuid,
              is_async_ads_double_request: "0",
              is_async_ads_in_headload_enabled: "0",
              is_async_ads_rti: "0",
              rti_delivery_backend: "0"
            },
            first: options.count || 10,
            last: null,
            variant: "home",
            __relay_internal__pv__PolarisShortDramaEnabledrelayprovider: true,
            __relay_internal__pv__PolarisProductTagIndicatorEnabledrelayprovider: true,
            __relay_internal__pv__PolarisLinksInMediaEnabledrelayprovider: true,
            __relay_internal__pv__PolarisMultiCaptionCarouselEnabledrelayprovider: false,
            __relay_internal__pv__PolarisFeaturesViewCountEnabledrelayprovider: true,
            __relay_internal__pv__PolarisThreadsStyleCommentsEnabledrelayprovider: false,
            __relay_internal__pv__PolarisReelsRecoDebugOverlayEnabledrelayprovider: false,
            __relay_internal__pv__PolarisIsMobileWebrelayprovider: false,
            __relay_internal__pv__PolarisLegalReportEnabledrelayprovider: false,
            __relay_internal__pv__PolarisAdDebugToolEnabledrelayprovider: false,
            __relay_internal__pv__PolarisSuggestedUserFeedUnitCardsEnabledrelayprovider: true
          });
          const conn = res?.data?.xdt_api__v1__feed__timeline__connection;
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
        method: "POST",
        url: "/api/v1/feed/timeline/",
        form: {
          _csrftoken: ctx.state.cookieCsrfToken,
          _uuid: ctx.uuid || ctx.state.uuid,
          is_prefetch: "0",
          reason: "cold_start_fetch"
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
