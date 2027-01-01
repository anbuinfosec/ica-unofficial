const axios = require('axios');
const crypto = require('crypto');
const { DOC_IDS, ensureWebTokens, executeGraphql } = require('./web-graphql');

class Request {
  constructor(state) {
    this.state = state;
    
    // Create axios instance with default config
    this.httpClient = axios.create({
      baseURL: 'https://i.instagram.com/',
      timeout: 30000,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8'
      }
    });
  }

  signature(data) {
    return crypto.createHmac('sha256', this.state.signatureKey)
      .update(data)
      .digest('hex');
  }

  sign(payload) {
    const json = typeof payload === 'object' ? JSON.stringify(payload) : payload;
    const signature = this.signature(json);
    return {
      ig_sig_key_version: this.state.signatureVersion,
      signed_body: `${signature}.${json}`,
    };
  }

  async ensureWebTokens(force = false) {
    return ensureWebTokens(this.state, force);
  }

  async graphql(queryDef, variables = {}, opts = {}) {
    return executeGraphql(this.state, queryDef, variables, opts);
  }

  get docIds() {
    return DOC_IDS;
  }

  async sendWeb(options) {
    return this.send({ ...options, mode: 'web' });
  }

  async sendApp(options) {
    return this.send({ ...options, mode: 'app' });
  }

  async send(options) {
    const requestedMode = options.mode || this.state.mode || 'auto';
    const preferWeb =
      requestedMode === 'web' ||
      (requestedMode === 'auto' && Boolean(this.state.isWebSession && !this.state.authorization));

    try {
      return await this._dispatch(options, preferWeb);
    } catch (primaryErr) {
      // In auto mode, if the same session cookie fails with 404/400/403 on one host, try the other host
      const canFallback =
        requestedMode === 'auto' &&
        !options.baseURL &&
        !options._noFallback &&
        [400, 403, 404].includes(primaryErr.status);

      if (canFallback) {
        try {
          return await this._dispatch({ ...options, _noFallback: true }, !preferWeb);
        } catch {
          throw primaryErr;
        }
      }
      throw primaryErr;
    }
  }

  async _dispatch(options, useWeb) {
    const baseURL = options.baseURL || (useWeb ? 'https://www.instagram.com/' : 'https://i.instagram.com/');
    const targetUrl = baseURL.endsWith('/') ? baseURL : `${baseURL}/`;

    const defaultHeaders = useWeb
      ? this.getWebHeaders(targetUrl)
      : this.getDefaultHeaders(targetUrl);

    const config = {
      ...options,
      baseURL,
      headers: {
        ...defaultHeaders,
        ...(options.headers || {})
      }
    };
    delete config.mode;
    delete config._noFallback;

    // Support legacy `body` option (e.g. FormData uploads)
    if (options.body && !config.data) {
      config.data = options.body;
      delete config.body;
    }

    // Handle form data
    if (options.form) {
      if (options.method === 'POST' || options.method === 'PUT') {
        const formData = new URLSearchParams();
        Object.keys(options.form).forEach(key => {
          if (options.form[key] !== undefined && options.form[key] !== null) {
            formData.append(key, String(options.form[key]));
          }
        });
        config.data = formData.toString();
      }
      delete config.form;
    }

    // Handle query parameters
    if (options.qs) {
      config.params = options.qs;
      delete config.qs;
    }

    try {
      const response = await this.httpClient(config);
      this.updateState(response, targetUrl);
      
      if (response.status >= 200 && response.status < 300) {
        if (response.data && typeof response.data === 'object' && response.data.status === 'fail') {
          throw this.handleResponseError(response);
        }
        return { body: response.data, headers: response.headers };
      }
      
      throw this.handleResponseError(response);
    } catch (error) {
      if (error.response) {
        throw this.handleResponseError(error.response);
      }
      throw error;
    }
  }

  updateState(response, targetUrl = 'https://www.instagram.com/') {
    const headers = response.headers || {};
    
    // Update state from Instagram special headers (do NOT overwrite csrftoken with www-claim)
    if (headers['x-ig-set-www-claim']) {
      this.state.igWWWClaim = headers['x-ig-set-www-claim'];
    }
    
    if (headers['ig-set-authorization'] && !headers['ig-set-authorization'].endsWith(':')) {
      this.state.authorization = headers['ig-set-authorization'];
    }
    
    if (headers['ig-set-password-encryption-key-id']) {
      this.state.passwordEncryptionKeyId = headers['ig-set-password-encryption-key-id'];
    }
    
    if (headers['ig-set-password-encryption-pub-key']) {
      this.state.passwordEncryptionPubKey = headers['ig-set-password-encryption-pub-key'];
    }

    // Instagram mobile API sends cookies via special ig-set-* headers instead of Set-Cookie
    // We need to manually create cookies from these headers
    const tough = require('tough-cookie');
    const cookiesToSet = [];
    
    // User ID from ig-set-ig-u-ds-user-id header (if present)
    if (headers['ig-set-ig-u-ds-user-id']) {
      const cookieStr = `ds_user_id=${headers['ig-set-ig-u-ds-user-id']}; Domain=.instagram.com; Path=/; Secure`;
      cookiesToSet.push(cookieStr);
    }
    
    // Session ID from ig-set-ig-u-ig-direct-region-hint header
    if (headers['ig-set-ig-u-ig-direct-region-hint']) {
      const cookieStr = `ig_direct_region_hint=${headers['ig-set-ig-u-ig-direct-region-hint']}; Domain=.instagram.com; Path=/`;
      cookiesToSet.push(cookieStr);
    }
    
    // Session ID from ig-set-ig-u-shbid header
    if (headers['ig-set-ig-u-shbid']) {
      const cookieStr = `shbid=${headers['ig-set-ig-u-shbid']}; Domain=.instagram.com; Path=/`;
      cookiesToSet.push(cookieStr);
    }
    
    // Session ID from ig-set-ig-u-shbts header
    if (headers['ig-set-ig-u-shbts']) {
      const cookieStr = `shbts=${headers['ig-set-ig-u-shbts']}; Domain=.instagram.com; Path=/`;
      cookiesToSet.push(cookieStr);
    }
    
    // Session ID from ig-set-ig-u-rur header
    if (headers['ig-set-ig-u-rur']) {
      const cookieStr = `rur=${headers['ig-set-ig-u-rur']}; Domain=.instagram.com; Path=/`;
      cookiesToSet.push(cookieStr);
    }
    
    // Set cookies using cookie string format (like Set-Cookie header)
    if (cookiesToSet.length > 0) {
      cookiesToSet.forEach((cookieStr) => {
        try {
          this.state.cookieJar.setCookieSync(cookieStr, this.state.constants.HOST);
        } catch (e) {
          // Ignore cookie errors
        }
      });
    }

    // Also handle traditional Set-Cookie headers
    const setCookieHeaders = headers['set-cookie'];
    if (setCookieHeaders) {
      setCookieHeaders.forEach((cookieString) => {
        try {
          this.state.cookieJar.setCookieSync(cookieString, targetUrl, { ignoreError: true });
        } catch (e) {
          // Ignore cookie errors
        }
      });
    }
  }

  handleResponseError(response) {
    const data = response.data || {};
    
    // Build error message from various possible fields
    let message = data.message || data.error_message || data.error_title;
    
    if (!message && data.errors) {
      // Handle validation errors
      message = Object.values(data.errors).flat().join(', ');
    }
    
    if (!message && data.error_type) {
      message = data.error_type.replace(/_/g, ' ');
    }
    
    if (!message) {
      message = `Request failed with status ${response.status}`;
    }
    
    const error = new Error(message);
    error.name = 'IgResponseError';
    error.response = response;
    error.status = response.status;
    error.data = data;
    error.statusText = response.statusText;
    return error;
  }

  getWebHeaders(targetUrl = 'https://www.instagram.com/') {
    const cookieHeader = this.state.getCookieHeader(targetUrl);
    const csrfToken = this.state.cookieCsrfToken;

    const headers = {
      'User-Agent': this.state.webUserAgent || 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Accept': '*/*',
      'Accept-Language': (this.state.language || 'en_US').replace('_', '-') + ',en;q=0.9',
      'X-IG-App-ID': '936619743392459',
      'X-ASBD-ID': '129477',
      'X-IG-WWW-Claim': this.state.igWWWClaim || '0',
      'X-Requested-With': 'XMLHttpRequest',
      'Referer': 'https://www.instagram.com/direct/inbox/',
      'Origin': 'https://www.instagram.com',
      'Sec-Fetch-Dest': 'empty',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Site': 'same-origin',
    };

    if (csrfToken && csrfToken !== 'missing') {
      headers['X-CSRFToken'] = csrfToken;
    }

    if (cookieHeader) {
      headers['Cookie'] = cookieHeader;
    }

    return headers;
  }

  getDefaultHeaders(targetUrl = 'https://i.instagram.com/') {
    const random = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
    const cookieHeader = this.state.getCookieHeader(targetUrl);
    const csrfToken = this.state.cookieCsrfToken;
    
    const headers = {
      'User-Agent': this.state.appUserAgent || 'Instagram 219.0.0.12.117 Android',
      'X-IG-App-Locale': this.state.language || 'en_US',
      'X-IG-Device-Locale': this.state.language || 'en_US',
      'X-Pigeon-Session-Id': this.state.pigeonSessionId || this.state.uuid,
      'X-Pigeon-Rawclienttime': (Date.now() / 1000).toFixed(3),
      'X-IG-Connection-Speed': `${random(1000, 3700)}kbps`,
      'X-IG-Bandwidth-Speed-KBPS': '-1.000',
      'X-IG-Bandwidth-TotalBytes-B': '0',
      'X-IG-Bandwidth-TotalTime-MS': '0',
      'X-IG-WWW-Claim': this.state.igWWWClaim || '0',
      'X-IG-Connection-Type': 'WIFI',
      'X-IG-Capabilities': '3brTvx0=',
      'X-IG-App-ID': '567067343352427',
      'X-IG-Device-ID': this.state.uuid,
      'X-IG-Android-ID': this.state.deviceId,
      'Accept-Language': (this.state.language || 'en_US').replace('_', '-'),
      'X-FB-HTTP-Engine': 'Liger',
      'Accept-Encoding': 'gzip, deflate',
      'Connection': 'keep-alive',
    };

    if (csrfToken && csrfToken !== 'missing') {
      headers['X-CSRFToken'] = csrfToken;
    }

    if (cookieHeader) {
      headers['Cookie'] = cookieHeader;
    }
    
    // Add Authorization header if we have it
    if (this.state.authorization) {
      headers['Authorization'] = this.state.authorization;
    }
    
    return headers;
  }
}

module.exports = Request;
