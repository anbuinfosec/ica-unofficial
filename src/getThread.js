"use strict";

/**
 * Get Instagram thread information & messages
 * Dual-mode: Web GraphQL (IGDThreadDetailQuery + inbox fallback) + App REST (/api/v1/direct_v2/threads/{id}/)
 */

const { DOC_IDS } = require("../utils/web-graphql");

module.exports = function(defaultFuncs, api, ctx) {
  return async function getThread(threadID, callback) {
    try {
      const tid = String(threadID);
      const useWeb = ctx.state.mode === "web" || (ctx.state.mode !== "app" && ctx.state.isWebSession && !ctx.state.authorization);

      if (useWeb) {
        try {
          // Try IGDThreadDetailQuery directly
          const res = await ctx.request.graphql(DOC_IDS.THREAD_DETAIL, {
            min_uq_seq_id: null,
            thread_fbid: tid,
            __relay_internal__pv__IGDEnableOffMsysChatThemesQErelayprovider: false,
            __relay_internal__pv__IGDInitialMessagePageCountrelayprovider: 20,
            __relay_internal__pv__IGDStoryReplyGroupingEnabledrelayprovider: false
          });
          let thread = res?.data?.get_slide_thread_nullable?.as_ig_direct_thread;

          // If caller passed thread_id (39-digit) instead of thread_fbid, resolve from inbox
          if (!thread) {
            const inbox = await api.getInbox();
            const match = (inbox?.inbox?.threads || []).find(
              t => t.thread_id === tid || t.thread_fbid === tid || t.thread_v2_id === tid
            );
            if (match) {
              if (match.thread_fbid && match.thread_fbid !== tid) {
                const res2 = await ctx.request.graphql(DOC_IDS.THREAD_DETAIL, {
                  min_uq_seq_id: null,
                  thread_fbid: match.thread_fbid,
                  __relay_internal__pv__IGDEnableOffMsysChatThemesQErelayprovider: false,
                  __relay_internal__pv__IGDInitialMessagePageCountrelayprovider: 20,
                  __relay_internal__pv__IGDStoryReplyGroupingEnabledrelayprovider: false
                });
                thread = res2?.data?.get_slide_thread_nullable?.as_ig_direct_thread || match;
              } else {
                thread = match;
              }
            }
          }

          if (thread) {
            const payload = { thread, status: "ok", body: { thread, status: "ok" } };
            if (callback) callback(null, payload);
            return payload;
          }
        } catch (webErr) {
          if (ctx.state.mode === "web") throw webErr;
        }
      }

      const result = await ctx.request.sendApp({
        method: "GET",
        url: `/api/v1/direct_v2/threads/${tid}/`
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
