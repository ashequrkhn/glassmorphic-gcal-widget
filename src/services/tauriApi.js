import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import {
  isPermissionGranted,
  requestPermission,
  sendNotification as sendTauriNotification,
} from '@tauri-apps/plugin-notification';

const isTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export const tauriApi = {
  isTauri,

  async getAuthStatus() {
    if (!isTauri()) {
      return {
        signedIn: false,
        hasClientId: false,
        clientId: '',
        hasClientSecret: false,
      };
    }
    return invoke('get_auth_status');
  },

  async saveOAuthConfig(clientId, clientSecret) {
    if (!isTauri()) return null;
    return invoke('save_oauth_config', { clientId, clientSecret });
  },

  async startGoogleSignIn() {
    if (!isTauri()) throw new Error('Google Sign-In requires the Tauri desktop runtime.');
    return invoke('start_google_sign_in');
  },

  async signOut() {
    if (!isTauri()) return { signedIn: false, hasClientId: false, clientId: '', hasClientSecret: false };
    return invoke('sign_out');
  },

  async openExternalUrl(url) {
    if (!isTauri()) {
      window.open(url, '_blank');
      return;
    }
    return invoke('open_external_url', { url });
  },

  async fetchCalendars() {
    return invoke('fetch_calendars');
  },

  async fetchEvents(calendarId, timeMin, timeMax) {
    return invoke('fetch_events', { calendarId, timeMin, timeMax });
  },

  async createEvent(calendarId, payload, addConference = false) {
    return invoke('create_event', { calendarId, payload, addConference });
  },

  async updateEvent(calendarId, eventId, payload) {
    return invoke('update_event', { calendarId, eventId, payload });
  },

  async deleteEvent(calendarId, eventId) {
    return invoke('delete_event', { calendarId, eventId });
  },

  async loadSettings() {
    if (!isTauri()) return null;
    return invoke('load_settings');
  },

  async saveSettings(settings) {
    if (!isTauri()) return;
    return invoke('save_settings', { settings });
  },

  async setAlwaysOnTop(alwaysOnTop) {
    if (!isTauri()) return;
    await getCurrentWindow().setAlwaysOnTop(alwaysOnTop);
  },

  async minimizeWindow() {
    if (!isTauri()) return;
    await getCurrentWindow().minimize();
  },

  async closeWindow() {
    if (!isTauri()) return;
    await getCurrentWindow().close();
  },

  async getAutoStart() {
    if (!isTauri()) return false;
    return invoke('get_auto_start');
  },

  async setAutoStart(enabled) {
    if (!isTauri()) return false;
    return invoke('set_auto_start', { enabled });
  },

  async sendNotification(title, body) {
    if (!isTauri()) return;
    try {
      let granted = await isPermissionGranted();
      if (!granted) {
        const perm = await requestPermission();
        granted = perm === 'granted';
      }
      if (granted) {
        sendTauriNotification({ title, body });
      }
    } catch {
      // Ignore notification errors on unsupported hosts
    }
  },
};
