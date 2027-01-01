"use strict";

/**
 * Delete Instagram highlight reel - DIRECT API
 * Endpoint: POST /api/v1/highlights/{highlightId}/delete_reel/
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function deleteHighlight(highlightId, callback) {
    try {
      const csrftoken = ctx.state.cookieCsrfToken;

      const form = {
        _uuid: ctx.uuid,
        _uid: ctx.userId,
        _csrftoken: csrftoken
      };

      const result = await ctx.request.send({
        method: 'POST',
        url: `/api/v1/highlights/${highlightId}/delete_reel/`,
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
