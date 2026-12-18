import React, { useState } from 'react';
import { Calendar, Clock, MapPin, Repeat, Trash2, Users, Video, X } from 'lucide-react';
import {
  GOOGLE_EVENT_COLORS,
  parseEventDates,
  toLocalDateInput,
  toLocalTimeInput,
} from '../utils/calendarUtils';

const RECURRENCE_OPTIONS = [
  { value: '', label: 'Does not repeat' },
  { value: 'RRULE:FREQ=DAILY', label: 'Daily' },
  { value: 'RRULE:FREQ=WEEKLY', label: 'Weekly' },
  { value: 'RRULE:FREQ=MONTHLY', label: 'Monthly' },
  { value: 'RRULE:FREQ=YEARLY', label: 'Annually' },
];

export default function EventModal({
  initialEvent,
  initialDate,
  initialHour,
  calendars,
  onClose,
  onSave,
  onDelete,
}) {
  const isEditing = Boolean(initialEvent?.id);

  const defaultStart = (() => {
    if (initialEvent) return parseEventDates(initialEvent).start;
    const d = initialDate ? new Date(initialDate) : new Date();
    d.setHours(initialHour ?? 9, 0, 0, 0);
    return d;
  })();

  const defaultEnd = (() => {
    if (initialEvent) return parseEventDates(initialEvent).end;
    const d = new Date(defaultStart.getTime() + 60 * 60 * 1000);
    return d;
  })();

  const initialAllDay = initialEvent ? parseEventDates(initialEvent).isAllDay : false;

  const [eventType, setEventType] = useState(initialEvent?.eventType || 'default');
  const [summary, setSummary] = useState(initialEvent?.summary || '');
  const [allDay, setAllDay] = useState(initialAllDay);
  const [startDate, setStartDate] = useState(toLocalDateInput(defaultStart));
  const [startTime, setStartTime] = useState(toLocalTimeInput(defaultStart));
  const [endDate, setEndDate] = useState(toLocalDateInput(defaultEnd));
  const [endTime, setEndTime] = useState(toLocalTimeInput(defaultEnd));
  const [calendarId, setCalendarId] = useState(
    initialEvent?.calendarId || calendars[0]?.id || 'primary'
  );
  const [location, setLocation] = useState(initialEvent?.location || '');
  const [description, setDescription] = useState(initialEvent?.description || '');
  const [recurrence, setRecurrence] = useState(initialEvent?.recurrence?.[0] || '');
  const [colorId, setColorId] = useState(initialEvent?.colorId || '9');
  const [visibility, setVisibility] = useState(initialEvent?.visibility || 'default');
  const [transparency, setTransparency] = useState(initialEvent?.transparency || 'opaque');
  const [addMeet, setAddMeet] = useState(Boolean(initialEvent?.hangoutLink));
  const [guestInput, setGuestInput] = useState('');
  const [guests, setGuests] = useState(
    (initialEvent?.attendees || []).map((a) => a.email).filter(Boolean)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleAddGuest = (e) => {
    if (e.key === 'Enter' && guestInput.trim()) {
      e.preventDefault();
      const email = guestInput.trim();
      if (!guests.includes(email)) {
        setGuests([...guests, email]);
      }
      setGuestInput('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      let startObj;
      let endObj;

      if (allDay) {
        const endDt = new Date(`${endDate}T00:00:00`);
        endDt.setDate(endDt.getDate() + 1);
        startObj = { date: startDate };
        endObj = { date: toLocalDateInput(endDt) };
      } else {
        const s = new Date(`${startDate}T${startTime}:00`);
        const en = new Date(`${endDate}T${endTime}:00`);
        if (en <= s) {
          throw new Error('End time must be after start time.');
        }
        startObj = { dateTime: s.toISOString() };
        endObj = { dateTime: en.toISOString() };
      }

      const payload = {
        summary: summary.trim() || '(No title)',
        description: description.trim() || undefined,
        location: location.trim() || undefined,
        start: startObj,
        end: endObj,
        colorId,
        visibility: visibility !== 'default' ? visibility : undefined,
        transparency,
        recurrence: recurrence ? [recurrence] : undefined,
        attendees: guests.length > 0 ? guests.map((email) => ({ email })) : undefined,
      };

      if (addMeet && !initialEvent?.hangoutLink) {
        payload.conferenceData = {
          createRequest: {
            requestId: `neu-${Date.now()}`,
            conferenceSolutionKey: { type: 'hangoutsMeet' },
          },
        };
      }

      await onSave({
        id: initialEvent?.id,
        calendarId,
        payload,
        addConference: addMeet,
      });
      onClose();
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form
        className="modal-card neu-extruded"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="modal-header">
          <span className="modal-title">{isEditing ? 'Edit Event' : 'Create Event'}</span>
          <button type="button" className="neu-icon-btn" onClick={onClose} title="Close">
            <X size={16} />
          </button>
        </div>

        {/* Google Calendar Event Type Pills */}
        <div className="view-tabs neu-inset" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          {[
            { id: 'default', label: 'Event' },
            { id: 'task', label: 'Task' },
            { id: 'outOfOffice', label: 'Out of office' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              className={`view-tab ${eventType === t.id ? 'active' : ''}`}
              onClick={() => setEventType(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="form-group">
          <input
            className="neu-input"
            type="text"
            placeholder="Add title"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            autoFocus
            style={{ fontSize: 15, fontWeight: 600 }}
          />
        </div>

        {/* All day toggle */}
        <div className="setting-item neu-extruded-sm">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Clock size={15} color="var(--text-secondary)" />
            <span className="setting-label">All day</span>
          </div>
          <button
            type="button"
            className={`neu-switch ${allDay ? 'on' : ''}`}
            onClick={() => setAllDay(!allDay)}
          />
        </div>

        {/* Date & Time */}
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Start Date</label>
            <input
              className="neu-input"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          {!allDay && (
            <div className="form-group">
              <label className="form-label">Start Time</label>
              <input
                className="neu-input"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
          )}
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">End Date</label>
            <input
              className="neu-input"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          {!allDay && (
            <div className="form-group">
              <label className="form-label">End Time</label>
              <input
                className="neu-input"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          )}
        </div>

        {/* Repeat & Calendar */}
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">
              <Repeat size={11} style={{ marginRight: 4, verticalAlign: '-1px' }} />
              Repeat
            </label>
            <select
              className="neu-select"
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value)}
            >
              {RECURRENCE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">
              <Calendar size={11} style={{ marginRight: 4, verticalAlign: '-1px' }} />
              Calendar
            </label>
            <select
              className="neu-select"
              value={calendarId}
              onChange={(e) => setCalendarId(e.target.value)}
            >
              {calendars.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.summary}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Guests */}
        <div className="form-group">
          <label className="form-label">
            <Users size={11} style={{ marginRight: 4, verticalAlign: '-1px' }} />
            Guests (press Enter to add)
          </label>
          <input
            className="neu-input"
            type="email"
            placeholder="Add guest email..."
            value={guestInput}
            onChange={(e) => setGuestInput(e.target.value)}
            onKeyDown={handleAddGuest}
          />
          {guests.length > 0 && (
            <div className="chip-list">
              {guests.map((g) => (
                <span key={g} className="neu-chip neu-extruded-sm">
                  {g}
                  <X
                    size={12}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setGuests(guests.filter((item) => item !== g))}
                  />
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Google Meet */}
        <div className="setting-item neu-extruded-sm">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Video size={15} color="var(--accent)" />
            <span className="setting-label">Add Google Meet video conferencing</span>
          </div>
          <button
            type="button"
            className={`neu-switch ${addMeet ? 'on' : ''}`}
            onClick={() => setAddMeet(!addMeet)}
          />
        </div>

        {/* Location */}
        <div className="form-group">
          <label className="form-label">
            <MapPin size={11} style={{ marginRight: 4, verticalAlign: '-1px' }} />
            Location
          </label>
          <input
            className="neu-input"
            type="text"
            placeholder="Add location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </div>

        {/* Description */}
        <div className="form-group">
          <label className="form-label">Description</label>
          <textarea
            className="neu-textarea"
            rows={2}
            placeholder="Add description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {/* Event Color */}
        <div className="form-group">
          <label className="form-label">Event Color</label>
          <div className="color-swatches">
            {GOOGLE_EVENT_COLORS.map((c) => (
              <div
                key={c.id}
                className={`color-swatch ${colorId === c.id ? 'selected' : ''}`}
                style={{ backgroundColor: c.hex }}
                title={c.name}
                onClick={() => setColorId(c.id)}
              />
            ))}
          </div>
        </div>

        {/* Visibility & Availability */}
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Visibility</label>
            <select
              className="neu-select"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
            >
              <option value="default">Default visibility</option>
              <option value="public">Public</option>
              <option value="private">Private</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Show me as</label>
            <select
              className="neu-select"
              value={transparency}
              onChange={(e) => setTransparency(e.target.value)}
            >
              <option value="opaque">Busy</option>
              <option value="transparent">Free</option>
            </select>
          </div>
        </div>

        {error && (
          <div style={{ color: 'var(--danger)', fontSize: 12, fontWeight: 500 }}>{error}</div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 4 }}>
          {isEditing ? (
            <button
              type="button"
              className="neu-btn"
              style={{ padding: '9px 14px', color: 'var(--danger)' }}
              onClick={async () => {
                await onDelete(initialEvent);
                onClose();
              }}
            >
              <Trash2 size={14} /> Delete
            </button>
          ) : (
            <div />
          )}

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="neu-btn" style={{ padding: '9px 16px' }} onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="neu-btn-primary"
              style={{ padding: '9px 18px' }}
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
