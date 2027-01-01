"use strict";

/**
 * Update Instagram thread title - DIRECT API
 * Endpoint: POST /api/v1/direct_v2/threads/{thread}/update_title/
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function updateThreadTitle(threadID, title, callback) {
    try {
      const csrftoken = ctx.state.cookieCsrfToken;

      const form = {
        _uuid: ctx.uuid,
        _uid: ctx.userId,
        _csrftoken: csrftoken,
        title: title
      };

      const result = await ctx.request.send({
        method: 'POST',
        url: `/api/v1/direct_v2/threads/${threadID}/update_title/`,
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
