"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function getRelatedHashtags(hashtag, callback) {
    try {
      const result = await ctx.request.send({
        method: 'GET',
        url: `/api/v1/tags/search/`,
        qs: {
          hashtag: hashtag,
        }
      });
      if (callback) callback(null, result.results || result);
      return result.results || result;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
