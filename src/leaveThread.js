"use strict";

/**
 * Leave an Instagram thread - DIRECT API
 * Endpoint: POST /api/v1/direct_v2/threads/{thread}/leave/
 * Note: Only removes yourself, NOT other users (Instagram has no removeUser API)
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function leaveThread(threadID, callback) {
    try {
      const csrftoken = ctx.state.cookieCsrfToken;

      const form = {
        _uuid: ctx.uuid,
        _uid: ctx.userId,
        _csrftoken: csrftoken
      };

      const result = await ctx.request.send({
        method: 'POST',
        url: `/api/v1/direct_v2/threads/${threadID}/leave/`,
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
