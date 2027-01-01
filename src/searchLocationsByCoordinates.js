"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function searchLocationsByCoordinates(latitude, longitude, callback) {
    try {
      const result = await ctx.request.send({
        method: 'GET',
        url: `/api/v1/location_search/`,
        qs: {
          latitude: latitude,
          longitude: longitude,
        }
      });
      if (callback) callback(null, result.venues || result);
      return result.venues || result;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
