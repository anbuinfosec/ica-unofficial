"use strict";

/**
 * Fetch Instagram Post / Reel / Carousel info and direct download URLs from a URL or shortcode.
 */

const { resolveInstagramUrl, parseInstagramUrl, extractMediaAssets } = require("../utils/media-helper");

module.exports = function(defaultFuncs, api, ctx) {
  return async function getMediaByUrl(urlOrShortcode, callback) {
    try {
      const resolvedUrl = await resolveInstagramUrl(urlOrShortcode);
      const parsed = parseInstagramUrl(resolvedUrl);
      if (!parsed.mediaId) {
        throw new Error("Please provide a valid Instagram Post/Reel URL or shortcode");
      }

      const res = await ctx.request.send({
        method: "GET",
        url: `/api/v1/media/${parsed.mediaId}/info/`
      });

      const item = res?.body?.items?.[0];
      if (!item) throw new Error("Media not found or account is private");

      const assets = extractMediaAssets(item);
      const result = {
        mediaId: String(item.pk || parsed.mediaId),
        shortcode: item.code || parsed.shortcode || "",
        mediaType: item.media_type === 2 ? "video" : item.media_type === 8 ? "carousel" : "photo",
        productType: item.product_type || "",
        username: item.user?.username || "",
        fullName: item.user?.full_name || "",
        userId: String(item.user?.pk || ""),
        caption: item.caption?.text || "",
        likes: item.like_count ?? 0,
        comments: item.comment_count ?? 0,
        plays: item.play_count ?? item.view_count ?? 0,
        takenAt: item.taken_at ? new Date(item.taken_at * 1000).toISOString() : null,
        assets,
        raw: item
      };

      if (callback) callback(null, result);
      return result;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
