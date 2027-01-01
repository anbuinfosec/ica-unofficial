"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function getPendingFriendRequests(callback) {
    try {
      const result = await ctx.request.send({
        method: 'GET',
        url: `/api/v1/friendships/pending/`
      });
      if (callback) callback(null, result);
      return result;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
