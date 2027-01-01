"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function getExploreFeed(callback) {
    try {
      const result = await ctx.request.send({
        method: 'GET',
        url: `/api/v1/discover/topical_explore/`
      });
      if (callback) callback(null, result);
      return result;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
