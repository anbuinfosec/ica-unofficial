"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function getLocationFeed(locationId, callback) {
    try {
      const result = await ctx.request.send({
        method: 'POST',
        url: `/api/v1/locations/${locationId}/sections/`,
        form: {
          _csrftoken: ctx.state.cookieCsrfToken,
          _uid: ctx.state.cookieUserId,
          _uuid: ctx.state.uuid,
          locationId: locationId,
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
