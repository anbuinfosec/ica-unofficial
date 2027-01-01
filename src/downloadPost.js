"use strict";

/**
 * Download an Instagram Post (photo, video, or all slides of a carousel) from URL or shortcode.
 */

const path = require("path");
const { downloadFile } = require("../utils/media-helper");

module.exports = function(defaultFuncs, api, ctx) {
  return async function downloadPost(urlOrShortcode, outputDir = null, callback) {
    if (typeof outputDir === "function") {
      callback = outputDir;
      outputDir = null;
    }

    try {
      const media = await api.getMediaByUrl(urlOrShortcode);
      if (!media.assets || media.assets.length === 0) {
        throw new Error("No downloadable media found in this post");
      }

      const files = [];
      for (const asset of media.assets) {
        let targetPath = null;
        if (outputDir) {
          targetPath = path.extname(outputDir) && media.assets.length === 1
            ? outputDir
            : path.join(outputDir, `post_${media.shortcode || media.mediaId}_${asset.index + 1}.${asset.ext}`);
        }
        const dl = await downloadFile(asset.url, targetPath);
        files.push({
          index: asset.index,
          type: asset.type,
          url: asset.url,
          thumbnailUrl: asset.thumbnailUrl,
          path: dl.path,
          buffer: dl.buffer,
          size: dl.size,
          contentType: dl.contentType
        });
      }

      const result = {
        shortcode: media.shortcode,
        mediaId: media.mediaId,
        mediaType: media.mediaType,
        username: media.username,
        caption: media.caption,
        likes: media.likes,
        comments: media.comments,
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
