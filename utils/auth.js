const crypto = require('crypto');

/**
 * Sync encryption keys from Instagram (required before login)
 * Matches nodejs-insta-private-api syncLoginExperiments
 */
async function syncEncryptionKeys(state, request) {
  try {
    const response = await request.send({
      method: 'POST',
      url: '/api/v1/qe/sync/',
      form: request.sign({
        _csrftoken: state.cookieCsrfToken || 'missing',
        id: state.uuid,
        server_config_retrieval: '1',
        experiments: state.constants.LOGIN_EXPERIMENTS
      })
    });
    
    // Extract cookies after sync
    state.extractCookies();
    
    return response.body;
  } catch (error) {
    console.warn('[WARN] Failed to sync encryption keys, continuing with plaintext password');
    return {};
  }
}

/**
 * Create jazoest string from phone ID
 */
function createJazoest(input) {
  const buf = Buffer.from(input, 'ascii');
  let sum = 0;
  for (let i = 0; i < buf.byteLength; i++) {
    sum += buf.readUInt8(i);
  }
  return `2${sum}`;
}

/**
 * Encrypt password using Instagram's password encryption
 */
function encryptPassword(password, state) {
  if (!state.passwordEncryptionPubKey) {
    console.warn('[WARN] Password encryption key missing. Using plaintext password.');
    return { time: Math.floor(Date.now() / 1000).toString(), encrypted: password };
  }

  const randKey = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);

  const rsaEncrypted = crypto.publicEncrypt({
    key: Buffer.from(state.passwordEncryptionPubKey, 'base64').toString(),
    padding: crypto.constants.RSA_PKCS1_PADDING,
  }, randKey);

  const cipher = crypto.createCipheriv('aes-256-gcm', randKey, iv);
  const time = Math.floor(Date.now() / 1000).toString();
  cipher.setAAD(Buffer.from(time));

  const aesEncrypted = Buffer.concat([cipher.update(password, 'utf8'), cipher.final()]);
  const sizeBuffer = Buffer.alloc(2, 0);
  sizeBuffer.writeInt16LE(rsaEncrypted.byteLength, 0);
  const authTag = cipher.getAuthTag();

  return {
    time,
    encrypted: Buffer.concat([
      Buffer.from([1, state.passwordEncryptionKeyId || 0]),
      iv,
      sizeBuffer,
      rsaEncrypted,
      authTag,
      aesEncrypted
    ]).toString('base64')
  };
}

/**
 * Perform login with username and password
 * Matches nodejs-insta-private-api AccountRepository.login() implementation
 */
async function performLogin(username, password, state, request, twoFactorCode, retries = 0) {
  const maxRetries = 3;
  
  try {
    // Ensure encryption keys are ready
    if (!state.passwordEncryptionPubKey) {
      await syncEncryptionKeys(state, request);
    }
    
    // Encrypt password
    const { encrypted, time } = encryptPassword(password, state);
    
    // Prepare login form matching nodejs-insta-private-api format
    const form = request.sign({
      username: username,
      enc_password: `#PWD_INSTAGRAM:4:${time}:${encrypted}`,
      guid: state.uuid,
      phone_id: state.phoneId,
      _csrftoken: state.cookieCsrfToken || 'missing',
      device_id: state.deviceId,
      adid: state.adid,
      google_tokens: '[]',
      login_attempt_count: 0,
      country_codes: JSON.stringify([{country_code: '1', source: 'default'}]),
      jazoest: createJazoest(state.phoneId)
    });
    
    // Add two-factor if provided
    if (twoFactorCode) {
      form.verification_code = twoFactorCode;
      form.two_factor_identifier = state.twoFactorIdentifier;
    }
    
    // Send login request
    const response = await request.send({
      method: 'POST',
      url: '/api/v1/accounts/login/',
      form: form
    });
    
    const body = response.body;
    
    // Handle common login errors
    if (body.two_factor_required) {
      const err = new Error('Two factor authentication required');
      err.name = 'IgLoginTwoFactorRequiredError';
      err.response = response;
      err.two_factor_info = body.two_factor_info;
      throw err;
    }
    
    if (body.error_type === 'bad_password') {
      const err = new Error('Bad password');
      err.name = 'IgLoginBadPasswordError';
      err.response = response;
      throw err;
    }
    
    if (body.error_type === 'invalid_user') {
      const err = new Error('Invalid user');
      err.name = 'IgLoginInvalidUserError';
      err.response = response;
      throw err;
    }
    
    // Extract cookies - the getters will read userId from ds_user_id cookie
    state.extractCookies();
    
    return body.logged_in_user || body.user;
    
  } catch (error) {
    // Retry on server errors or rate limits
    const shouldRetry = 
      (error.data?.error_type === 'server_error' ||
       error.data?.error_type === 'rate_limited') &&
      retries < maxRetries;
    
    if (shouldRetry) {
      const delay = 1000 * (retries + 1);
      console.log(`[Auth] Retrying login after ${delay}ms due to ${error.data?.error_type}`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return performLogin(username, password, state, request, twoFactorCode, retries + 1);
    }
    
    throw error;
  }
}

/**
 * Web-based login (browser endpoint)
 * Fallback method using Instagram web interface
 */
async function webLogin(username, password, state, request, twoFactorCode) {
  try {
    const nonce = Math.floor(Date.now() / 1000).toString();
    
    // Prepare form data (web login format)
    const formData = {
      username: username,
      enc_password: `#PWD_INSTAGRAM_BROWSER:0:${nonce}:${password}`,
      queryParams: JSON.stringify({ source: 'auth_switcher' }),
      optIntoOneTap: 'false'
    };
    
    // Add two-factor if provided
    if (twoFactorCode) {
      formData.verificationCode = twoFactorCode;
    }
    
    // Send web login request
    const response = await request.send({
      method: 'POST',
      url: '/accounts/login/ajax/',
      baseURL: 'https://www.instagram.com',
      form: formData,
      headers: {
        'Referer': 'https://www.instagram.com/accounts/login/',
        'X-CSRFToken': state.cookieCsrfToken || '',
        'X-Requested-With': 'XMLHttpRequest',
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });
    
    const body = response.body;
    
    // Check response
    if (!body || !body.authenticated) {
      if (body.two_factor_required) {
        const err = new Error('Two factor authentication required');
        err.name = 'IgLoginTwoFactorRequiredError';
        err.response = response;
        throw err;
      }
      
      const errorMsg = body?.message || 'Web login failed';
      const err = new Error(errorMsg);
      err.name = 'IgWebLoginError';
      err.response = response;
      throw err;
    }
    
    // Extract cookies
    state.extractCookies();
    
    return {
      authenticated: true,
      userId: body.userId,
      username: username
    };
  } catch (error) {
    throw error;
  }
}

module.exports = {
  syncEncryptionKeys,
  performLogin,
  webLogin,
  createJazoest,
  encryptPassword
};
