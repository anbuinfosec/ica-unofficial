"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function unblock(userId, callback) {
    return api.unblockUser(userId, callback);
  };
};
