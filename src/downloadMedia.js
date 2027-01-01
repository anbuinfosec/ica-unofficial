"use strict";

/**
 * Universal Instagram media downloader
 * Auto-detects Reel, Post/Carousel, Story, Highlight, Share Link, or Profile Photo.
 */

const { resolveInstagramUrl, parseInstagramUrl } = require("../utils/media-helper");

module.exports = function(defaultFuncs, api, ctx) {
  return async function downloadMedia(urlOrTarget, outputPath = null, callback) {
    if (typeof outputPath === "function") {
      callback = outputPath;
      outputPath = null;
    }

    try {
      const resolved = await resolveInstagramUrl(urlOrTarget);
      const parsed = parseInstagramUrl(resolved);
      let result;

      if (parsed.type === "reel") {
        result = { kind: "reel", ...(await api.downloadReel(resolved, outputPath)) };
      } else if (parsed.type === "post") {
        result = { kind: "post", ...(await api.downloadPost(resolved, outputPath)) };
      } else if (parsed.type === "shortcode") {
        try {
          result = { kind: "post", ...(await api.downloadPost(resolved, outputPath)) };
        } catch {
          result = { kind: "profile_photo", ...(await api.downloadProfilePhoto(resolved, outputPath)) };
        }
      } else if (parsed.type === "story" || parsed.type === "highlight") {
        result = { kind: parsed.type, ...(await api.downloadStory(resolved, outputPath)) };
      } else if (parsed.type === "profile" || parsed.type === "id") {
        result = { kind: "profile_photo", ...(await api.downloadProfilePhoto(resolved, outputPath)) };
      } else {
        throw new Error(`Unsupported Instagram target: ${urlOrTarget}`);
      }

      if (callback) callback(null, result);
      return result;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
