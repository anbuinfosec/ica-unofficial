"use strict";

/**
 * Set thread title (fb-chat-api compatible)
 * Delegates to updateThreadTitle
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function setTitle(newTitle, threadID, callback) {
    return api.updateThreadTitle(threadID, newTitle, callback);
  };
};
