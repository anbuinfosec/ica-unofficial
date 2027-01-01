"use strict";

/**
 * Get ranked DM recipients
 * Dual-mode: Web GraphQL (IGDOmniPickerNullStateListQuery) + App REST (/api/v1/direct_v2/ranked_recipients/)
 */

const { DOC_IDS } = require("../utils/web-graphql");

module.exports = function(defaultFuncs, api, ctx) {
  return async function getRankedRecipients(options = {}, callback) {
    if (typeof options === "function") {
      callback = options;
      options = {};
    }

    try {
      const useWeb = ctx.state.mode === "web" || (ctx.state.mode !== "app" && ctx.state.isWebSession && !ctx.state.authorization);

      if (useWeb) {
        try {
          const res = await ctx.request.graphql(DOC_IDS.RANKED_RECIPIENTS, {
            input: {
              count_per_page: options.count || 20,
              is_private_share: false,
              views: ["DIRECT_USER_SEARCH_NULLSTATE"]
            }
          });
          const data = res?.data?.get_paginated_share_sheet_ranked_items;
          if (data) {
            const payload = { ranked_recipients: data.ranked_items || [], status: "ok" };
            if (callback) callback(null, payload);
            return payload;
          }
        } catch (webErr) {
          if (ctx.state.mode === "web") throw webErr;
        }
      }

      const result = await ctx.request.sendApp({
        method: "GET",
        url: "/api/v1/direct_v2/ranked_recipients/",
        qs: { mode: options.mode || "raven", show_threads: true }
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
