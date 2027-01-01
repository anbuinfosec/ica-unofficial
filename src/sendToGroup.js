"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function sendToGroup(groupId, message, callback) {
    return api.sendMessage(message, groupId, callback);
  };
};
