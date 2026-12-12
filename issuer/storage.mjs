export class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function requireInput(condition, status, message) {
  if (!condition) throw new RequestError(status, message);
}

const eventFields = ['id', 'school', 'title', 'date', 'start', 'end', 'timeZone', 'location', 'capacity'];
export const eventValues = event => eventFields.map(key => event[key]);

export function eventStatus(row) {
  requireInput(row, 404, 'Event could not be found.');
  const event = Object.fromEntries(eventFields.map(key => [key, row[key]]));
  return { event, issued: row.issued, checked: row.checked };
}

export function ticketStatus(row) {
  requireInput(row, 404, 'Ticket could not be found.');
  return { ...eventStatus(row), code: row.code, checkedAt: row.checked_at };
}

export function createdEvent(row, event) {
  const existing = eventStatus(row).event;
  requireInput(eventFields.slice(1).every(key => existing[key] === event[key]), 409,
    'This request ID was already used with different event details.');
  return { event: existing, issued: 0, checked: 0 };
}

export function replayClaim(ticket, event) {
  requireInput(ticket.event_id === event.id, 409, 'This request ID was already used for another event.');
  return { event, code: ticket.code, checkedAt: ticket.checked_at };
}
