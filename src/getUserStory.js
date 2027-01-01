"use strict";

/**
 * Get active stories (or a highlight reel) for any Instagram user
 * Dual-mode: Web GraphQL (PolarisStoriesV3ReelPageStandaloneQuery) + App REST fallback
 */

const { DOC_IDS } = require("../utils/web-graphql");
const { parseInstagramUrl, extractMediaAssets } = require("../utils/media-helper");

module.exports = function(defaultFuncs, api, ctx) {
  return async function getUserStory(userIdOrUsername, callback) {
    if (typeof userIdOrUsername === "function") {
      callback = userIdOrUsername;
      userIdOrUsername = ctx.userID;
    }

    try {
      const input = userIdOrUsername || ctx.userID;
      const parsed = parseInstagramUrl(input);

      let reelId;
      let username = "";

      if (parsed.type === "highlight") {
        reelId = parsed.highlightId;
      } else if (parsed.type === "story") {
        const info = await api.getUserInfoByUsername(parsed.username);
        reelId = String(info?.user?.pk || info?.body?.user?.pk || "");
        username = parsed.username;
      } else if (parsed.type === "profile") {
        const info = await api.getUserInfoByUsername(parsed.username);
        reelId = String(info?.user?.pk || info?.body?.user?.pk || "");
        username = parsed.username;
      } else {
        reelId = String(parsed.id || input);
      }

      if (!reelId) throw new Error(`Could not resolve user/reel ID for: ${input}`);

      const useWeb = ctx.state.mode === "web" || (ctx.state.mode !== "app" && ctx.state.isWebSession && !ctx.state.authorization);

      if (useWeb) {
        try {
          const res = await ctx.request.graphql(DOC_IDS.STORIES_REEL_MEDIA, {
            reel_ids_arr: [reelId],
            __relay_internal__pv__PolarisCommunityNoteStoriesLabelEnabledrelayprovider: true,
            __relay_internal__pv__PolarisLegalReportEnabledrelayprovider: false
          });
          const reel = res?.data?.xdt_api__v1__feed__reels_media?.reels_media?.[0];
          const rawItems = reel?.items || [];
          const items = rawItems.map((it, idx) => {
            const assets = extractMediaAssets(it);
            return {
              id: String(it.pk || it.id || idx),
              type: assets[0]?.type || (it.video_versions ? "video" : "photo"),
              ext: assets[0]?.ext || (it.video_versions ? "mp4" : "jpg"),
              url: assets[0]?.url || null,
              thumbnailUrl: assets[0]?.thumbnailUrl || null,
              takenAt: it.taken_at ? new Date(it.taken_at * 1000).toISOString() : null,
              expiringAt: it.expiring_at ? new Date(it.expiring_at * 1000).toISOString() : null,
              raw: it
            };
          });

          const payload = {
            reelId,
            username: reel?.user?.username || username,
            count: items.length,
            items,
            status: "ok",
            raw: reel || null
          };
          if (callback) callback(null, payload);
          return payload;
        } catch (webErr) {
          if (ctx.state.mode === "web") throw webErr;
        }
      }

      const result = await ctx.request.sendApp({
        method: "GET",
        url: `/api/v1/feed/user/${reelId}/reel_media/`
      });

      const data = result.body || result;
      if (callback) callback(null, data);
      return data;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
