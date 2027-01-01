const { v4: uuidv4 } = require('uuid');
const tough = require('tough-cookie');
const Chance = require('chance');
const { promisify } = require('util');

class State {
  constructor() {
    // Generate device identifiers
    this.deviceId = `android-${this.generateRandomDeviceId()}`;
    this.uuid = uuidv4();
    this.phoneId = uuidv4();
    this.adid = uuidv4();
    
    // Cookie storage - Use CookieJar directly like nodejs-insta-private-api
    this.cookieJar = new tough.CookieJar();
    this.cookieStore = this.cookieJar.store; // Reference to internal store
    this.jar = this.cookieJar; // Alias for backwards compatibility
    
    // User session data
    this.authorization = null;
    this.isWebSession = false;
    this.webUserAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
    
    // Instagram API constants (matching nodejs-insta-private-api)
    this.signatureKey = '9193488027538fd3450b83b7d05286d4ca9599a0f7eeed90d8c85925698a05dc';
    this.signatureVersion = '4';
    this.appVersion = '408.0.0.51.78';
    this.appVersionCode = '380706635';
    this.userBreadcrumbKey = 'iN4$aGr0m';
    
    // Constants object for compatibility with nodejs-insta-private-api
    this.constants = {
      HOST: 'https://i.instagram.com/',
      HOSTNAME: 'i.instagram.com',
      WEB_HOSTNAME: 'www.instagram.com',
      LOGIN_EXPERIMENTS: 'ig_android_fci_onboarding_friend_search,ig_android_device_detection_info_upload,ig_android_account_linking_upsell_universe,ig_android_direct_main_tab_universe_v2,ig_android_allow_account_switch_once_media_upload_finish_universe,ig_android_sign_in_help_only_one_account_family_universe,ig_android_sms_retriever_backtest_universe,ig_android_direct_add_direct_to_android_native_photo_share_sheet,ig_android_spatial_account_switch_universe,ig_growth_android_profile_pic_prefill_with_fb_pic_2,ig_account_identity_logged_out_signals_global_holdout_universe,ig_android_prefill_main_account_username_on_login_screen_universe,ig_android_login_identifier_fuzzy_match,ig_android_mas_remove_close_friends_entrypoint,ig_android_shared_email_reg_universe,ig_android_video_render_codec_low_memory_gc,ig_android_custom_transitions_universe,ig_android_push_fcm,multiple_account_recovery_universe,ig_android_show_login_info_reminder_universe,ig_android_email_fuzzy_matching_universe,ig_android_one_tap_aymh_redesign_universe,ig_android_direct_send_like_from_notification,ig_android_suma_landing_page,ig_android_prefetch_debug_dialog,ig_android_smartlock_hints_universe,ig_android_black_out,ig_activation_global_discretionary_sms_holdout,ig_android_video_ffmpegutil_pts_fix,ig_android_multi_tap_login_new,ig_save_smartlock_universe,ig_android_caption_typeahead_fix_on_o_universe,ig_android_enable_keyboardlistener_redesign,ig_android_sign_in_password_visibility_universe,ig_android_nux_add_email_device,ig_android_direct_remove_view_mode_stickiness_universe,ig_android_hide_contacts_list_in_nux,ig_android_new_users_one_tap_holdout_universe,ig_android_ingestion_video_support_hevc_decoding,ig_android_mas_notification_badging_universe,ig_android_secondary_account_in_main_reg_flow_universe,ig_android_secondary_account_creation_universe,ig_android_account_recovery_auto_login,ig_android_pwd_encrytpion,ig_android_bottom_sheet_keyboard_leaks,ig_android_sim_info_upload,ig_android_mobile_http_flow_device_universe,ig_android_hide_fb_button_when_not_installed_universe,ig_android_account_linking_on_concurrent_user_session_infra_universe,ig_android_targeted_one_tap_upsell_universe,ig_android_gmail_oauth_in_reg,ig_android_account_linking_flow_shorten_universe,ig_android_vc_interop_use_test_igid_universe,ig_android_notification_unpack_universe,ig_android_registration_confirmation_code_universe,ig_android_device_based_country_verification,ig_android_log_suggested_users_cache_on_error,ig_android_reg_modularization_universe,ig_android_device_verification_separate_endpoint,ig_android_universe_noticiation_channels,ig_android_account_linking_universe,ig_android_hsite_prefill_new_carrier'
    };
    
    // App configuration
    this.language = 'en_US';
    this.timezoneOffset = String(new Date().getTimezoneOffset() * -60);
    this.radioType = 'wifi-none';
    this.appUserAgent = `Instagram ${this.appVersion} Android (29/10; 480dpi; 1080x2137; OnePlus; ONEPLUS A6003; OnePlus6; qcom; ${this.language}; ${this.appVersionCode})`;
    this.pigeonSessionId = uuidv4();
    this.igWWWClaim = '0';
    
    // Device string for User-Agent
    this.deviceString = '29/10;480dpi;1080x2137;OnePlus;ONEPLUS A6003;OnePlus6;qcom';
    this.build = this.appVersionCode;
    
    // Encryption keys (set after sync)
    this.passwordEncryptionKeyId = null;
    this.passwordEncryptionPubKey = null;
  }

  generateRandomDeviceId() {
    const chars = 'abcdef0123456789';
    let result = '';
    for (let i = 0; i < 16; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  /**
   * Generate device identifiers based on seed (username)
   * This ensures consistent device ID for the same username
   */
  generateDevice(seed) {
    const chance = new Chance(seed);
    
    // Generate consistent device ID for this seed
    const id = chance.string({
      pool: 'abcdef0123456789',
      length: 16,
    });
    
    this.deviceId = `android-${id}`;
    this.uuid = chance.guid();
    this.phoneId = chance.guid();
    this.adid = chance.guid();
    
    // Use consistent device string
    this.deviceString = '29/10;480dpi;1080x2137;OnePlus;ONEPLUS A6003;OnePlus6;qcom';
    this.build = '336415322';
  }

  // Extract a specific cookie by key across Instagram hosts
  extractCookie(key) {
    const urls = [
      'https://www.instagram.com/',
      this.constants.HOST,
      'https://instagram.com/'
    ];
    for (const url of urls) {
      try {
        const cookies = this.cookieJar.getCookiesSync(url);
        if (Array.isArray(cookies)) {
          const found = cookies.find(c => c.key === key);
          if (found) return found;
        }
      } catch (e) {
        // Ignore errors
      }
    }
    return null;
  }

  getCookieHeader(url = 'https://www.instagram.com/') {
    try {
      const cookieStr = this.cookieJar.getCookieStringSync(url);
      if (cookieStr) return cookieStr;
    } catch (e) {
      // Fall through to manual aggregation
    }
    const cookies = this.getCookies();
    return cookies.map(c => `${c.key}=${c.value}`).join('; ');
  }

  extractCookieValue(key) {
    const cookie = this.extractCookie(key);
    if (!cookie) {
      throw new Error(`Could not find cookie: ${key}`);
    }
    return cookie.value;
  }

  // Getter for CSRF token - extracts on-demand from cookieJar or igWWWClaim
  get cookieCsrfToken() {
    try {
      const value = this.extractCookieValue('csrftoken');
      return value;
    } catch {
      // Fallback to igWWWClaim which is set from x-ig-set-www-claim header
      if (this.igWWWClaim && this.igWWWClaim !== '0') {
        return this.igWWWClaim;
      }
      return 'missing';
    }
  }

  // Getter for user ID - extracts on-demand from cookieJar or authorization token
  get cookieUserId() {
    try {
      return this.extractCookieValue('ds_user_id');
    } catch {
      // Fallback to parsed authorization if available (matching nodejs-insta-private-api)
      this.updateAuthorization();
      if (!this.parsedAuthorization) return null;
      return this.parsedAuthorization.ds_user_id;
    }
  }

  // Getter for username - extracts on-demand from cookieJar
  get cookieUsername() {
    try {
      return this.extractCookieValue('ds_user');
    } catch {
      return null;
    }
  }

  // Check if authorization token is valid
  hasValidAuthorization() {
    return this.parsedAuthorization && this.parsedAuthorization.authorizationTag === this.authorization;
  }

  // Parse authorization token to extract user ID (matching nodejs-insta-private-api)
  updateAuthorization() {
    if (!this.authorization) {
      this.parsedAuthorization = undefined;
      return;
    }
    if (this.hasValidAuthorization()) return;
    if (typeof this.authorization === 'string' && this.authorization.startsWith('Bearer IGT:2:')) {
      try {
        const json = Buffer.from(this.authorization.substring('Bearer IGT:2:'.length), 'base64').toString();
        const parsed = JSON.parse(json);
        // Keep an extra tag to detect equality later
        parsed.authorizationTag = this.authorization;
        this.parsedAuthorization = parsed;
      } catch (e) {
        this.parsedAuthorization = undefined;
      }
    } else {
      this.parsedAuthorization = undefined;
    }
  }

  getCookies() {
    const urls = [
      'https://i.instagram.com',
      'https://www.instagram.com',
      'https://instagram.com'
    ];
    
    let allCookies = [];
    for (const url of urls) {
      try {
        const cookies = this.cookieJar.getCookiesSync(url);
        if (cookies && cookies.length > 0) {
          for (const cookie of cookies) {
            if (!allCookies.find(c => c.key === cookie.key)) {
              allCookies.push(cookie);
            }
          }
        }
      } catch (e) {
        // Ignore errors
      }
    }
    
    return allCookies;
  }

  // This method is no longer needed as we use getters
  extractCookies() {
    const cookies = this.getCookies();
  }

  serialize() {
    const cookieJarJson = this.cookieJar.toJSON();
    
    return {
      deviceId: this.deviceId,
      uuid: this.uuid,
      phoneId: this.phoneId,
      adid: this.adid,
      deviceString: this.deviceString,
      build: this.build,
      cookieUserId: this.cookieUserId,
      cookieCsrfToken: this.cookieCsrfToken,
      authorization: this.authorization,
      sessionId: this.sessionId,
      language: this.language,
      timezoneOffset: this.timezoneOffset,
      radioType: this.radioType,
      appUserAgent: this.appUserAgent,
      pigeonSessionId: this.pigeonSessionId,
      igWWWClaim: this.igWWWClaim,
      passwordEncryptionKeyId: this.passwordEncryptionKeyId,
      passwordEncryptionPubKey: this.passwordEncryptionPubKey,
      cookies: cookieJarJson
    };
  }

  async deserialize(data) {
    // Handle both string and object input
    const obj = typeof data === 'string' ? JSON.parse(data) : data;
    
    // Handle array of cookies (browser cookies or simplified appState)
    if (Array.isArray(obj)) {
      // Convert array to proper format
      const cookieObj = { cookies: obj };
      return this.deserialize(cookieObj);
    }
    
    // Restore all state properties
    this.deviceId = obj.deviceId || this.deviceId;
    this.uuid = obj.uuid || this.uuid;
    this.phoneId = obj.phoneId || this.phoneId;
    this.adid = obj.adid || this.adid;
    this.deviceString = obj.deviceString || this.deviceString;
    this.build = obj.build || this.build;
    // cookieUserId and cookieCsrfToken are now getters from cookies
    this.authorization = obj.authorization;
    this.sessionId = obj.sessionId;
    this.language = obj.language || 'en_US';
    this.timezoneOffset = obj.timezoneOffset || this.timezoneOffset;
    this.radioType = obj.radioType || this.radioType;
    this.appUserAgent = obj.appUserAgent || this.appUserAgent;
    this.pigeonSessionId = obj.pigeonSessionId || this.pigeonSessionId;
    this.igWWWClaim = obj.igWWWClaim || this.igWWWClaim;
    this.passwordEncryptionKeyId = obj.passwordEncryptionKeyId;
    this.passwordEncryptionPubKey = obj.passwordEncryptionPubKey;
    
    // Restore cookies
    if (obj.cookies) {
      // Handle tough-cookie format (full serialized jar)
      if (obj.cookies.cookies && obj.cookies.version) {
        // Proper tough-cookie serialized format
        const deserializeJar = promisify(tough.CookieJar.deserialize.bind(tough.CookieJar));
        this.cookieJar = await deserializeJar(obj.cookies, this.cookieStore);
      } else {
        // Handle array of cookie objects - use simple cookie string approach
        const cookieArray = Array.isArray(obj.cookies) ? obj.cookies : [];
        
        // Create new jar with our store
        this.cookieJar = new tough.CookieJar(this.cookieStore);
        
        for (const cookieData of cookieArray) {
          try {
            // Build cookie string (Set-Cookie format)
            const name = cookieData.key || cookieData.name;
            const value = cookieData.value;
            if (!name || value === undefined || value === null) continue;
            
            let domain = cookieData.domain || '.instagram.com';
            if (domain === 'www.instagram.com' || domain === 'i.instagram.com' || domain === 'instagram.com') {
              domain = '.instagram.com';
            }
            const path = cookieData.path || '/';
            
            // Build Set-Cookie string
            let cookieStr = `${name}=${value}`;
            cookieStr += `; Domain=${domain}`;
            cookieStr += `; Path=${path}`;
            
            // Add expiration if present
            if (cookieData.expires && cookieData.expires !== 'Infinity') {
              cookieStr += `; Expires=${cookieData.expires}`;
            } else if (cookieData.expirationDate) {
              const expireDate = new Date(cookieData.expirationDate * 1000);
              cookieStr += `; Expires=${expireDate.toUTCString()}`;
            }
            
            // Add flags
            if (cookieData.httpOnly !== false) {
              cookieStr += `; HttpOnly`;
            }
            if (cookieData.secure !== false) {
              cookieStr += `; Secure`;
            }
            
            this.cookieJar.setCookieSync(cookieStr, 'https://www.instagram.com/', {
              ignoreError: true
            });
          } catch (e) {
            // Ignore cookie errors
          }
        }
      }
      
      if (!this.cookieJar.store) {
        this.cookieJar.store = this.cookieStore;
      }
      
      // Mark as web session when restored from browser cookies without mobile Bearer token
      this.isWebSession = !this.authorization && Boolean(this.extractCookie('sessionid'));
      
      // Extract important cookies
      this.extractCookies();
    }
    
    return this;
  }
}

module.exports = State;
