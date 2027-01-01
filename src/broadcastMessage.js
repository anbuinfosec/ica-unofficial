"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function broadcastMessage(message, threadIds, callback) {
    try {
      const result = await ctx.request.send({
        method: 'POST',
        url: `/api/v1/direct_v2/threads/broadcast/text/`,
        form: {
          _csrftoken: ctx.state.cookieCsrfToken,
          _uid: ctx.state.cookieUserId,
          _uuid: ctx.state.uuid,
          message: message,
          threadIds: threadIds,
        }
      });
      if (callback) callback(null, result);
      return result;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
