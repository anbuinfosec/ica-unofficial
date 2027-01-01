"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function getHighlights(userId, callback) {
    return api.getHighlightsTray(userId, callback);
  };
};
