"use strict";

/**
 * Delete / unsend a DM thread item (real-time MQTT with REST fallback)
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function deleteThreadItem(threadId, itemId, callback) {
    try {
      if (threadId && typeof threadId === "object") {
        callback = itemId;
        itemId = threadId.itemId || threadId.messageID;
        threadId = threadId.threadId || threadId.threadID;
      }

      if (!threadId || !itemId) {
        throw new Error("threadId and itemId are required");
      }

      if (ctx.mqttClient && ctx.mqttClient.connected) {
        const res = await ctx.mqttClient.unsendMessage(threadId, itemId);
        if (callback) callback(null, res);
        return res;
      }

      const result = await ctx.request.send({
        method: "POST",
        url: `/api/v1/direct_v2/threads/${threadId}/items/${itemId}/delete/`,
        form: {
          _csrftoken: ctx.state.cookieCsrfToken,
          _uid: ctx.userID || ctx.state.cookieUserId,
          _uuid: ctx.uuid || ctx.state.uuid,
          threadId: String(threadId),
          itemId: String(itemId)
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
