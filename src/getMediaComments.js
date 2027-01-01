"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function getMediaComments(mediaId, callback) {
    try {
      const result = await ctx.request.send({
        method: 'GET',
        url: `/api/v1/media/${mediaId}/comments/`,
        qs: {
          mediaId: mediaId,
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
