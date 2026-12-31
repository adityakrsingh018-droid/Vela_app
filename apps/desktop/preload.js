'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const ALLOWED_EXTERNAL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

/**
 * @typedef {Object} VelaNotificationPayload
 * @property {string} title
 * @property {string} [body]
 * @property {boolean} [silent]
 */

/**
 * @typedef {Object} VelaNavigatePayload
 * @property {'new-message' | 'home'} view
 */

/**
 * Validates that a URL uses an allowed external protocol before crossing IPC.
 * @param {unknown} rawUrl
 * @returns {boolean}
 */
function isSafeExternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.length === 0 || rawUrl.length > 2048) {
    return false;
  }
  try {
    const parsed = new URL(rawUrl);
    return ALLOWED_EXTERNAL_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

/**
 * Minimal, sandbox-safe desktop bridge exposed at `window.velaDesktop`.
 */
const velaDesktop = {
  isDesktop: true,

  /**
   * Shows a native OS notification if supported.
   * @param {VelaNotificationPayload} payload
   * @returns {Promise<{ ok: boolean }>}
   */
  notify(payload) {
    if (!payload || typeof payload.title !== 'string' || !payload.title.trim()) {
      return Promise.resolve({ ok: false });
    }
    return ipcRenderer.invoke('vela:notify', {
      title: payload.title.slice(0, 120),
      body: typeof payload.body === 'string' ? payload.body.slice(0, 500) : '',
      silent: Boolean(payload.silent),
    });
  },

  /**
   * Returns the current OS platform string (e.g. 'win32', 'darwin', 'linux').
   * @returns {NodeJS.Platform}
   */
  getPlatform() {
    return process.platform;
  },

  /**
   * Updates the app icon badge count (no-op on platforms that do not support it).
   * @param {number} count
   * @returns {Promise<{ ok: boolean, count: number }>}
   */
  setBadgeCount(count) {
    const normalized =
      typeof count === 'number' && Number.isFinite(count) && count > 0
        ? Math.min(Math.floor(count), 9999)
        : 0;
    return ipcRenderer.invoke('vela:set-badge-count', normalized);
  },

  /**
   * Opens an http:, https:, or mailto: URL in the user's default system browser/client.
   * @param {string} url
   * @returns {Promise<{ ok: boolean }>}
   */
  openExternal(url) {
    if (!isSafeExternalUrl(url)) {
      return Promise.resolve({ ok: false });
    }
    return ipcRenderer.invoke('vela:open-external', url);
  },

  /**
   * Subscribes to navigation intents sent from the native tray/menu.
   * Returns an unsubscribe function.
   * @param {(payload: VelaNavigatePayload) => void} callback
   * @returns {() => void}
   */
  onNavigate(callback) {
    if (typeof callback !== 'function') {
      return () => {};
    }
    const listener = (_event, payload) => {
      if (payload && typeof payload.view === 'string') {
        callback(payload);
      }
    };
    ipcRenderer.on('vela:navigate', listener);
    return () => {
      ipcRenderer.removeListener('vela:navigate', listener);
    };
  },
};

contextBridge.exposeInMainWorld('velaDesktop', Object.freeze(velaDesktop));
