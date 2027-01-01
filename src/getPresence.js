"use strict";

/**
 * Get presence status
 * Dual-mode: Web GraphQL (IGPresenceUnifiedSetupQuery) + App REST (/api/v1/direct_v2/get_presence/)
 */

const { DOC_IDS } = require("../utils/web-graphql");

module.exports = function(defaultFuncs, api, ctx) {
  return async function getPresence(callback) {
    try {
      const useWeb = ctx.state.mode === "web" || (ctx.state.mode !== "app" && ctx.state.isWebSession && !ctx.state.authorization);

      if (useWeb) {
        try {
          const res = await ctx.request.graphql(DOC_IDS.PRESENCE_SETUP, {});
          if (res?.data) {
            const payload = { ...res.data, status: "ok" };
            if (callback) callback(null, payload);
            return payload;
          }
        } catch (webErr) {
          if (ctx.state.mode === "web") throw webErr;
        }
      }

      const result = await ctx.request.sendApp({
        method: "GET",
        url: "/api/v1/direct_v2/get_presence/"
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
