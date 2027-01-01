"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function getUserFollowers(userId, callback) {
    try {
      const result = await ctx.request.send({
        method: 'GET',
        url: `/api/v1/friendships/${userId}/followers/`,
        qs: {
          userId: userId,
        }
      });
      if (callback) callback(null, result.users || result);
      return result.users || result;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
