"use strict";

/**
 * Get normalized Instagram profile info by username, @username, user ID, or profile URL.
 */

const { parseInstagramUrl } = require("../utils/media-helper");

module.exports = function(defaultFuncs, api, ctx) {
  return async function getProfileInfo(usernameOrId, callback) {
    if (typeof usernameOrId === "function") {
      callback = usernameOrId;
      usernameOrId = ctx.userID;
    }

    try {
      const target = usernameOrId || ctx.userID;
      const parsed = parseInstagramUrl(target);

      let res;
      if (parsed.type === "id") {
        res = await api.getUserInfo(parsed.id);
      } else if (parsed.type === "profile") {
        res = await api.getUserInfoByUsername(parsed.username);
      } else {
        res = await api.getUserInfoByUsername(String(target).replace(/^@/, ""));
      }

      const u = res?.user || res?.body?.user;
      if (!u) throw new Error(`Profile not found for: ${target}`);

      const hdPic =
        u.hd_profile_pic_url_info?.url ||
        (Array.isArray(u.hd_profile_pic_versions) && u.hd_profile_pic_versions[u.hd_profile_pic_versions.length - 1]?.url) ||
        u.profile_pic_url_hd ||
        u.profile_pic_url ||
        null;

      const profile = {
        id: String(u.pk || u.id || ""),
        fbid: u.fbid_v2 ? String(u.fbid_v2) : null,
        username: u.username || "",
        full_name: u.full_name || "",
        biography: u.biography || "",
        followers: u.follower_count ?? 0,
        following: u.following_count ?? 0,
        posts: u.media_count ?? 0,
        is_verified: Boolean(u.is_verified),
        is_private: Boolean(u.is_private),
        is_business: Boolean(u.is_business),
        category: u.category || u.category_name || "",
        external_url: u.external_url || (Array.isArray(u.bio_links) && u.bio_links[0]?.url) || "",
        profile_pic_url: u.profile_pic_url || hdPic,
        hd_profile_pic_url: hdPic,
        profile_url: u.username ? `https://www.instagram.com/${u.username}/` : "",
        raw: u
      };

      if (callback) callback(null, profile);
      return profile;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
