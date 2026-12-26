// Calendar calculations use ISO dates and minutes after local midnight, never a visitor's timezone.
export function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
export const pad = (n) => String(n).padStart(2, '0');
export const minuteOf = (value) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
export const toTime = (n) => pad(Math.floor(n / 60)) + ':' + pad(n % 60);
export const validTime = (value) => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
export function validDay(value) {
  if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(value)) return false;
  const d = new Date(value + 'T12:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === value;
}
export function plusDays(day, n) {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const clocks = new Map();
export function clockAt(zone, instant = Date.now()) {
  if (!clocks.has(zone))
    clocks.set(
      zone,
      new Intl.DateTimeFormat('en-CA', {
        timeZone: zone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }),
    );
  const parts = Object.fromEntries(
    clocks
      .get(zone)
      .formatToParts(instant)
      .map((p) => [p.type, p.value]),
  );
  return { day: parts.year + '-' + parts.month + '-' + parts.day, minute: +parts.hour * 60 + +parts.minute };
}
export const bookingDays = 90;
export const bookingLead = 60;
export function calendarBounds(config, now = Date.now()) {
  const { day } = clockAt(config.studio.timeZone, now);
  return { today: day, until: plusDays(day, bookingDays) };
}
export function rangesOn(config, day) {
  return config.overrides[day] ?? config.weekly[new Date(day + 'T12:00:00Z').getUTCDay()];
}
// Check the wall time again after resolving the UTC offset to exclude nonexistent DST times.
export function instantAt(zone, day, minute) {
  const desired = Date.parse(day + 'T00:00:00Z') + minute * 60000;
  let stamp = desired;
  for (let i = 0; i < 3; i++) {
    const real = clockAt(zone, stamp);
    const delta = desired - (Date.parse(real.day + 'T00:00:00Z') + real.minute * 60000);
    if (!delta) return stamp;
    stamp += delta;
  }
  return NaN;
}
export function rangeOf(a) {
  const start = minuteOf(a.time);
  return [start - a.travel, start + a.minutes + a.travel];
}
export function availableSlots(config, appointments, query, now = Date.now()) {
  const { day, kind, serviceId, editing } = query;
  const { studio, services } = config;
  const svc = services.find((s) => s.id === serviceId && s.active);
  check(svc || editing, 'Choose an available service.');
  check(['studio', 'home'].includes(kind) && (studio[kind] || editing), 'Choose an available visit type.');
  const { today, until } = calendarBounds(config, now);
  check(validDay(day) && day >= today && day <= until, 'Choose a day in the booking window.');
  const duration = editing ? editing.minutes : svc.minutes;
  const travel = editing ? editing.travel : kind === 'home' ? studio.travel : 0;
  const busy = appointments
    .filter((a) => a.day === day && a.id !== editing?.id && a.status !== 'cancelled')
    .map(rangeOf);
  const slots = [];
  for (const [from, to] of rangesOn(config, day)) {
    const end = minuteOf(to);
    for (let m = minuteOf(from) + travel; m + duration + travel <= end; m += 30) {
      const left = m - travel,
        right = m + duration + travel;
      if (busy.some(([a, b]) => left < b && a < right)) continue;
      const start = instantAt(studio.timeZone, day, left);
      if (!Number.isFinite(start) || start < now + bookingLead * 60000) continue;
      const finish = instantAt(studio.timeZone, day, right);
      if (finish - start !== (right - left) * 60000) continue;
      slots.push(toTime(m));
    }
  }
  return slots;
}
export function getAvailability(config, appointments, query, now = Date.now()) {
  const { today, until } = calendarBounds(config, now);
  check(validDay(query.start), 'Choose a valid date.');
  const count = Number(query.count);
  check(Number.isInteger(count) && count > 0 && count <= 42, 'Request up to 42 days at once.');
  const days = {};
  for (let i = 0; i < count; i++) {
    const day = plusDays(query.start, i);
    if (day >= today && day <= until)
      days[day] = availableSlots(config, appointments, { ...query, day }, now);
  }
  return { today, until, days };
}
export function validateWindows(windows) {
  check(Array.isArray(windows) && windows.length <= 6, 'Use up to six time ranges per day.');
  const ordered = windows
    .map((pair) => {
      check(
        Array.isArray(pair) && pair.length === 2 && pair.every(validTime),
        'Enter an opening and closing time.',
      );
      const [a, b] = pair;
      check(a < b, 'Closing time must be after opening time.');
      return [a, b];
    })
    .sort((a, b) => a[0].localeCompare(b[0]));
  check(
    ordered.every(([a], i) => !i || ordered[i - 1][1] <= a),
    'Hours cannot overlap.',
  );
  return ordered;
}
