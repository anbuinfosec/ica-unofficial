"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function showFriendship(userId, callback) {
    try {
      const result = await ctx.request.send({
        method: 'GET',
        url: `/api/v1/friendships/show/${userId}/`,
        qs: {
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
