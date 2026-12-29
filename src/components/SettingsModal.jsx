import React, { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  ExternalLink,
  Filter,
  LogIn,
  LogOut,
  Monitor,
  RefreshCw,
  Search,
  Sliders,
  User,
  X,
} from 'lucide-react';
import { tauriApi } from '../services/tauriApi';
import { THEMES } from '../utils/calendarUtils';

export default function SettingsModal({
  initialTab = 'filters',
  settings,
  onUpdateSettings,
  calendars,
  authStatus,
  onSaveOAuth,
  onSignIn,
  onSignOut,
  onSync,
  syncing,
  onTestNotification,
  onClose,
}) {
  const [tab, setTab] = useState(initialTab); // 'filters' | 'view' | 'account'
  const [clientId, setClientId] = useState(authStatus?.clientId || '');
  const [clientSecret, setClientSecret] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [showOAuthSetup, setShowOAuthSetup] = useState(!authStatus?.hasClientId);
  const [autoStart, setAutoStart] = useState(false);

  useEffect(() => {
    tauriApi.getAutoStart().then(setAutoStart).catch(() => {});
  }, []);

  const handleToggleAutoStart = async () => {
    try {
      const next = await tauriApi.setAutoStart(!autoStart);
      setAutoStart(next);
    } catch {
      // Ignore outside Tauri
    }
  };

  const toggleCalendar = (calId) => {
    const current = settings.enabledCalendarIds || [];
    const next = current.includes(calId)
      ? current.filter((id) => id !== calId)
      : [...current, calId];
    onUpdateSettings({ enabledCalendarIds: next });
  };

  const handleSaveCreds = async () => {
    setAuthError('');
    try {
      await onSaveOAuth(clientId, clientSecret);
      setClientSecret('');
      setShowOAuthSetup(false);
    } catch (err) {
      setAuthError(err?.message || String(err));
    }
  };

  const handleSignInClick = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      if (clientId.trim() && clientId.trim() !== authStatus?.clientId) {
        await onSaveOAuth(clientId, clientSecret);
      }
      await onSignIn();
    } catch (err) {
      setAuthError(err?.message || String(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOutClick = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      await onSignOut();
    } catch (err) {
      setAuthError(err?.message || String(err));
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card neu-extruded" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">Settings & Filters</span>
          <button type="button" className="neu-icon-btn" onClick={onClose} title="Close">
            <X size={16} />
          </button>
        </div>

        {/* Settings Tabs */}
        <div className="view-tabs neu-inset" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <button
            type="button"
            className={`view-tab ${tab === 'filters' ? 'active' : ''}`}
            onClick={() => setTab('filters')}
          >
            <Filter size={12} style={{ marginRight: 4, verticalAlign: '-1px' }} />
            Filters
          </button>
          <button
            type="button"
            className={`view-tab ${tab === 'view' ? 'active' : ''}`}
            onClick={() => setTab('view')}
          >
            <Sliders size={12} style={{ marginRight: 4, verticalAlign: '-1px' }} />
            View
          </button>
          <button
            type="button"
            className={`view-tab ${tab === 'account' ? 'active' : ''}`}
            onClick={() => setTab('account')}
          >
            <User size={12} style={{ marginRight: 4, verticalAlign: '-1px' }} />
            Account
          </button>
        </div>

        {/* FILTERS TAB */}
        {tab === 'filters' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Search Events</label>
              <div style={{ position: 'relative' }}>
                <Search
                  size={14}
                  style={{
                    position: 'absolute',
                    left: 11,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  className="neu-input"
                  style={{ paddingLeft: 32 }}
                  type="text"
                  placeholder="Filter by title, location, description..."
                  value={settings.searchQuery}
                  onChange={(e) => onUpdateSettings({ searchQuery: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">My Calendars</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {calendars.map((cal) => {
                  const enabled = (settings.enabledCalendarIds || []).includes(cal.id);
                  return (
                    <div
                      key={cal.id}
                      className="setting-item neu-extruded-sm"
                      style={{ cursor: 'pointer' }}
                      onClick={() => toggleCalendar(cal.id)}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span
                          style={{
                            width: 16,
                            height: 16,
                            borderRadius: 5,
                            backgroundColor: enabled ? cal.backgroundColor || '#4f6ef7' : 'transparent',
                            border: `2px solid ${cal.backgroundColor || '#4f6ef7'}`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#fff',
                          }}
                        >
                          {enabled && <Check size={11} strokeWidth={3} />}
                        </span>
                        <span className="setting-label">{cal.summary}</span>
                      </div>
                      {cal.primary && (
                        <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>Primary</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="setting-item neu-extruded-sm">
              <div>
                <div className="setting-label">Show declined events</div>
                <div className="setting-sub">Include events you declined</div>
              </div>
              <button
                type="button"
                className={`neu-switch ${settings.showDeclinedEvents ? 'on' : ''}`}
                onClick={() =>
                  onUpdateSettings({ showDeclinedEvents: !settings.showDeclinedEvents })
                }
              />
            </div>

            <div className="setting-item neu-extruded-sm">
              <div>
                <div className="setting-label">Dim past events</div>
                <div className="setting-sub">Reduce contrast of finished events</div>
              </div>
              <button
                type="button"
                className={`neu-switch ${settings.dimPastEvents ? 'on' : ''}`}
                onClick={() => onUpdateSettings({ dimPastEvents: !settings.dimPastEvents })}
              />
            </div>
          </div>
        )}

        {/* VIEW & WIDGET TAB */}
        {tab === 'view' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Default View</label>
                <select
                  className="neu-select"
                  value={settings.defaultView}
                  onChange={(e) => onUpdateSettings({ defaultView: e.target.value })}
                >
                  <option value="agenda">Agenda</option>
                  <option value="week">Week</option>
                  <option value="day">Day</option>
                  <option value="month">Month</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Start Week On</label>
                <select
                  className="neu-select"
                  value={settings.weekStartsOn}
                  onChange={(e) => onUpdateSettings({ weekStartsOn: Number(e.target.value) })}
                >
                  <option value={0}>Sunday</option>
                  <option value={1}>Monday</option>
                  <option value={6}>Saturday</option>
                </select>
              </div>
            </div>

            <div className="setting-item neu-extruded-sm">
              <span className="setting-label">Show weekends</span>
              <button
                type="button"
                className={`neu-switch ${settings.showWeekends ? 'on' : ''}`}
                onClick={() => onUpdateSettings({ showWeekends: !settings.showWeekends })}
              />
            </div>

            <div className="setting-item neu-extruded-sm">
              <span className="setting-label">Show week numbers</span>
              <button
                type="button"
                className={`neu-switch ${settings.showWeekNumbers ? 'on' : ''}`}
                onClick={() => onUpdateSettings({ showWeekNumbers: !settings.showWeekNumbers })}
              />
            </div>

            <div className="setting-item neu-extruded-sm">
              <span className="setting-label">24-hour time format</span>
              <button
                type="button"
                className={`neu-switch ${settings.use24Hour ? 'on' : ''}`}
                onClick={() => onUpdateSettings({ use24Hour: !settings.use24Hour })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Theme</label>
              <div className="theme-grid">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`theme-card ${settings.theme === t.id ? 'active' : ''}`}
                    onClick={() => onUpdateSettings({ theme: t.id })}
                  >
                    <span className="theme-preview" style={{ background: t.preview }} />
                    <span>{t.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="setting-item neu-extruded-sm">
              <div>
                <div className="setting-label">Upcoming Event Alerts</div>
                <div className="setting-sub">Desktop + in-app reminder before meetings</div>
              </div>
              <button
                type="button"
                className={`neu-switch ${settings.notificationsEnabled ? 'on' : ''}`}
                onClick={() =>
                  onUpdateSettings({ notificationsEnabled: !settings.notificationsEnabled })
                }
              />
            </div>

            {settings.notificationsEnabled && (
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Remind Me Before</label>
                  <select
                    className="neu-select"
                    value={settings.reminderMinutes}
                    onChange={(e) =>
                      onUpdateSettings({ reminderMinutes: Number(e.target.value) })
                    }
                  >
                    <option value={5}>5 minutes</option>
                    <option value={10}>10 minutes</option>
                    <option value={15}>15 minutes</option>
                    <option value={30}>30 minutes</option>
                  </select>
                </div>
                <div className="form-group" style={{ justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="neu-btn"
                    style={{ padding: '9px 12px', fontSize: 12 }}
                    onClick={onTestNotification}
                  >
                    <Bell size={13} /> Test Alert
                  </button>
                </div>
              </div>
            )}

            <div className="setting-item neu-extruded-sm">
              <div>
                <div className="setting-label">Alert Sound</div>
                <div className="setting-sub">Play subtle chime on reminder</div>
              </div>
              <button
                type="button"
                className={`neu-switch ${settings.notificationSound ? 'on' : ''}`}
                onClick={() =>
                  onUpdateSettings({ notificationSound: !settings.notificationSound })
                }
              />
            </div>

            <div className="setting-item neu-extruded-sm">
              <div>
                <div className="setting-label">Start with Windows</div>
                <div className="setting-sub">Launch widget automatically on sign-in</div>
              </div>
              <button
                type="button"
                className={`neu-switch ${autoStart ? 'on' : ''}`}
                onClick={handleToggleAutoStart}
              />
            </div>

            <div className="setting-item neu-extruded-sm">
              <div>
                <div className="setting-label">Always on top</div>
                <div className="setting-sub">Pin desktop widget above other windows</div>
              </div>
              <button
                type="button"
                className={`neu-switch ${settings.alwaysOnTop ? 'on' : ''}`}
                onClick={() => onUpdateSettings({ alwaysOnTop: !settings.alwaysOnTop })}
              />
            </div>

            <div className="setting-item neu-extruded-sm">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Monitor size={14} color="var(--text-secondary)" />
                <span className="setting-label">Widget Opacity</span>
              </div>
              <input
                type="range"
                min="0.72"
                max="1"
                step="0.02"
                value={settings.opacity}
                onChange={(e) => onUpdateSettings({ opacity: Number(e.target.value) })}
                style={{ width: 110, accentColor: 'var(--accent)' }}
              />
            </div>
          </div>
        )}

        {/* ACCOUNT TAB */}
        {tab === 'account' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {authStatus?.signedIn ? (
              <div className="neu-extruded-sm" style={{ padding: 12, borderRadius: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    {authStatus.userPicture ? (
                      <img
                        src={authStatus.userPicture}
                        alt=""
                        style={{ width: 36, height: 36, borderRadius: '50%' }}
                      />
                    ) : (
                      <div className="neu-icon-btn">
                        <User size={16} />
                      </div>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>
                        {authStatus.userName || 'Google Account'}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: 'var(--text-muted)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {authStatus.userEmail}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="neu-btn"
                    style={{ padding: '7px 12px', color: 'var(--danger)' }}
                    onClick={handleSignOutClick}
                    disabled={authBusy}
                  >
                    <LogOut size={14} /> Sign out
                  </button>
                </div>

                <button
                  type="button"
                  className="neu-btn"
                  style={{ width: '100%', padding: '8px', marginTop: 10 }}
                  onClick={onSync}
                  disabled={syncing}
                >
                  <RefreshCw size={14} className={syncing ? 'spin' : ''} />
                  {syncing ? 'Syncing Google Calendar...' : 'Sync Now'}
                </button>
              </div>
            ) : (
              <div className="neu-extruded-sm" style={{ padding: 14, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>Connect Google Calendar</div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  Sign in with OAuth 2.0 (PKCE) via your browser to sync your Google Calendars, create events, and manage schedules.
                </div>
                <button
                  type="button"
                  className="neu-btn-primary"
                  style={{ padding: '10px 14px', width: '100%' }}
                  onClick={handleSignInClick}
                  disabled={authBusy}
                >
                  <LogIn size={15} />
                  {authBusy ? 'Waiting for browser sign-in...' : 'Sign in with Google'}
                </button>
              </div>
            )}

            <div className="setting-item neu-extruded-sm">
              <div>
                <div className="setting-label">Demo Mode (Offline Preview)</div>
                <div className="setting-sub">Use sample events when not signed in</div>
              </div>
              <button
                type="button"
                className={`neu-switch ${settings.demoMode ? 'on' : ''}`}
                onClick={() => onUpdateSettings({ demoMode: !settings.demoMode })}
              />
            </div>

            <button
              type="button"
              className="neu-btn"
              style={{ padding: '8px 12px', fontSize: 12 }}
              onClick={() => setShowOAuthSetup(!showOAuthSetup)}
            >
              {showOAuthSetup ? 'Hide' : 'Configure'} Google OAuth Client ID
            </button>

            {showOAuthSetup && (
              <div className="neu-inset" style={{ padding: 12, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  1. Enable the <strong>Google Calendar API</strong> in Google Cloud Console.<br />
                  2. Create an OAuth 2.0 Client ID with Application type <strong>Desktop app</strong>.<br />
                  3. Paste the Client ID below (and Client Secret if provided).
                </div>
                <button
                  type="button"
                  className="neu-btn"
                  style={{ padding: '7px 10px', fontSize: 11 }}
                  onClick={() =>
                    tauriApi.openExternalUrl('https://console.cloud.google.com/apis/credentials')
                  }
                >
                  <ExternalLink size={12} /> Open Google Cloud Console
                </button>
                <div className="form-group">
                  <label className="form-label">Client ID</label>
                  <input
                    className="neu-input"
                    type="text"
                    placeholder="xxxx.apps.googleusercontent.com"
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Client Secret (optional for Desktop)</label>
                  <input
                    className="neu-input"
                    type="password"
                    placeholder={authStatus?.hasClientSecret ? '•••••••• (saved)' : 'Optional'}
                    value={clientSecret}
                    onChange={(e) => setClientSecret(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="neu-btn"
                  style={{ padding: '8px 12px' }}
                  onClick={handleSaveCreds}
                >
                  Save OAuth Credentials
                </button>
              </div>
            )}

            {authError && (
              <div style={{ color: 'var(--danger)', fontSize: 12, fontWeight: 500 }}>
                {authError}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
