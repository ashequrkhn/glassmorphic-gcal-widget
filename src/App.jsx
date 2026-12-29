import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  LogIn,
  Minus,
  Pin,
  Plus,
  RefreshCw,
  Settings,
  Video,
  X,
} from 'lucide-react';
import MonthView from './components/MonthView';
import TimeGridView from './components/TimeGridView';
import AgendaView from './components/AgendaView';
import EventModal from './components/EventModal';
import SettingsModal from './components/SettingsModal';
import { tauriApi } from './services/tauriApi';
import {
  addDays,
  createDemoEvents,
  DEFAULT_SETTINGS,
  DEMO_CALENDARS,
  formatTime,
  isDeclinedByUser,
  parseEventDates,
} from './utils/calendarUtils';

const VIEWS = [
  { id: 'agenda', label: 'Agenda' },
  { id: 'week', label: 'Week' },
  { id: 'day', label: 'Day' },
  { id: 'month', label: 'Month' },
];

export default function App() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [activeView, setActiveView] = useState(DEFAULT_SETTINGS.defaultView);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [authStatus, setAuthStatus] = useState({
    signedIn: false,
    hasClientId: false,
    clientId: '',
    hasClientSecret: false,
  });

  const [calendars, setCalendars] = useState([]);
  const [events, setEvents] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [initialized, setInitialized] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const [eventModalState, setEventModalState] = useState(null);
  const [settingsTab, setSettingsTab] = useState(null); // null | 'filters' | 'view' | 'account'
  const [signingIn, setSigningIn] = useState(false);
  const [toasts, setToasts] = useState([]);
  const notifiedKeysRef = useRef(new Set());

  // Apply theme to root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
  }, [settings.theme]);

  // Load persisted settings & auth status on startup
  useEffect(() => {
    (async () => {
      try {
        const saved = await tauriApi.loadSettings();
        if (saved) {
          const merged = { ...DEFAULT_SETTINGS, ...saved };
          setSettings(merged);
          setActiveView(merged.defaultView || 'month');
          await tauriApi.setAlwaysOnTop(Boolean(merged.alwaysOnTop));
        }
      } catch {
        // Ignore if running outside Tauri
      }
      try {
        const status = await tauriApi.getAuthStatus();
        setAuthStatus(status);
      } catch {
        // Ignore
      } finally {
        setInitialized(true);
      }
    })();
  }, []);

  const syncGoogleCalendar = useCallback(async () => {
    if (!authStatus.signedIn) return;
    setSyncing(true);
    try {
      const calList = await tauriApi.fetchCalendars();
      const items = calList?.items || [];
      setCalendars(items);

      // Ensure newly discovered calendars are enabled by default if none match
      setSettings((prev) => {
        const known = new Set(prev.enabledCalendarIds || []);
        const hasAny = items.some((c) => known.has(c.id));
        if (!hasAny && items.length > 0) {
          const next = { ...prev, enabledCalendarIds: items.map((c) => c.id) };
          tauriApi.saveSettings(next).catch(() => {});
          return next;
        }
        return prev;
      });

      const rangeStart = addDays(currentDate, -45);
      const rangeEnd = addDays(currentDate, 60);
      const timeMin = rangeStart.toISOString();
      const timeMax = rangeEnd.toISOString();

      const nowDate = new Date();
      const upStart = new Date(nowDate.getTime() - 60 * 60 * 1000);
      const upEnd = new Date(nowDate.getTime() + 24 * 60 * 60 * 1000);
      const coversToday = rangeStart <= upStart && rangeEnd >= upEnd;

      const allEvents = [];
      const reminderEvents = [];
      for (const cal of items) {
        try {
          const res = await tauriApi.fetchEvents(cal.id, timeMin, timeMax);
          const evs = (res?.items || []).map((e) => ({
            ...e,
            calendarId: cal.id,
          }));
          allEvents.push(...evs);

          if (!coversToday) {
            const upRes = await tauriApi.fetchEvents(
              cal.id,
              upStart.toISOString(),
              upEnd.toISOString()
            );
            const upEvs = (upRes?.items || []).map((e) => ({
              ...e,
              calendarId: cal.id,
            }));
            reminderEvents.push(...upEvs);
          }
        } catch {
          // Skip individual calendar errors
        }
      }
      setEvents(allEvents);
      setUpcomingEvents(coversToday ? allEvents : reminderEvents);
    } finally {
      setSyncing(false);
    }
  }, [authStatus.signedIn, currentDate]);

  useEffect(() => {
    if (!initialized) return;
    if (authStatus.signedIn) {
      syncGoogleCalendar();
    } else if (settings.demoMode) {
      const demo = createDemoEvents();
      setCalendars(DEMO_CALENDARS);
      setEvents(demo);
      setUpcomingEvents(demo);
    } else {
      setCalendars([]);
      setEvents([]);
      setUpcomingEvents([]);
    }
  }, [initialized, authStatus.signedIn, settings.demoMode, syncGoogleCalendar]);

  const updateSettings = async (patch) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    if ('alwaysOnTop' in patch) {
      tauriApi.setAlwaysOnTop(Boolean(patch.alwaysOnTop)).catch(() => {});
    }
    tauriApi.saveSettings(next).catch(() => {});
  };

  // Navigation
  const navigate = (dir) => {
    const d = new Date(currentDate);
    if (activeView === 'day') d.setDate(d.getDate() + dir);
    else if (activeView === 'week') d.setDate(d.getDate() + dir * 7);
    else if (activeView === 'month') d.setMonth(d.getMonth() + dir);
    else d.setDate(d.getDate() + dir * 14);
    setCurrentDate(d);
  };

  const headingLabel = useMemo(() => {
    if (activeView === 'day') {
      return currentDate.toLocaleDateString([], {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
    if (activeView === 'agenda') {
      return `Schedule · ${currentDate.toLocaleDateString([], { month: 'short', year: 'numeric' })}`;
    }
    return currentDate.toLocaleDateString([], { month: 'long', year: 'numeric' });
  }, [currentDate, activeView]);

  // Apply calendar, declined, and keyword filters
  const filteredEvents = useMemo(() => {
    const enabled = new Set(settings.enabledCalendarIds || []);
    const q = (settings.searchQuery || '').trim().toLowerCase();

    return events.filter((ev) => {
      if (enabled.size > 0 && !enabled.has(ev.calendarId)) return false;
      if (!settings.showDeclinedEvents && isDeclinedByUser(ev)) return false;
      if (q) {
        const hay = `${ev.summary || ''} ${ev.location || ''} ${ev.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, settings.enabledCalendarIds, settings.showDeclinedEvents, settings.searchQuery]);

  // Save (Create or Update) Event
  const handleSaveEvent = async ({ id, calendarId, payload, addConference }) => {
    if (authStatus.signedIn) {
      if (id) {
        await tauriApi.updateEvent(calendarId, id, payload);
      } else {
        await tauriApi.createEvent(calendarId, payload, addConference);
      }
      await syncGoogleCalendar();
    } else {
      // Demo / local mode
      if (id) {
        setEvents((prev) =>
          prev.map((ev) => (ev.id === id ? { ...ev, ...payload, calendarId } : ev))
        );
      } else {
        const newEvent = {
          ...payload,
          id: `local-${Date.now()}`,
          calendarId,
          hangoutLink: addConference ? 'https://meet.google.com/new-demo-link' : undefined,
        };
        setEvents((prev) => [...prev, newEvent]);
      }
    }
  };

  const handleDeleteEvent = async (ev) => {
    if (authStatus.signedIn) {
      await tauriApi.deleteEvent(ev.calendarId, ev.id);
      await syncGoogleCalendar();
    } else {
      setEvents((prev) => prev.filter((item) => item.id !== ev.id));
    }
  };

  const playReminderChime = useCallback(() => {
    if (!settings.notificationSound) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    } catch {
      // Ignore audio errors
    }
  }, [settings.notificationSound]);

  const triggerAlert = useCallback(
    (title, body, hangoutLink = null) => {
      playReminderChime();
      tauriApi.sendNotification(title, body);
      const id = `${Date.now()}-${Math.random()}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, body, hangoutLink }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 12000);
    },
    [playReminderChime]
  );

  // Check for upcoming meetings every 30s (independent of displayed date range)
  useEffect(() => {
    if (!initialized || !settings.notificationsEnabled) return;
    if (!authStatus.signedIn && !settings.demoMode) return;

    const enabled = new Set(settings.enabledCalendarIds || []);
    const checkUpcoming = () => {
      const nowMs = Date.now();
      const leadMs = (settings.reminderMinutes || 10) * 60 * 1000;
      for (const ev of upcomingEvents) {
        if (enabled.size > 0 && !enabled.has(ev.calendarId)) continue;
        if (!settings.showDeclinedEvents && isDeclinedByUser(ev)) continue;

        const { start, isAllDay } = parseEventDates(ev);
        if (isAllDay) continue;
        const diff = start.getTime() - nowMs;
        if (diff > 0 && diff <= leadMs) {
          const key = `${ev.id}-${start.toISOString()}`;
          if (!notifiedKeysRef.current.has(key)) {
            notifiedKeysRef.current.add(key);
            const mins = Math.max(1, Math.round(diff / 60000));
            const title = ev.summary || 'Upcoming Event';
            const body = `Starts in ${mins} min (${formatTime(start, settings.use24Hour)})`;
            triggerAlert(title, body, ev.hangoutLink || null);
          }
        }
      }
    };
    checkUpcoming();
    const timer = setInterval(checkUpcoming, 30000);
    return () => clearInterval(timer);
  }, [
    initialized,
    authStatus.signedIn,
    settings.demoMode,
    upcomingEvents,
    settings.enabledCalendarIds,
    settings.showDeclinedEvents,
    settings.notificationsEnabled,
    settings.reminderMinutes,
    settings.use24Hour,
    triggerAlert,
  ]);

  const handleQuickSignIn = async () => {
    if (!authStatus.hasClientId) {
      setSettingsTab('account');
      return;
    }
    setSigningIn(true);
    try {
      const st = await tauriApi.startGoogleSignIn();
      if (st) setAuthStatus(st);
    } catch {
      setSettingsTab('account');
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="widget-shell" style={{ opacity: settings.opacity }}>
      {/* Top Drag Bar */}
      <div className="widget-topbar" data-tauri-drag-region>
        <div className="brand-cluster" data-tauri-drag-region>
          <div className="brand-badge neu-extruded-sm" data-tauri-drag-region>
            <CalendarIcon size={17} />
          </div>
          <div style={{ minWidth: 0, flex: 1 }} data-tauri-drag-region>
            <div className="brand-title" data-tauri-drag-region>
              Google Calendar
              <span
                className={`status-dot ${authStatus.signedIn ? '' : 'demo'}`}
                title={
                  authStatus.signedIn
                    ? `Signed in as ${authStatus.userEmail}`
                    : settings.demoMode
                    ? 'Demo Mode'
                    : 'Not signed in'
                }
              />
            </div>
            <div
              style={{
                fontSize: 10,
                color: 'var(--text-muted)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
              data-tauri-drag-region
            >
              {authStatus.signedIn
                ? authStatus.userEmail || 'Synced'
                : settings.demoMode
                ? 'Demo Mode'
                : 'Not signed in'}
            </div>
          </div>
        </div>

        <div className="topbar-actions">
          {authStatus.signedIn ? (
            <button
              type="button"
              className="neu-icon-btn"
              title="Sync Google Calendar"
              onClick={syncGoogleCalendar}
              disabled={syncing}
            >
              <RefreshCw size={14} className={syncing ? 'spin' : ''} />
            </button>
          ) : (
            <button
              type="button"
              className="neu-btn"
              style={{ padding: '6px 10px', fontSize: 11, color: 'var(--accent)' }}
              onClick={handleQuickSignIn}
              disabled={signingIn}
            >
              <LogIn size={13} />
              {signingIn ? 'Signing in...' : 'Sign in'}
            </button>
          )}
          <button
            type="button"
            className={`neu-icon-btn ${settings.alwaysOnTop ? 'active' : ''}`}
            title="Pin Always on Top"
            onClick={() => updateSettings({ alwaysOnTop: !settings.alwaysOnTop })}
          >
            <Pin size={14} />
          </button>
          <button
            type="button"
            className={`neu-icon-btn ${settingsTab ? 'active' : ''}`}
            title="Settings & Filters"
            onClick={() => setSettingsTab('filters')}
          >
            <Settings size={15} />
          </button>
          <button
            type="button"
            className="neu-icon-btn"
            title="Minimize"
            onClick={() => tauriApi.minimizeWindow()}
          >
            <Minus size={14} />
          </button>
          <button
            type="button"
            className="neu-icon-btn"
            title="Close"
            onClick={() => tauriApi.closeWindow()}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Date Navigation & View Switcher */}
      <div className="widget-controls">
        <div className="nav-row">
          <div className="date-heading">{headingLabel}</div>
          <div className="nav-arrows">
            <button
              type="button"
              className="neu-btn today-btn"
              onClick={() => setCurrentDate(new Date())}
            >
              Today
            </button>
            <button type="button" className="neu-icon-btn" onClick={() => navigate(-1)}>
              <ChevronLeft size={16} />
            </button>
            <button type="button" className="neu-icon-btn" onClick={() => navigate(1)}>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="view-tabs neu-inset">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              className={`view-tab ${activeView === v.id ? 'active' : ''}`}
              onClick={() => setActiveView(v.id)}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {/* Active Calendar View */}
      <div className="widget-body">
        {!authStatus.signedIn && !settings.demoMode ? (
          <div className="view-container neu-inset empty-state" style={{ gap: 14 }}>
            <div className="neu-extruded" style={{ width: 56, height: 56, borderRadius: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)' }}>
              <CalendarIcon size={26} />
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>
              Connect Google Calendar
            </div>
            <div style={{ fontSize: 12, maxWidth: 280, lineHeight: 1.5 }}>
              Sign in with your Google account to view, filter, and create events across your calendars.
            </div>
            <button
              type="button"
              className="neu-btn-primary"
              style={{ padding: '10px 20px' }}
              onClick={handleQuickSignIn}
              disabled={signingIn}
            >
              <LogIn size={15} />
              {signingIn ? 'Waiting for browser sign-in...' : 'Sign in with Google'}
            </button>
            <button
              type="button"
              className="neu-btn"
              style={{ padding: '7px 14px', fontSize: 11 }}
              onClick={() => updateSettings({ demoMode: true })}
            >
              Preview with Demo Data
            </button>
          </div>
        ) : (
          <>
            {activeView === 'month' && (
              <MonthView
                currentDate={currentDate}
                events={filteredEvents}
                calendars={calendars}
                settings={settings}
                onSelectSlot={(date, hour) => setEventModalState({ date, hour })}
                onSelectEvent={(event) => setEventModalState({ event })}
              />
            )}

            {(activeView === 'week' || activeView === 'day') && (
              <TimeGridView
                mode={activeView}
                currentDate={currentDate}
                events={filteredEvents}
                calendars={calendars}
                settings={settings}
                onSelectSlot={(date, hour) => setEventModalState({ date, hour })}
                onSelectEvent={(event) => setEventModalState({ event })}
              />
            )}

            {activeView === 'agenda' && (
              <AgendaView
                currentDate={currentDate}
                events={filteredEvents}
                calendars={calendars}
                settings={settings}
                onSelectEvent={(event) => setEventModalState({ event })}
              />
            )}

            {/* Prominent + Create Event Button */}
            <button
              type="button"
              className="fab-create"
              title="Create Event"
              onClick={() => setEventModalState({ date: currentDate, hour: 9 })}
            >
              <Plus size={24} strokeWidth={2.5} />
            </button>
          </>
        )}
      </div>

      {/* Create / Edit Event Modal */}
      {eventModalState && (
        <EventModal
          initialEvent={eventModalState.event}
          initialDate={eventModalState.date}
          initialHour={eventModalState.hour}
          calendars={calendars.length > 0 ? calendars : DEMO_CALENDARS}
          onClose={() => setEventModalState(null)}
          onSave={handleSaveEvent}
          onDelete={handleDeleteEvent}
        />
      )}

      {/* Settings Cog Modal */}
      {settingsTab && (
        <SettingsModal
          initialTab={settingsTab}
          settings={settings}
          onUpdateSettings={updateSettings}
          calendars={calendars}
          authStatus={authStatus}
          onSaveOAuth={async (id, secret) => {
            const st = await tauriApi.saveOAuthConfig(id, secret);
            if (st) setAuthStatus(st);
          }}
          onSignIn={async () => {
            const st = await tauriApi.startGoogleSignIn();
            if (st) setAuthStatus(st);
          }}
          onSignOut={async () => {
            const st = await tauriApi.signOut();
            if (st) setAuthStatus(st);
          }}
          onSync={syncGoogleCalendar}
          syncing={syncing}
          onTestNotification={() =>
            triggerAlert('Upcoming Meeting', 'Team Sync starts in 10 minutes')
          }
          onClose={() => setSettingsTab(null)}
        />
      )}

      {/* In-App Frosted Toast Alerts */}
      {toasts.length > 0 && (
        <div className="toast-stack">
          {toasts.map((t) => (
            <div key={t.id} className="toast-banner neu-extruded">
              <div className="neu-icon-btn" style={{ color: 'var(--accent)', flexShrink: 0 }}>
                <Bell size={15} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: 12,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {t.title}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{t.body}</div>
              </div>
              {t.hangoutLink && (
                <button
                  type="button"
                  className="neu-btn-primary"
                  style={{ padding: '5px 10px', fontSize: 11 }}
                  onClick={() => tauriApi.openExternalUrl(t.hangoutLink)}
                >
                  <Video size={12} /> Join
                </button>
              )}
              <button
                type="button"
                className="neu-icon-btn"
                style={{ width: 26, height: 26 }}
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
              >
                <X size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
