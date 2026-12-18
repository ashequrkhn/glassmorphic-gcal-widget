import React from 'react';
import { Calendar, MapPin, Users, Video } from 'lucide-react';
import {
  addDays,
  formatTime,
  getEventColor,
  isSameDay,
  parseEventDates,
  startOfDay,
} from '../utils/calendarUtils';

export default function AgendaView({
  currentDate,
  events,
  calendars,
  settings,
  onSelectEvent,
}) {
  const now = new Date();
  const rangeStart = startOfDay(currentDate);
  const rangeEnd = addDays(rangeStart, 30);

  // Filter events within the 30-day agenda window & sort chronologically
  const upcoming = events
    .map((ev) => ({ ev, ...parseEventDates(ev) }))
    .filter(({ start, end }) => end >= rangeStart && start <= rangeEnd)
    .sort((a, b) => a.start - b.start);

  // Group by day
  const groups = [];
  for (const item of upcoming) {
    const dayKey = startOfDay(item.start).toISOString();
    let group = groups.find((g) => g.key === dayKey);
    if (!group) {
      group = { key: dayKey, date: startOfDay(item.start), items: [] };
      groups.push(group);
    }
    group.items.push(item);
  }

  const formatDayLabel = (date) => {
    if (isSameDay(date, now)) return 'Today';
    if (isSameDay(date, addDays(now, 1))) return 'Tomorrow';
    return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  };

  return (
    <div className="view-container neu-inset">
      {groups.length === 0 ? (
        <div className="empty-state">
          <Calendar size={32} strokeWidth={1.5} />
          <div style={{ fontWeight: 600 }}>No upcoming events</div>
          <div style={{ fontSize: 12 }}>
            Click the + button below to schedule an event or adjust your calendar filters.
          </div>
        </div>
      ) : (
        <div className="agenda-list">
          {groups.map((group) => {
            const isToday = isSameDay(group.date, now);
            return (
              <div key={group.key} className="agenda-day-group">
                <div className={`agenda-day-header ${isToday ? 'is-today' : ''}`}>
                  <span>{formatDayLabel(group.date)}</span>
                  <span style={{ fontWeight: 500, fontSize: 11 }}>
                    {group.date.toLocaleDateString([], { month: 'short', day: 'numeric' })}
                  </span>
                </div>

                {group.items.map(({ ev, start, end, isAllDay }) => {
                  const color = getEventColor(ev, calendars);
                  const isPast = settings.dimPastEvents && end < now;
                  const calName =
                    calendars.find((c) => c.id === ev.calendarId)?.summary || 'Calendar';

                  return (
                    <div
                      key={ev.id}
                      className={`agenda-card neu-extruded-sm ${isPast ? 'past' : ''}`}
                      onClick={() => onSelectEvent(ev)}
                    >
                      <div className="agenda-color-bar" style={{ backgroundColor: color }} />
                      <div className="agenda-card-body">
                        <div className="agenda-title">{ev.summary || '(No title)'}</div>
                        <div className="agenda-meta">
                          <span>
                            {isAllDay
                              ? 'All day'
                              : `${formatTime(start, settings.use24Hour)} – ${formatTime(
                                  end,
                                  settings.use24Hour
                                )}`}
                          </span>
                          <span style={{ opacity: 0.7 }}>· {calName}</span>
                          {ev.location && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              <MapPin size={11} /> {ev.location}
                            </span>
                          )}
                          {ev.hangoutLink && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: 'var(--accent)' }}>
                              <Video size={11} /> Meet
                            </span>
                          )}
                          {ev.attendees?.length > 0 && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              <Users size={11} /> {ev.attendees.length}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
