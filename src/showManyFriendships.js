"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function showManyFriendships(userIds, callback) {
    try {
      const result = await ctx.request.send({
        method: 'POST',
        url: `/api/v1/friendships/show_many/`,
        form: {
          _csrftoken: ctx.state.cookieCsrfToken,
          _uid: ctx.state.cookieUserId,
          _uuid: ctx.state.uuid,
          userIds: userIds,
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
