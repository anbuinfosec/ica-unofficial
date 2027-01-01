/**
 * Session Manager - Handle session saving and loading
 */

const fs = require('fs');
const path = require('path');

class SessionManager {
  constructor(sessionPath) {
    this.sessionPath = sessionPath || path.join(process.cwd(), 'session.json');
  }

  /**
   * Check if session file exists
   */
  hasSession() {
    return fs.existsSync(this.sessionPath);
  }

  /**
   * Save session to file
   */
  saveSession(appState, prettify = true) {
    try {
      const data = prettify 
        ? JSON.stringify(appState, null, 2)
        : JSON.stringify(appState);
      
      fs.writeFileSync(this.sessionPath, data, 'utf8');
      return true;
    } catch (error) {
      console.error('Failed to save session:', error.message);
      return false;
    }
  }

  /**
   * Load session from file
   */
  loadSession() {
    try {
      if (!this.hasSession()) {
        return null;
      }
      
      const data = fs.readFileSync(this.sessionPath, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      console.error('Failed to load session:', error.message);
      return null;
    }
  }

  /**
   * Delete session file
   */
  clearSession() {
    try {
      if (this.hasSession()) {
        fs.unlinkSync(this.sessionPath);
      }
      return true;
    } catch (error) {
      console.error('Failed to clear session:', error.message);
      return false;
    }
  }

  /**
   * Get session info without loading
   */
  getSessionInfo() {
    try {
      if (!this.hasSession()) {
        return null;
      }
      
      const stats = fs.statSync(this.sessionPath);
      const data = this.loadSession();
      
      if (!data) return null;
      
      return {
        path: this.sessionPath,
        size: stats.size,
        created: stats.birthtime,
        modified: stats.mtime,
        hasCookies: !!(data.cookies && data.cookies.length > 0),
        hasDevice: !!(data.device_id || data.phone_id),
        cookieCount: data.cookies ? data.cookies.length : 0
      };
    } catch (error) {
      return null;
    }
  }

  /**
   * Export session in different formats
   */
  exportSession(appState, format = 'json') {
    switch (format.toLowerCase()) {
      case 'json':
        return JSON.stringify(appState, null, 2);
      
      case 'compact':
        return JSON.stringify(appState);
      
      case 'cookies-only':
        return JSON.stringify(appState.cookies || [], null, 2);
      
      case 'browser-cookies':
        // Convert to browser-compatible format
        const browserCookies = (appState.cookies || []).map(cookie => ({
          name: cookie.key || cookie.name,
          value: cookie.value,
          domain: cookie.domain,
          path: cookie.path,
          expirationDate: cookie.expires 
            ? new Date(cookie.expires).getTime() / 1000 
            : undefined,
          httpOnly: cookie.httpOnly,
          secure: cookie.secure
        }));
        return JSON.stringify(browserCookies, null, 2);
      
      default:
        throw new Error(`Unknown export format: ${format}`);
    }
  }

  /**
   * Import session from different formats
   */
  importSession(data, format = 'json') {
    switch (format.toLowerCase()) {
      case 'json':
      case 'compact':
        return typeof data === 'string' ? JSON.parse(data) : data;
      
      case 'browser-cookies':
        // Convert browser cookies to appState format
        const cookies = typeof data === 'string' ? JSON.parse(data) : data;
        return {
          cookies: cookies.map(cookie => ({
            key: cookie.name,
            value: cookie.value,
            domain: cookie.domain,
            path: cookie.path,
            expires: cookie.expirationDate 
              ? new Date(cookie.expirationDate * 1000).toISOString()
              : undefined,
            httpOnly: cookie.httpOnly,
            secure: cookie.secure
          }))
        };
      
      default:
        throw new Error(`Unknown import format: ${format}`);
    }
  }
}

module.exports = SessionManager;
