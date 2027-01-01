"use strict";

const utils = require("../utils");
const log = require("npmlog");

module.exports = function(defaultFuncs, api, ctx) {
  return function httpGet(url, qs, customHeader, callback, notAPI) {
    let resolveFunc = function() {};
    let rejectFunc = function() {};
    
    const returnPromise = new Promise(function(resolve, reject) {
      resolveFunc = resolve;
      rejectFunc = reject;
    });
    
    if (utils.getType(qs) == "Function" || utils.getType(qs) == "AsyncFunction") {
      callback = qs;
      qs = {};
    }
    
    if (utils.getType(customHeader) == "Function" || utils.getType(customHeader) == "AsyncFunction") {
      callback = customHeader;
      customHeader = {};
    }
    
    customHeader = customHeader || {};
    
    callback = callback || function(err, data) {
      if (err) return rejectFunc(err);
      resolveFunc(data);
    };
    
    if (notAPI) {
      ctx.request.send({
        method: 'GET',
        url: url,
        qs: qs,
        headers: customHeader
      })
        .then(function(resData) {
          callback(null, resData.body);
        })
        .catch(function(err) {
          log.error("httpGet", err);
          return callback(err);
        });
    } else {
      defaultFuncs
        .get(url, ctx, qs)
        .then(function(resData) {
          callback(null, resData);
        })
        .catch(function(err) {
          log.error("httpGet", err);
          return callback(err);
        });
    }
    
    return returnPromise;
  };
};
