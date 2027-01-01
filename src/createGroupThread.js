"use strict";

/**
 * Create Instagram group thread
 * Note: Legacy REST /api/v1/direct_v2/create_group_thread/ requires a mobile API Authorization token;
 * calling it with a web browser sessionid can cause Instagram to invalidate the web session.
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function createGroupThread(userIDs, title, callback) {
    if (typeof title === "function") {
      callback = title;
      title = "";
    }

    try {
      const ids = Array.isArray(userIDs) ? userIDs.map(String) : [String(userIDs)];
      if (ids.length < 2) {
        throw new Error("Creating a group thread requires at least 2 recipient user IDs.");
      }

      if (ctx.state.isWebSession && !ctx.state.authorization) {
        throw new Error(
          "createGroupThread requires a mobile app session (login with username/password); " +
          "blocked in browser-cookie mode to protect your web sessionid from being invalidated by Instagram."
        );
      }

      const csrftoken = ctx.state.cookieCsrfToken;
      const form = {
        _uuid: ctx.uuid || ctx.state.uuid,
        _uid: ctx.userID || ctx.userId,
        _csrftoken: csrftoken,
        recipient_users: JSON.stringify(ids),
        thread_title: title || ""
      };

      const result = await ctx.request.sendApp({
        method: "POST",
        url: "/api/v1/direct_v2/create_group_thread/",
        form
      });

      if (callback) callback(null, result.body || result);
      return result.body || result;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
