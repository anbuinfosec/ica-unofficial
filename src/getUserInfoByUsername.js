"use strict";

/**
 * Get Instagram user information by username
 * Dual-mode: Web GraphQL (Search + PolarisProfilePageContentQuery) + App REST (/api/v1/users/{username}/usernameinfo/)
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function getUserInfoByUsername(username, callback) {
    try {
      const cleanUsername = String(username || "").replace(/^@/, "").trim();
      if (!cleanUsername) throw new Error("username is required");

      const useWeb = ctx.state.mode === "web" || (ctx.state.mode !== "app" && ctx.state.isWebSession && !ctx.state.authorization);

      if (useWeb) {
        try {
          const searchRes = await api.searchUsers(cleanUsername);
          const users = searchRes?.users || [];
          const exact = users.find(u => u.username && u.username.toLowerCase() === cleanUsername.toLowerCase());
          if (exact && (exact.pk || exact.id)) {
            const full = await api.getUserInfo(exact.pk || exact.id);
            if (callback) callback(null, full);
            return full;
          }
        } catch (webErr) {
          if (ctx.state.mode === "web") throw webErr;
        }
      }

      const result = await ctx.request.sendApp({
        method: "GET",
        url: `/api/v1/users/${cleanUsername}/usernameinfo/`
      });

      const data = { ...(result.body || {}), body: result.body };
      if (callback) callback(null, data);
      return data;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
