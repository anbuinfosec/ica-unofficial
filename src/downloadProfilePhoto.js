"use strict";

/**
 * Download HD profile photo for any Instagram user (by @username, userID, or profile URL).
 */

const path = require("path");
const { downloadFile } = require("../utils/media-helper");

module.exports = function(defaultFuncs, api, ctx) {
  return async function downloadProfilePhoto(usernameOrId, outputPath = null, callback) {
    if (typeof outputPath === "function") {
      callback = outputPath;
      outputPath = null;
    }

    try {
      const profile = await api.getProfileInfo(usernameOrId);
      const url = profile.hd_profile_pic_url || profile.profile_pic_url;
      if (!url) throw new Error(`No profile photo found for @${profile.username}`);

      let targetPath = outputPath;
      if (targetPath && !path.extname(targetPath)) {
        targetPath = path.join(targetPath, `${profile.username || profile.id}_pfp.jpg`);
      }

      const file = await downloadFile(url, targetPath);
      const result = {
        username: profile.username,
        userId: profile.id,
        full_name: profile.full_name,
        url,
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
