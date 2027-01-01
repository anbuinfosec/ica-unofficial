"use strict";

/**
 * Remove a user from a group thread (fb-chat-api compatible)
 * 
 * On Instagram, only the current user can leave a thread.
 * Instagram doesn't have admin-based user removal like Facebook.
 * This wraps the leave() API method for compatibility.
 * 
 * Usage:
 *   removeUserFromGroup(userID, threadID, callback)
 */

const log = require("npmlog");

module.exports = function(defaultFuncs, api, ctx) {
  return function removeUserFromGroup(userID, threadID, callback) {
    let resolveFunc = () => {}, rejectFunc = () => {};
    const returnPromise = new Promise((resolve, reject) => {
      resolveFunc = resolve;
      rejectFunc = reject;
    });
    
    if (!callback || typeof callback !== 'function') {
      callback = (err, data) => {
        if (err) return rejectFunc(err);
        resolveFunc(data);
      };
    }
    
    (async () => {
      try {
        // Check if removing self or another user
        const currentUserID = ctx.userID.toString();
        const targetUserID = userID.toString();
        
        if (currentUserID === targetUserID) {
          // Removing self - use leave API
          const result = await api.leaveThread(threadID);
          callback(null, result);
        } else {
          // Instagram doesn't support removing other users via API
          // Only group admins can remove users via the app UI
          const error = new Error(
            'Instagram API does not support removing other users from threads. ' +
            'Only you can leave a thread using this API. ' +
            'To remove other users, use the Instagram app as a group admin.'
          );
          log.warn("removeUserFromGroup", error.message);
          callback(error);
        }
      } catch (error) {
        log.error("removeUserFromGroup", error.message);
        callback(error);
      }
    })();
    
    return returnPromise;
  };
};
