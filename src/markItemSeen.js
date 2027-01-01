"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function markItemSeen(threadId, itemId, callback) {
    try {
      const result = await ctx.request.send({
        method: 'POST',
        url: `/api/v1/direct_v2/threads/${threadId}/items/${itemId}/seen/`,
        form: {
          _csrftoken: ctx.state.cookieCsrfToken,
          _uid: ctx.state.cookieUserId,
          _uuid: ctx.state.uuid,
          threadId: threadId,
          itemId: itemId,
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
