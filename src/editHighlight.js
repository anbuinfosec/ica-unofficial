"use strict";

/**
 * Edit Instagram highlight reel - DIRECT API
 * Endpoint: POST /api/v1/highlights/{highlightId}/edit_reel/
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function editHighlight(highlightId, options, callback) {
    try {
      const csrftoken = ctx.state.cookieCsrfToken;

      const form = {
        _uuid: ctx.uuid,
        _uid: ctx.userId,
        _csrftoken: csrftoken,
        supported_capabilities_new: JSON.stringify(ctx.state.supportedCapabilities || []),
        source: options.source || 'story_viewer_default',
        added_media_ids: JSON.stringify(options.added || []),
        removed_media_ids: JSON.stringify(options.removed || []),
        cover: JSON.stringify({
          media_id: options.coverId
        }),
        title: options.title
      };

      const result = await ctx.request.send({
        method: 'POST',
        url: `/api/v1/highlights/${highlightId}/edit_reel/`,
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
