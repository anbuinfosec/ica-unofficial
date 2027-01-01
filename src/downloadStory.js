"use strict";

/**
 * Download active Instagram stories (or a highlight reel) by @username, userID, or story/highlight URL.
 */

const path = require("path");
const { parseInstagramUrl, downloadFile } = require("../utils/media-helper");

module.exports = function(defaultFuncs, api, ctx) {
  return async function downloadStory(target, outputDir = null, callback) {
    if (typeof outputDir === "function") {
      callback = outputDir;
      outputDir = null;
    }

    try {
      const parsed = parseInstagramUrl(target);
      const storyData = await api.getUserStory(target);
      let items = storyData?.items || [];

      // If a specific storyId was in the URL, filter to that story
      if (parsed.type === "story" && parsed.storyId) {
        const matched = items.filter(it => it.id.startsWith(parsed.storyId));
        if (matched.length > 0) items = matched;
      }

      if (items.length === 0) {
        return {
          reelId: storyData?.reelId || "",
          username: storyData?.username || parsed.username || "",
          count: 0,
          files: []
        };
      }

      const files = [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (!it.url) continue;
        let targetPath = null;
        if (outputDir) {
          const safeName = (storyData.username || storyData.reelId || "story").replace(/[^a-zA-Z0-9._-]/g, "_");
          targetPath = path.extname(outputDir) && items.length === 1
            ? outputDir
            : path.join(outputDir, `story_${safeName}_${i + 1}.${it.ext}`);
        }
        const dl = await downloadFile(it.url, targetPath);
        files.push({
          id: it.id,
          type: it.type,
          url: it.url,
          thumbnailUrl: it.thumbnailUrl,
          takenAt: it.takenAt,
          path: dl.path,
          buffer: dl.buffer,
          size: dl.size,
          contentType: dl.contentType
        });
      }

      const result = {
        reelId: storyData.reelId,
        username: storyData.username,
        count: files.length,
        files
      };

      if (callback) callback(null, result);
      return result;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
