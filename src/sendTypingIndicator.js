"use strict";

/**
 * Send typing indicator to a thread (real-time MQTT with REST fallback)
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function sendTypingIndicator(threadID, isTyping = true, callback) {
    if (typeof isTyping === "function") {
      callback = isTyping;
      isTyping = true;
    }

    try {
      if (!threadID) throw new Error("threadID is required");

      if (ctx.mqttClient && ctx.mqttClient.connected) {
        const res = await ctx.mqttClient.sendTyping(threadID, isTyping);
        if (callback) callback(null, res);
        return res;
      }

      const result = await ctx.request.send({
        method: "POST",
        url: "/api/v1/direct_v2/threads/broadcast/indicate_activity/",
        form: {
          _uuid: ctx.uuid || ctx.state.uuid,
          _uid: ctx.userID,
          _csrftoken: ctx.state.cookieCsrfToken,
          thread_id: String(threadID),
          activity_status: isTyping ? "1" : "0"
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
