import React from 'react';
import {
  eventOccursOnDay,
  formatTime,
  getEventColor,
  getMonthGridDays,
  getWeekNumber,
  isSameDay,
  parseEventDates,
  startOfDay,
} from '../utils/calendarUtils';

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function MonthView({
  currentDate,
  events,
  calendars,
  settings,
  onSelectSlot,
  onSelectEvent,
}) {
  const days = getMonthGridDays(currentDate, settings.weekStartsOn, settings.showWeekends);
  const colsCount = settings.showWeekends ? 7 : 5;
  const now = new Date();
  const todayStart = startOfDay(now);

  // Build ordered weekday header labels
  const headerDays = [];
  for (let i = 0; i < 7; i++) {
    const dayIdx = (settings.weekStartsOn + i) % 7;
    if (!settings.showWeekends && (dayIdx === 0 || dayIdx === 6)) continue;
    headerDays.push(WEEKDAY_NAMES[dayIdx]);
  }

  // Group days into rows of colsCount
  const rows = [];
  for (let i = 0; i < days.length; i += colsCount) {
    rows.push(days.slice(i, i + colsCount));
  }

  const gridTemplateColumns = settings.showWeekNumbers
    ? `26px repeat(${colsCount}, minmax(0, 1fr))`
    : `repeat(${colsCount}, minmax(0, 1fr))`;

  return (
    <div className="view-container neu-inset" style={{ display: 'flex', flexDirection: 'column' }}>
      <div className="month-weekdays" style={{ gridTemplateColumns }}>
        {settings.showWeekNumbers && <div className="month-weekday-cell">Wk</div>}
        {headerDays.map((label) => (
          <div key={label} className="month-weekday-cell">
            {label}
          </div>
        ))}
      </div>

      <div
        className="month-grid"
        style={{
          gridTemplateColumns,
          gridAutoRows: 'minmax(64px, 1fr)',
        }}
      >
        {rows.map((row, rIdx) => (
          <React.Fragment key={rIdx}>
            {settings.showWeekNumbers && (
              <div className="week-num-cell">{getWeekNumber(row[0])}</div>
            )}
            {row.map((day) => {
              const isCurrentMonth = day.getMonth() === currentDate.getMonth();
              const isToday = isSameDay(day, now);
              const dayEvents = events.filter((ev) => eventOccursOnDay(ev, day));
              const isPastDay = settings.dimPastEvents && day < todayStart;

              return (
                <div
                  key={day.toISOString()}
                  className={`month-cell ${!isCurrentMonth ? 'other-month' : ''} ${
                    isToday ? 'is-today' : ''
                  }`}
                  style={{ opacity: isPastDay && isCurrentMonth ? 0.65 : undefined }}
                  onClick={() => onSelectSlot(day, 9)}
                >
                  <div className="month-day-num">{day.getDate()}</div>
                  {dayEvents.slice(0, 2).map((ev) => {
                    const { start, isAllDay } = parseEventDates(ev);
                    const color = getEventColor(ev, calendars);
                    return (
                      <div
                        key={ev.id}
                        className="month-event-pill"
                        style={{ backgroundColor: color }}
                        title={`${ev.summary || '(No title)'}${
                          isAllDay ? ' (All day)' : ` · ${formatTime(start, settings.use24Hour)}`
                        }`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectEvent(ev);
                        }}
                      >
                        {!isAllDay && (
                          <span style={{ opacity: 0.85, marginRight: 3 }}>
                            {formatTime(start, settings.use24Hour).replace(':00', '')}
                          </span>
                        )}
                        {ev.summary || '(No title)'}
                      </div>
                    );
                  })}
                  {dayEvents.length > 2 && (
                    <div className="month-more">+{dayEvents.length - 2} more</div>
                  )}
                </div>
              );
            })}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
