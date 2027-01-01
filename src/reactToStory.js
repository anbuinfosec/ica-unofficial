"use strict";

/**
 * React to an Instagram story with emoji - DIRECT API
 * Endpoint: POST /api/v1/media/{mediaId}/react/
 * Note: Stories must have supports_reel_reactions: true
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function reactToStory(mediaId, reactionEmoji, callback) {
    try {
      const csrftoken = ctx.state.cookieCsrfToken;

      const form = {
        _uuid: ctx.uuid,
        _uid: ctx.userId,
        _csrftoken: csrftoken,
        reaction: reactionEmoji || '❤️',
        client_context: Date.now().toString()
      };

      const result = await ctx.request.send({
        method: 'POST',
        url: `/api/v1/media/${mediaId}/react/`,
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
