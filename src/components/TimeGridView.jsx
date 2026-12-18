import React, { useEffect, useRef } from 'react';
import {
  eventOccursOnDay,
  formatTime,
  getEventColor,
  getWeekDays,
  isSameDay,
  parseEventDates,
} from '../utils/calendarUtils';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const HOUR_HEIGHT = 48;

export default function TimeGridView({
  mode, // 'day' | 'week'
  currentDate,
  events,
  calendars,
  settings,
  onSelectSlot,
  onSelectEvent,
}) {
  const scrollRef = useRef(null);
  const now = new Date();

  const days =
    mode === 'day'
      ? [currentDate]
      : getWeekDays(currentDate, settings.weekStartsOn, settings.showWeekends);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 8 * HOUR_HEIGHT - 16;
    }
  }, [mode]);

  const formatHourLabel = (h) => {
    if (settings.use24Hour) {
      return `${String(h).padStart(2, '0')}:00`;
    }
    if (h === 0) return '12 AM';
    if (h < 12) return `${h} AM`;
    if (h === 12) return '12 PM';
    return `${h - 12} PM`;
  };

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nowTop = (nowMinutes / 60) * HOUR_HEIGHT;

  // All-day events across visible days
  const hasAnyAllDay = days.some((day) =>
    events.some((ev) => eventOccursOnDay(ev, day) && parseEventDates(ev).isAllDay)
  );

  return (
    <div className="view-container neu-inset timegrid-wrapper">
      {/* Day column headers */}
      <div
        className="timegrid-header"
        style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
      >
        {days.map((day) => {
          const isToday = isSameDay(day, now);
          return (
            <div
              key={day.toISOString()}
              className={`timegrid-day-col-hdr ${isToday ? 'is-today' : ''}`}
            >
              <span>{day.toLocaleDateString([], { weekday: 'short' })}</span>
              <span className="timegrid-day-num">{day.getDate()}</span>
            </div>
          );
        })}
      </div>

      {/* All-day row */}
      {hasAnyAllDay && (
        <div
          className="allday-strip"
          style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
        >
          {days.map((day) => {
            const allDayEvs = events.filter(
              (ev) => eventOccursOnDay(ev, day) && parseEventDates(ev).isAllDay
            );
            return (
              <div key={day.toISOString()} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {allDayEvs.map((ev) => (
                  <div
                    key={ev.id}
                    className="month-event-pill"
                    style={{ backgroundColor: getEventColor(ev, calendars) }}
                    onClick={() => onSelectEvent(ev)}
                  >
                    {ev.summary || '(No title)'}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* Scrollable hourly grid */}
      <div className="timegrid-scroll" ref={scrollRef}>
        <div className="timegrid-body">
          <div className="timegrid-hours">
            {HOURS.map((h) => (
              <div key={h} className="timegrid-hour-label">
                {h === 0 ? '' : formatHourLabel(h)}
              </div>
            ))}
          </div>

          <div
            className="timegrid-cols"
            style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
          >
            {days.map((day) => {
              const isToday = isSameDay(day, now);
              const dayEvents = events.filter(
                (ev) => eventOccursOnDay(ev, day) && !parseEventDates(ev).isAllDay
              );

              return (
                <div key={day.toISOString()} className="timegrid-col">
                  {HOURS.map((h) => (
                    <div
                      key={h}
                      className="timegrid-slot"
                      onClick={() => onSelectSlot(day, h)}
                    />
                  ))}

                  {isToday && <div className="now-line" style={{ top: `${nowTop}px` }} />}

                  {dayEvents.map((ev, idx) => {
                    const { start, end } = parseEventDates(ev);
                    const startMin = start.getHours() * 60 + start.getMinutes();
                    let endMin = end.getHours() * 60 + end.getMinutes();
                    if (!isSameDay(start, end)) endMin = 24 * 60;
                    const durationMin = Math.max(25, endMin - startMin);

                    const top = (startMin / 60) * HOUR_HEIGHT;
                    const height = (durationMin / 60) * HOUR_HEIGHT;
                    const color = getEventColor(ev, calendars);
                    const isPast = settings.dimPastEvents && end < now;

                    // Simple horizontal offset for overlapping events
                    const overlapOffset = (idx % 3) * 4;

                    return (
                      <div
                        key={ev.id}
                        className={`timegrid-event ${isPast ? 'past' : ''}`}
                        style={{
                          top: `${top}px`,
                          height: `${height}px`,
                          left: `${2 + overlapOffset}px`,
                          right: '3px',
                          backgroundColor: color,
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectEvent(ev);
                        }}
                      >
                        <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {ev.summary || '(No title)'}
                        </div>
                        {height >= 34 && (
                          <div style={{ fontSize: 10, opacity: 0.9 }}>
                            {formatTime(start, settings.use24Hour)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
