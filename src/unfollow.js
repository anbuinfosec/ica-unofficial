"use strict";

module.exports = function(defaultFuncs, api, ctx) {
  return async function unfollow(userId, callback) {
    return api.unfollowUser(userId, callback);
  };
};
