"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function getStoryViewers(storyId, callback) {
    try {
      const result = await ctx.request.send({
        method: 'GET',
        url: `/api/v1/media/${storyId}/list_reel_media_viewer/`,
        qs: {
          storyId: storyId,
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
