"use strict";

/**
 * Get Instagram user information by user ID
 * Dual-mode: Web GraphQL (PolarisProfilePageContentQuery) + App REST (/api/v1/users/{id}/info/)
 */

const { DOC_IDS } = require("../utils/web-graphql");

module.exports = function(defaultFuncs, api, ctx) {
  return async function getUserInfo(userID, callback) {
    try {
      const uid = String(userID || ctx.userID);
      const useWeb = ctx.state.mode === "web" || (ctx.state.mode !== "app" && ctx.state.isWebSession && !ctx.state.authorization);

      if (useWeb) {
        try {
          const res = await ctx.request.graphql(DOC_IDS.PROFILE_CONTENT, {
            enable_integrity_filters: true,
            id: uid,
            __relay_internal__pv__PolarisCannesGuardianExperienceEnabledrelayprovider: true,
            __relay_internal__pv__PolarisCASB976ProfileEnabledrelayprovider: false,
            __relay_internal__pv__PolarisProfileInformTreatmentBannerEnabledrelayprovider: false,
            __relay_internal__pv__PolarisWebSchoolsEnabledrelayprovider: false,
            __relay_internal__pv__PolarisProfileRingsGradientEnabledrelayprovider: true,
            __relay_internal__pv__PolarisLegalReportEnabledrelayprovider: false,
            __relay_internal__pv__PolarisRepostsConsumptionEnabledrelayprovider: true,
            __relay_internal__pv__PolarisShortDramaEnabledrelayprovider: true
          });
          if (res?.data?.user) {
            const payload = { user: res.data.user, status: "ok", body: { user: res.data.user, status: "ok" } };
            if (callback) callback(null, payload);
            return payload;
          }
        } catch (webErr) {
          if (ctx.state.mode === "web") throw webErr;
        }
      }

      const result = await ctx.request.sendApp({
        method: "GET",
        url: `/api/v1/users/${uid}/info/`
      });

      const data = { ...(result.body || {}), body: result.body };
      if (callback) callback(null, data);
      return data;
    } catch (err) {
      if (callback) callback(err);
      throw err;
    }
  };
};
