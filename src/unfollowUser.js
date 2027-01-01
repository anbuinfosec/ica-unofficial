"use strict";

/**
 * Unfollow an Instagram user by user ID or @username
 * Dual-mode: Web GraphQL (usePolarisUnfollowMutation) + App REST (/api/v1/friendships/destroy/{id}/)
 */

const { DOC_IDS } = require("../utils/web-graphql");

module.exports = function(defaultFuncs, api, ctx) {
  return async function unfollowUser(userIdOrUsername, callback) {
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
          const res = await ctx.request.graphql(DOC_IDS.UNFOLLOW_USER, {
            target_user_id: userId,
            container_module: "profile",
            nav_chain: "PolarisProfilePostsTabRoot:profilePage:1:via_cold_start"
          });
          const data = res?.data?.xdt_destroy_friendship;
          if (data) {
            const payload = {
              friendship_status: data.friendship_status,
              username: data.username,
              userId: data.id || userId,
              status: "ok"
            };
            if (callback) callback(null, payload);
            return payload;
          }
        } catch (webErr) {
          if (ctx.state.mode === "web") throw webErr;
        }
      }

      const result = await ctx.request.sendApp({
        method: "POST",
        url: `/api/v1/friendships/destroy/${userId}/`,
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
