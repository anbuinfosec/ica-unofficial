"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function getLocationFeedByLocation(locationId, callback) {
    try {
      const result = await ctx.request.send({
        method: 'GET',
        url: `/api/v1/locations/${locationId}/story/`,
        qs: {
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
