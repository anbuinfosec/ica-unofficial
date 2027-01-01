"use strict";

/**
 * Download an Instagram Reel HD video (MP4) from URL or shortcode.
 */

const path = require("path");
const { downloadFile } = require("../utils/media-helper");

module.exports = function(defaultFuncs, api, ctx) {
  return async function downloadReel(urlOrShortcode, outputPath = null, callback) {
    if (typeof outputPath === "function") {
      callback = outputPath;
      outputPath = null;
    }

    try {
      const media = await api.getMediaByUrl(urlOrShortcode);
      const videoAsset = media.assets.find(a => a.type === "video") || media.assets[0];
      if (!videoAsset || !videoAsset.url) {
        throw new Error("No downloadable video found for this Reel");
      }

      let targetPath = outputPath;
      if (targetPath && !path.extname(targetPath)) {
        targetPath = path.join(targetPath, `reel_${media.shortcode || media.mediaId}.${videoAsset.ext}`);
      }

      const file = await downloadFile(videoAsset.url, targetPath);
      const result = {
        shortcode: media.shortcode,
        mediaId: media.mediaId,
        username: media.username,
        caption: media.caption,
        likes: media.likes,
        comments: media.comments,
        plays: media.plays,
        type: videoAsset.type,
        videoUrl: videoAsset.url,
        thumbnailUrl: videoAsset.thumbnailUrl,
        path: file.path,
        buffer: file.buffer,
        size: file.size,
        contentType: file.contentType
      };

      if (callback) callback(null, result);
      return result;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
