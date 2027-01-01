"use strict";

/**
 * Unblock an Instagram user
 * Dual-mode: Web GraphQL (usePolarisUnblockMutation) + App REST (/api/v1/friendships/unblock/{id}/)
 */

const { DOC_IDS } = require("../utils/web-graphql");

module.exports = function(defaultFuncs, api, ctx) {
  return async function unblockUser(userIdOrUsername, callback) {
    try {
      let userId = String(userIdOrUsername || "").trim();
      if (!userId) throw new Error("userId or username is required");
      if (!/^\d+$/.test(userId)) {
        const profile = await api.getProfileInfo(userId);
        userId = profile.id;
      }

      const useWeb = ctx.state.mode === "web" || (ctx.state.mode !== "app" && ctx.state.isWebSession && !ctx.state.authorization);

      if (useWeb) {
        try {
          const res = await ctx.request.graphql(DOC_IDS.UNBLOCK_USER, {
            target_user_id: userId,
            container_module: "profile"
          });
          const payload = { ...(res?.data || {}), userId, status: "ok" };
          if (callback) callback(null, payload);
          return payload;
        } catch (webErr) {
          if (ctx.state.mode === "web") throw webErr;
        }
      }

      const result = await ctx.request.sendApp({
        method: "POST",
        url: `/api/v1/friendships/unblock/${userId}/`,
        form: {
          _csrftoken: ctx.state.cookieCsrfToken,
          _uid: ctx.userID || ctx.state.cookieUserId,
          _uuid: ctx.uuid || ctx.state.uuid,
          user_id: userId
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
