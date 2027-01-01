"use strict";

/**
 * Add a user to an Instagram thread - DIRECT API
 * Endpoint: POST /api/v1/direct_v2/threads/{thread}/add_user/
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function addUserToThread(userID, threadID, callback) {
    try {
      const csrftoken = ctx.state.cookieCsrfToken;

      const form = {
        _uuid: ctx.uuid,
        _uid: ctx.userId,
        _csrftoken: csrftoken,
        user_ids: JSON.stringify([userID.toString()])
      };

      const result = await ctx.request.send({
        method: 'POST',
        url: `/api/v1/direct_v2/threads/${threadID}/add_user/`,
        form
      });

      if (callback) callback(null, result);
      return result;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
