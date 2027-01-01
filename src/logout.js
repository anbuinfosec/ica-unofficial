"use strict";

const utils = require("../utils");
const log = require("npmlog");

module.exports = function(defaultFuncs, api, ctx) {
  return function logout(callback) {
    let resolveFunc = function() {};
    let rejectFunc = function() {};
    const returnPromise = new Promise(function(resolve, reject) {
      resolveFunc = resolve;
      rejectFunc = reject;
    });
    
    if (!callback || typeof callback !== 'function') {
      callback = function(err, data) {
        if (err) return rejectFunc(err);
        resolveFunc(data);
      };
    }
    
    const form = ctx.request.sign({
      _csrftoken: ctx.state.cookieCsrfToken,
      _uuid: ctx.state.uuid
    });
    
    defaultFuncs
      .post('/api/v1/accounts/logout/', ctx, form)
      .then(function(resData) {
        // Cookie cleared automatically when session ends
        ctx.loggedIn = false;
        callback(null, resData);
      })
      .catch(function(err) {
        log.error("logout", err);
        return callback(err);
      });
    
    return returnPromise;
  };
};
