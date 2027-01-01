"use strict";

/**
 * Create Instagram highlight reel - DIRECT API
 * Endpoint: POST /api/v1/highlights/create_reel/
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function createHighlight(mediaIds, title, coverId, callback) {
    try {
      const csrftoken = ctx.state.cookieCsrfToken;

      const form = {
        _uuid: ctx.uuid,
        _uid: ctx.userId,
        _csrftoken: csrftoken,
        supported_capabilities_new: JSON.stringify(ctx.state.supportedCapabilities || []),
        source: 'story_viewer_profile',
        creation_id: Date.now().toString(),
        cover: JSON.stringify({
          media_id: coverId || mediaIds[0]
        }),
        title: title,
        media_ids: JSON.stringify(mediaIds)
      };

      const result = await ctx.request.send({
        method: 'POST',
        url: '/api/v1/highlights/create_reel/',
        form
      });

      if (callback) callback(null, result);
      return result;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
