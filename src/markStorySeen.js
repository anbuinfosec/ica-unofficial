"use strict";

/**
 * Mark a story item as seen
 * Dual-mode: Web GraphQL (PolarisStoriesV3SeenMutation) + App REST (/api/v1/media/seen/)
 */

const { DOC_IDS } = require("../utils/web-graphql");

module.exports = function(defaultFuncs, api, ctx) {
  return async function markStorySeen(reelId, reelMediaId, takenAt, callback) {
    if (typeof takenAt === "function") {
      callback = takenAt;
      takenAt = Math.floor(Date.now() / 1000);
    }

    try {
      const useWeb = ctx.state.mode === "web" || (ctx.state.mode !== "app" && ctx.state.isWebSession && !ctx.state.authorization);

      if (useWeb && reelId && reelMediaId) {
        try {
          const res = await ctx.request.graphql(DOC_IDS.STORY_SEEN, {
            reelId: String(reelId),
            reelMediaId: String(reelMediaId),
            reelMediaOwnerId: String(reelId),
            reelMediaTakenAt: Number(takenAt) || Math.floor(Date.now() / 1000),
            viewSeenAt: Math.floor(Date.now() / 1000)
          });
          const payload = { ...(res?.data || {}), status: "ok" };
          if (callback) callback(null, payload);
          return payload;
        } catch (webErr) {
          if (ctx.state.mode === "web") throw webErr;
        }
      }

      const key = `${reelMediaId}_${reelId}`;
      const now = Math.floor(Date.now() / 1000);
      const result = await ctx.request.sendApp({
        method: "POST",
        url: "/api/v1/media/seen/",
        qs: { reel: 1 },
        form: {
          _csrftoken: ctx.state.cookieCsrfToken,
          _uid: ctx.userID,
          _uuid: ctx.uuid || ctx.state.uuid,
          reels: JSON.stringify({ [key]: [`${takenAt || now}_${now}`] })
        }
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
