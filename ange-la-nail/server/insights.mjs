import { createHmac } from 'node:crypto';
import { clockAt, check, plusDays, instantAt } from '../shared/calendar.mjs';
import { searchPhrase, designMatches, serviceMatches, salonQuery } from '../shared/search.mjs';
import { counties, designLabels, designGroups, rounded } from '../shared/designs.mjs';

const dayMs = 86400000;
const customLabel = (colour, shape) =>
  'Custom · ' + designLabels.colour[colour] + ' ' + designLabels.shape[shape].toLowerCase();
const channels = ['Instagram', 'Facebook', 'WhatsApp', 'Search engine', 'Other website', 'Direct / unknown'];
export function visitOrigin(headers, trusted) {
  if (!trusted) return { country: 'Local test', place: 'Local test' };
  const country = String(headers['x-vercel-ip-country'] || '').toUpperCase();
  const region = String(headers['x-vercel-ip-country-region'] || '').toUpperCase();
  const name = /^[A-Z]{2}$/.test(country)
    ? new Intl.DisplayNames('en', { type: 'region', fallback: 'none' }).of(country)
    : null;
  if (!name) return { country: 'Unknown', place: 'Unknown' };
  let city = '';
  try {
    city = decodeURIComponent(String(headers['x-vercel-ip-city'] || '').replaceAll('+', ' '));
  } catch {}
  const spot =
    country === 'LR' && Object.hasOwn(counties, region)
      ? counties[region]
      : /^[\p{L} .’-]{2,48}$/u.test(city)
        ? city
        : /^[A-Z0-9]{1,3}$/.test(region)
          ? region
          : '';
  return { country: name, place: spot ? spot + ', ' + name : name };
}
function add(list, label, value = 1, max = 350) {
  if (!label) return;
  const item = list.find((row) => row.label === label);
  if (item) item.count += value;
  else if (list.length < max) list.push({ label, count: value });
}
function merge(target, source) {
  for (const item of source || []) add(target, item.label, item.count);
}
function sorted(list) {
  return list.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}
function dayMetrics(date) {
  return {
    date,
    people: [],
    sessions: [],
    places: [],
    countries: [],
    sources: [],
    searches: [],
    misses: [],
    looks: [],
    hearts: [],
    filters: [],
    opened: 0,
    bookingStarts: 0,
    pages: 0,
    searchCount: 0,
  };
}
// Consent-only public events. Aggregate counts by studio day. Do not store IP, referrer URLs, GPS or customer IDs.
export async function recordEvent(tx, input, headers, trusted, now, secret) {
  check(
    input.consent === true &&
      typeof input.browser === 'string' &&
      /^[a-f0-9]{32}$/.test(input.browser) &&
      typeof input.session === 'string' &&
      /^[a-f0-9]{32}$/.test(input.session),
    'This visit is not counted.',
  );
  const cfg = await tx.cfg(),
    day = clockAt(cfg.studio.timeZone, now).day;
  const row = (await tx.record('metrics', day)) || dayMetrics(day);
  const digest = (id) =>
    createHmac('sha256', secret)
      .update('metrics:' + id)
      .digest('hex')
      .slice(0, 24);
  const session = digest(input.session),
    person = digest(input.browser);
  if (!row.people.includes(person) && row.people.length < 20000) row.people.push(person);
  if (!row.sessions.includes(session) && row.sessions.length < 24000) {
    row.sessions.push(session);
    const origin = visitOrigin(headers, trusted);
    add(row.places, origin.place);
    add(row.countries, origin.country);
    add(row.sources, channels.includes(input.channel) ? input.channel : channels.at(-1));
  }
  const gallery = cfg.gallery.filter((g) => cfg.showSamples !== false || !g.sample);
  const services = cfg.services.filter((s) => s.active);
  switch (input.action) {
    case 'page':
      row.pages++;
      break;
    case 'designer':
      row.opened++;
      break;
    case 'booking':
      row.bookingStarts++;
      break;
    case 'view':
    case 'save': {
      const g = gallery.find((g) => g.id === input.id);
      if (g) add(input.action === 'view' ? row.looks : row.hearts, g.name);
      break;
    }
    case 'custom-save': {
      if (
        typeof input.colour === 'string' &&
        typeof input.shape === 'string' &&
        Object.hasOwn(designLabels.colour, input.colour) &&
        Object.hasOwn(designLabels.shape, input.shape)
      )
        add(row.hearts, customLabel(input.colour, input.shape));
      break;
    }
    case 'filter': {
      if (gallery.some((g) => g.style === input.value || g.shape === input.value))
        add(row.filters, input.value);
      break;
    }
    case 'search': {
      const phrase = searchPhrase(input.value, { gallery, services });
      row.searchCount++;
      if (phrase) {
        add(row.searches, phrase);
        const q = salonQuery(phrase);
        if (
          !services.some((s) => serviceMatches(s, q)) &&
          !gallery.some((g) =>
            designMatches(
              g,
              services.find((s) => s.id === g.service),
              q,
            ),
          )
        )
          add(row.misses, phrase);
      }
      break;
    }
    default:
      check(false, 'Unsupported event.');
  }
  await tx.expire(now);
  await tx.put('metrics', day, row, '', now + 90 * dayMs);
}
export async function studioInsights(store, span, now) {
  const range = [7, 30, 90].includes(Number(span)) ? Number(span) : 30;
  const cfg = await store.cfg(),
    zone = cfg.studio.timeZone;
  const today = clockAt(zone, now).day,
    since = plusDays(today, 1 - range);
  const dateOf = (t) => clockAt(zone, t).day;
  const inRange = (t) => Number.isFinite(t) && dateOf(t) >= since && dateOf(t) <= today;
  const visits = await store.visits(),
    requests = await store.records('requests');
  const metrics = (await store.records('metrics')).filter((row) => row.date >= since && row.date <= today);
  const membership = await store.membershipSince(instantAt(zone, since, 0));
  const stats = {
    since,
    today,
    range,
    membership,
    visitors: new Set(metrics.flatMap((m) => m.people)).size,
    sessions: 0,
    pages: 0,
    opened: 0,
    bookingStarts: 0,
    searchCount: 0,
    bookings: 0,
    completed: 0,
    cancelled: 0,
    requests: 0,
    missing: 0,
    repeat: 0,
    clients: 0,
    redeemed: 0,
    revenue: [],
    bookedValue: [],
    trend: [],
    services: [],
    rankings: [],
    counties: [],
    motives: [],
    occasions: [],
    choices: [],
    places: [],
    countries: [],
    sources: [],
    searches: [],
    misses: [],
    filters: [],
  };
  const traffic = ['places', 'countries', 'sources', 'searches', 'misses', 'filters'];
  const rank = new Map(),
    serviceRank = new Map();
  const line = (map, label) => {
    if (!map.has(label))
      map.set(label, {
        name: label,
        views: 0,
        saves: 0,
        requests: 0,
        bookings: 0,
        completed: 0,
        paid: 0,
        why: [],
      });
    return map.get(label);
  };
  for (let i = 0; i < range; i++) {
    const day = plusDays(since, i);
    stats.trend.push({
      day,
      sessions: metrics.find((m) => m.date === day)?.sessions.length || 0,
      bookings: 0,
    });
  }
  for (const row of metrics) {
    stats.sessions += row.sessions.length;
    for (const key of ['pages', 'opened', 'bookingStarts', 'searchCount']) stats[key] += row[key];
    for (const key of traffic) merge(stats[key], row[key]);
    for (const item of row.looks) line(rank, item.label).views += item.count;
    for (const item of row.hearts) line(rank, item.label).saves += item.count;
  }
  const keyOf = (v) =>
    v.design ? customLabel(v.design.colour, v.design.shape) : v.look || 'Own idea · ' + v.service;
  function preferences(v) {
    if (v.county) add(stats.counties, counties[v.county] || 'Outside Liberia');
    add(stats.motives, v.reason);
    add(stats.occasions, v.occasion);
    if (v.design)
      for (const group of designGroups)
        if (v.design[group] !== 'plain') add(stats.choices, designLabels[group][v.design[group]]);
    const row = line(rank, keyOf(v));
    add(row.why, v.reason);
  }
  const people = new Set(),
    repeat = new Set(),
    completedClients = new Map();
  const clientId = (v) => v.customerId || v.phone;
  for (const v of visits)
    if (v.status === 'completed')
      completedClients.set(clientId(v), (completedClients.get(clientId(v)) || 0) + 1);
  for (const r of requests.filter((r) => inRange(r.created))) {
    stats.requests++;
    line(rank, keyOf(r)).requests++;
    line(serviceRank, r.service).requests++;
    preferences(r);
  }
  for (const v of visits) {
    const rows = () => [line(rank, keyOf(v)), line(serviceRank, v.service)];
    if (inRange(v.created)) {
      if (v.status === 'cancelled') {
        stats.cancelled++;
        continue;
      }
      stats.bookings++;
      stats.trend.find((d) => d.day === dateOf(v.created)).bookings++;
      for (const item of rows()) item.bookings++;
      if (v.price != null) add(stats.bookedValue, v.currency, v.price);
      if (!v.requestId) preferences(v);
    }
    if (v.status === 'completed' && inRange(v.completedAt)) {
      stats.completed++;
      people.add(clientId(v));
      if (completedClients.get(clientId(v)) > 1) repeat.add(clientId(v));
      if (v.reward) stats.redeemed++;
      for (const item of rows()) item.completed++;
      if (!v.payment) stats.missing++;
    }
    if (v.status === 'completed' && v.payment && inRange(v.payment.recordedAt)) {
      add(stats.revenue, v.currency, v.payment.amount);
      for (const item of rows()) item.paid++;
    }
  }
  stats.clients = people.size;
  stats.repeat = repeat.size;
  for (const list of [stats.revenue, stats.bookedValue])
    for (const row of list) row.count = rounded(row.count, row.label);
  for (const key of [...traffic, 'motives', 'occasions', 'counties', 'choices']) sorted(stats[key]);
  for (const [name, map] of [
    ['services', serviceRank],
    ['rankings', rank],
  ]) {
    stats[name] = [...map.values()].sort(
      (a, b) =>
        b.completed - a.completed || b.bookings - a.bookings || b.requests - a.requests || b.views - a.views,
    );
    for (const item of stats[name]) sorted(item.why);
  }
  return stats;
}
