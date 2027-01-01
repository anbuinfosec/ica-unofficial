"use strict";

/**
 * Send a direct message to a thread (delegates to sendMessage which uses real-time MQTT when connected)
 */

module.exports = function(defaultFuncs, api, ctx) {
  return async function sendDirectMessage(options, textArg, callback) {
    let threadId, text, cb;

    if (options && typeof options === "object" && !Array.isArray(options)) {
      threadId = options.threadId || options.thread_id || (Array.isArray(options.threadIds) ? options.threadIds[0] : options.threadIds);
      text = options.text || options.message || "";
      cb = typeof textArg === "function" ? textArg : callback;
    } else {
      threadId = Array.isArray(options) ? options[0] : options;
      text = textArg || "";
      cb = callback;
    }

    return api.sendMessage(text, threadId, cb);
  };
};
