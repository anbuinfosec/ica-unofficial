"use strict";

/**
 * Get currently logged-in Instagram user profile
 * Dual-mode: Web token bootstrap / GraphQL + App REST fallback
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function getCurrentUser(callback) {
    try {
      let userData = null;

      if (ctx.state.isWebSession && !ctx.state.authorization) {
        const tokens = await ctx.request.ensureWebTokens();
        if (tokens.username) {
          userData = {
            pk: String(ctx.userID),
            id: String(ctx.userID),
            fbid: tokens.fbid || null,
            username: tokens.username,
            full_name: tokens.fullName || tokens.username
          };
        }
      }

      if (!userData) {
        try {
          const result = await ctx.request.sendApp({
            method: "GET",
            url: "/api/v1/accounts/current_user/",
            qs: { edit: true }
          });
          userData = result.body?.user || null;
        } catch (primaryErr) {
          const infoRes = await ctx.request.sendApp({
            method: "GET",
            url: `/api/v1/users/${ctx.userID}/info/`
          });
          userData = infoRes.body?.user || null;
        }
      }

      if (!userData) {
        throw new Error("Unable to retrieve current user profile");
      }

      if (callback) callback(null, userData);
      return userData;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
