"use strict";

/**
 * Mark a message as delivered (compatible with fb-chat-api interface)
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function markAsDelivered(threadID, messageID, callback) {
    return api.markItemSeen(threadID, messageID, callback);
  };
};
