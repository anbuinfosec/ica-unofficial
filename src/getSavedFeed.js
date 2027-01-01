"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function getSavedFeed(callback) {
    try {
      const result = await ctx.request.send({
        method: 'GET',
        url: `/api/v1/feed/saved/`
      });
      if (callback) callback(null, result);
      return result;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
