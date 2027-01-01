"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function removeFollower(userId, callback) {
    try {
      const result = await ctx.request.send({
        method: 'POST',
        url: `/api/v1/friendships/remove_follower/${userId}/`,
        form: {
          _csrftoken: ctx.state.cookieCsrfToken,
          _uid: ctx.state.cookieUserId,
          _uuid: ctx.state.uuid,
          userId: userId,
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
