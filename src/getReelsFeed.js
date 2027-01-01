"use strict";

/**
 * Get Instagram reels / stories tray feed
 * Dual-mode: Web GraphQL (PolarisStoriesV3TrayContainerQuery) + App REST (/api/v1/feed/reels_tray/)
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function getReelsFeed(callback) {
    return api.getStoryFeed(callback);
  };
};
