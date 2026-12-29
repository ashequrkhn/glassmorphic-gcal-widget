export const DEFAULT_SETTINGS = {
  defaultView: 'month',
  theme: 'light',
  alwaysOnTop: false,
  opacity: 1,
  weekStartsOn: 0, // 0 = Sunday, 1 = Monday, 6 = Saturday
  showWeekends: true,
  showWeekNumbers: false,
  showDeclinedEvents: false,
  dimPastEvents: true,
  use24Hour: false,
  searchQuery: '',
  demoMode: false,
  notificationsEnabled: true,
  reminderMinutes: 10,
  notificationSound: true,
  enabledCalendarIds: ['primary', 'work', 'family', 'holidays'],
};

export const THEMES = [
  {
    id: 'light',
    name: 'Light Frost',
    preview: 'linear-gradient(135deg, #e0e7ff, #bae6fd)',
  },
  {
    id: 'dark',
    name: 'Dark Glass',
    preview: 'linear-gradient(135deg, #1e293b, #312e81)',
  },
  {
    id: 'aurora',
    name: 'Aurora',
    preview: 'linear-gradient(135deg, #064e3b, #0e7490)',
  },
  {
    id: 'sunset',
    name: 'Sunset',
    preview: 'linear-gradient(135deg, #fed7aa, #fecdd3)',
  },
  {
    id: 'indigo',
    name: 'Midnight',
    preview: 'linear-gradient(135deg, #1e1b4b, #1d4ed8)',
  },
  {
    id: 'clear',
    name: 'Clear Smoke',
    preview: 'linear-gradient(135deg, #f8fafc, #cbd5e1)',
  },
];

export const GOOGLE_EVENT_COLORS = [
  { id: '1', name: 'Lavender', hex: '#7986cb' },
  { id: '2', name: 'Sage', hex: '#33b679' },
  { id: '3', name: 'Grape', hex: '#8e24aa' },
  { id: '4', name: 'Flamingo', hex: '#e67c73' },
  { id: '5', name: 'Banana', hex: '#f6bf26' },
  { id: '6', name: 'Tangerine', hex: '#f4511e' },
  { id: '7', name: 'Peacock', hex: '#039be5' },
  { id: '8', name: 'Graphite', hex: '#616161' },
  { id: '9', name: 'Blueberry', hex: '#3f51b5' },
  { id: '10', name: 'Basil', hex: '#0b8043' },
  { id: '11', name: 'Tomato', hex: '#d50000' },
];

export const DEMO_CALENDARS = [
  { id: 'primary', summary: 'Personal', backgroundColor: '#4f6ef7', primary: true },
  { id: 'work', summary: 'Work & Projects', backgroundColor: '#0b8043' },
  { id: 'family', summary: 'Family', backgroundColor: '#8e24aa' },
  { id: 'holidays', summary: 'Holidays', backgroundColor: '#e67c73' },
];

export function createDemoEvents() {
  const today = new Date();
  const y = today.getFullYear();
  const m = today.getMonth();
  const d = today.getDate();

  const isoDateTime = (dayOffset, hour, minute = 0) => {
    const dt = new Date(y, m, d + dayOffset, hour, minute, 0);
    return dt.toISOString();
  };

  const dateOnly = (dayOffset) => {
    const dt = new Date(y, m, d + dayOffset);
    const pad = (n) => String(n).padStart(2, '0');
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
  };

  return [
    {
      id: 'demo-1',
      calendarId: 'work',
      summary: 'Product Design Sync',
      description: 'Review neumorphic widget mockups and desktop ergonomics.',
      location: 'Google Meet',
      hangoutLink: 'https://meet.google.com/abc-defg-hij',
      start: { dateTime: isoDateTime(0, 10, 0) },
      end: { dateTime: isoDateTime(0, 11, 0) },
      colorId: '10',
      attendees: [{ email: 'alex@studio.dev', responseStatus: 'accepted' }],
    },
    {
      id: 'demo-2',
      calendarId: 'primary',
      summary: 'Deep Focus: Rust & Tauri Build',
      description: 'Implement OAuth PKCE loopback and Calendar v3 sync.',
      start: { dateTime: isoDateTime(0, 13, 30) },
      end: { dateTime: isoDateTime(0, 15, 30) },
      colorId: '9',
    },
    {
      id: 'demo-3',
      calendarId: 'family',
      summary: 'Dinner with Family',
      location: 'Riverside Bistro',
      start: { dateTime: isoDateTime(0, 19, 0) },
      end: { dateTime: isoDateTime(0, 20, 30) },
      colorId: '3',
    },
    {
      id: 'demo-4',
      calendarId: 'holidays',
      summary: 'Winter Solstice Celebration',
      start: { date: dateOnly(3) },
      end: { date: dateOnly(4) },
      colorId: '4',
    },
    {
      id: 'demo-5',
      calendarId: 'work',
      summary: 'Sprint Planning',
      location: 'Room 4B / Meet',
      start: { dateTime: isoDateTime(1, 9, 30) },
      end: { dateTime: isoDateTime(1, 10, 30) },
      colorId: '7',
      attendees: [
        { email: 'sam@studio.dev', responseStatus: 'accepted' },
        { email: 'taylor@studio.dev', responseStatus: 'declined' },
      ],
    },
    {
      id: 'demo-6',
      calendarId: 'primary',
      summary: 'Gym & Mobility',
      start: { dateTime: isoDateTime(2, 17, 30) },
      end: { dateTime: isoDateTime(2, 18, 30) },
      colorId: '2',
    },
    {
      id: 'demo-7',
      calendarId: 'work',
      summary: 'Optional Coffee Chat (Declined)',
      start: { dateTime: isoDateTime(1, 15, 0) },
      end: { dateTime: isoDateTime(1, 15, 30) },
      status: 'confirmed',
      attendees: [{ email: 'me@example.com', self: true, responseStatus: 'declined' }],
      colorId: '8',
    },
  ];
}

export function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date, days) {
  const res = new Date(date);
  res.setDate(res.getDate() + days);
  return res;
}

export function startOfWeek(date, weekStartsOn = 0) {
  const d = startOfDay(date);
  const day = d.getDay();
  const diff = (day - weekStartsOn + 7) % 7;
  return addDays(d, -diff);
}

export function getWeekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
}

export function getMonthGridDays(currentDate, weekStartsOn = 0, showWeekends = true) {
  const firstOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
  const gridStart = startOfWeek(firstOfMonth, weekStartsOn);
  const days = [];
  for (let i = 0; i < 42; i++) {
    const day = addDays(gridStart, i);
    if (!showWeekends && (day.getDay() === 0 || day.getDay() === 6)) {
      continue;
    }
    days.push(day);
  }
  return days;
}

export function getWeekDays(currentDate, weekStartsOn = 0, showWeekends = true) {
  const start = startOfWeek(currentDate, weekStartsOn);
  const days = [];
  for (let i = 0; i < 7; i++) {
    const day = addDays(start, i);
    if (!showWeekends && (day.getDay() === 0 || day.getDay() === 6)) {
      continue;
    }
    days.push(day);
  }
  return days;
}

export function parseEventDates(event) {
  const isAllDay = Boolean(event.start?.date && !event.start?.dateTime);
  if (isAllDay) {
    const [sy, sm, sd] = event.start.date.split('-').map(Number);
    const [ey, em, ed] = (event.end?.date || event.start.date).split('-').map(Number);
    const start = new Date(sy, sm - 1, sd, 0, 0, 0);
    const end = new Date(ey, em - 1, ed, 0, 0, 0);
    return { start, end, isAllDay: true };
  }
  const start = new Date(event.start?.dateTime || Date.now());
  const end = new Date(event.end?.dateTime || start.getTime() + 3600000);
  return { start, end, isAllDay: false };
}

export function formatTime(date, use24Hour = false) {
  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    hour12: !use24Hour,
  });
}

export function getEventColor(event, calendars) {
  if (event.colorId) {
    const found = GOOGLE_EVENT_COLORS.find((c) => c.id === String(event.colorId));
    if (found) return found.hex;
  }
  const cal = calendars.find((c) => c.id === event.calendarId);
  return cal?.backgroundColor || '#4f6ef7';
}

export function eventOccursOnDay(event, day) {
  const { start, end, isAllDay } = parseEventDates(event);
  const dayStart = startOfDay(day);
  const dayEnd = addDays(dayStart, 1);
  if (isAllDay) {
    return start < dayEnd && end > dayStart;
  }
  return start < dayEnd && end > dayStart;
}

export function isDeclinedByUser(event) {
  if (!event.attendees) return false;
  return event.attendees.some((a) => a.self && a.responseStatus === 'declined');
}

export function toLocalDateInput(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toLocalTimeInput(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
