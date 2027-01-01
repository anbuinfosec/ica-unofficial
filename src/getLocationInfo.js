"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function getLocationInfo(locationId, callback) {
    try {
      const result = await ctx.request.send({
        method: 'GET',
        url: `/api/v1/locations/${locationId}/info/`,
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
