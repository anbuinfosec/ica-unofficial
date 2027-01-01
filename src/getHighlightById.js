"use strict";

/**
 * Get highlight reel items by highlight ID (e.g. "highlight:18029499352961095" or "18029499352961095")
 * Dual-mode: Web GraphQL (PolarisStoriesV3ReelPageStandaloneQuery) + App REST fallback
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function getHighlightById(highlightId, callback) {
    try {
      const cleanId = String(highlightId || "").startsWith("highlight:")
        ? String(highlightId)
        : `highlight:${highlightId}`;
      const res = await api.getUserStory(cleanId);
      if (callback) callback(null, res);
      return res;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
