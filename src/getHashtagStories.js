"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function getHashtagStories(hashtag, callback) {
    try {
      const result = await ctx.request.send({
        method: 'GET',
        url: `/api/v1/tags/${hashtag}/info/`,
        qs: {
          hashtag: hashtag,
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
