"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function removeUserFromThread(userId, threadId, callback) {
    try {
      const result = await ctx.request.send({
        method: 'POST',
        url: `/api/v1/direct_v2/threads/${threadId}/remove_user/`,
        form: {
          _csrftoken: ctx.state.cookieCsrfToken,
          _uid: ctx.state.cookieUserId,
          _uuid: ctx.state.uuid,
          userId: userId,
          threadId: threadId,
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
