"use strict";

/**
 * Search Instagram hashtags
 * Dual-mode: Web GraphQL (PolarisSearchBoxRefetchableQuery) + App REST (/api/v1/tags/search/)
 */

const crypto = require("crypto");
const { DOC_IDS } = require("../utils/web-graphql");

module.exports = function(defaultFuncs, api, ctx) {
  return async function searchHashtags(query, callback) {
    try {
      const q = String(query || "").replace(/^#/, "").trim();
      if (!q) throw new Error("Hashtag query is required");

      const useWeb = ctx.state.mode === "web" || (ctx.state.mode !== "app" && ctx.state.isWebSession && !ctx.state.authorization);

      if (useWeb) {
        try {
          const res = await ctx.request.graphql(DOC_IDS.SEARCH_TOP, {
            data: {
              context: "blended",
              include_reel: "true",
              query: `#${q}`,
              rank_token: "",
              search_session_id: crypto.randomUUID(),
              search_surface: "web_top_search"
            },
            hasQuery: true
          });
          const conn = res?.data?.xdt_api__v1__fbsearch__topsearch_connection;
          if (conn) {
            const results = (conn.hashtags || []).map(item => item.hashtag || item);
            const payload = { results, status: "ok" };
            if (callback) callback(null, payload);
            return payload;
          }
        } catch (webErr) {
          if (ctx.state.mode === "web") throw webErr;
        }
      }

      const result = await ctx.request.sendApp({
        method: "GET",
        url: "/api/v1/tags/search/",
        qs: { q }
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
