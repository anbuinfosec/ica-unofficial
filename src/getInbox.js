"use strict";

/**
 * Get Instagram inbox (DM list)
 * Dual-mode: Web GraphQL (PolarisDirectInboxQuery) + App REST (/api/v1/direct_v2/inbox/)
 */

const { DOC_IDS, normalizeSlideMailboxToInbox } = require("../utils/web-graphql");

module.exports = function(defaultFuncs, api, ctx) {
  return async function getInbox(callback) {
    try {
      const useWeb = ctx.state.mode === "web" || (ctx.state.mode !== "app" && ctx.state.isWebSession && !ctx.state.authorization);

      if (useWeb) {
        try {
          const tokens = await ctx.request.ensureWebTokens();
          const res = await ctx.request.graphql(DOC_IDS.DIRECT_INBOX, {
            device_id_for_iris_subscription: tokens.mqttClientId || ctx.uuid,
            __relay_internal__pv__IGDIsProfessionalAccountGKrelayprovider: true,
            __relay_internal__pv__IGDPinnedThreadsRenderEnabledGKrelayprovider: true,
            __relay_internal__pv__IGDMaxUnreadMessagesCountrelayprovider: 5,
            __relay_internal__pv__IGDThreadListActionsEnabledGKrelayprovider: true
          });
          const mailbox = res?.data?.get_slide_mailbox_for_iris_subscription;
          const normalized = normalizeSlideMailboxToInbox(mailbox);
          if (callback) callback(null, normalized);
          return normalized;
        } catch (webErr) {
          if (ctx.state.mode === "web") throw webErr;
        }
      }

      const result = await ctx.request.sendApp({
        method: "GET",
        url: "/api/v1/direct_v2/inbox/",
        qs: {
          persistentBadging: true,
          use_unified_inbox: true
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
