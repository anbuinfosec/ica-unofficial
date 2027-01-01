"use strict";

/**
 * React to a DM message with an emoji (real-time MQTT with REST fallback)
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function sendReaction(threadID, itemID, emoji = "❤️", remove = false, callback) {
    if (typeof remove === "function") {
      callback = remove;
      remove = false;
    }
    if (typeof emoji === "function") {
      callback = emoji;
      emoji = "❤️";
    }

    try {
      if (!threadID || !itemID) throw new Error("threadID and itemID are required");

      if (ctx.mqttClient && ctx.mqttClient.connected) {
        const res = await ctx.mqttClient.sendReaction(threadID, itemID, emoji, remove);
        if (callback) callback(null, res);
        return res;
      }

      const res = await ctx.request.send({
        method: "POST",
        url: "/api/v1/direct_v2/threads/broadcast/reaction/",
        form: {
          _csrftoken: ctx.state.cookieCsrfToken,
          _uid: ctx.userID,
          _uuid: ctx.uuid || ctx.state.uuid,
          thread_ids: JSON.stringify([String(threadID)]),
          item_id: String(itemID),
          node_type: "item",
          reaction_type: "like",
          reaction_status: remove ? "deleted" : "created",
          emoji: String(emoji),
          action: "send_item"
        }
      });

      if (callback) callback(null, res.body || res);
      return res.body || res;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
