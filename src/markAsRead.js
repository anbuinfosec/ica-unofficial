"use strict";

/**
 * Mark a DM item as read/seen (real-time MQTT with REST fallback)
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function markAsRead(threadID, itemID, callback) {
    if (typeof itemID === "function") {
      callback = itemID;
      itemID = null;
    }

    try {
      if (!threadID) throw new Error("threadID is required");

      if (ctx.mqttClient && ctx.mqttClient.connected && itemID) {
        const res = await ctx.mqttClient.markSeen(threadID, itemID);
        if (callback) callback(null, res);
        return res;
      }

      const result = await ctx.request.send({
        method: "POST",
        url: `/api/v1/direct_v2/threads/${threadID}/items/${itemID || Date.now()}/seen/`,
        form: {
          _uuid: ctx.uuid || ctx.state.uuid,
          _uid: ctx.userID,
          _csrftoken: ctx.state.cookieCsrfToken,
          thread_id: String(threadID),
          item_id: String(itemID || Date.now())
        }
      });

      if (callback) callback(null, result.body || result);
      return result.body || result;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
