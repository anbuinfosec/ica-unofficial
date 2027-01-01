"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function editMedia(mediaId, caption, callback) {
    try {
      const result = await ctx.request.send({
        method: 'POST',
        url: `/api/v1/media/${mediaId}/edit_media/`,
        form: {
          _csrftoken: ctx.state.cookieCsrfToken,
          _uid: ctx.state.cookieUserId,
          _uuid: ctx.state.uuid,
          mediaId: mediaId,
          caption: caption,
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
