import {
  checkedDesign,
  designEstimate,
  designName,
  validCounty,
  choiceFrom,
  designMotives,
  occasions,
  updatedDesigner,
  hasExtraPrices,
  validateAmount,
} from './designs.mjs';
import {
  check,
  availableSlots,
  instantAt,
  calendarBounds,
  validateWindows,
  validDay,
  minuteOf,
} from './calendar.mjs';
import { categoryNames } from './defaults.mjs';

export function clean(value, max, field = 'Text', required = false) {
  check(value == null || typeof value === 'string', field + ' must be text.');
  const text = (value || '').trim().replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  check(!required || text.length > 0, 'Enter ' + field.toLowerCase() + '.');
  check(text.length <= max, field + ' must be ' + max + ' characters or fewer.');
  return text;
}
export function validPhone(value, required) {
  let phone = clean(value, 28, 'WhatsApp number', required);
  if (!phone) return '';
  if (/^[\d\s().-]+$/.test(phone) && /^0?[578]\d{8}$/.test(phone.replace(/\D/g, '')))
    phone = '+231' + phone.replace(/\D/g, '').replace(/^0/, '');
  if (/^\+?231[\s()-]*0/.test(phone)) phone = phone.replace(/^(\+?231)[\s()-]*0/, '$1');
  check(
    /^\+?[\d\s().-]+$/.test(phone) && /^[1-9]\d{6,14}$/.test(phone.replace(/\D/g, '')),
    'Include the country code and 7 to 15 digits for WhatsApp.',
  );
  return '+' + phone.replace(/\D/g, '');
}
export function validEmail(value) {
  const email = clean(value, 200, 'Email');
  check(!email || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email), 'Enter a valid email address.');
  return email;
}
export function currencyPlaces(currency) {
  return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;
}
export function publicLink(value, key) {
  const label = { instagram: 'Instagram profile', facebook: 'Facebook page', siteUrl: 'website' }[key];
  const link = clean(value, 250, label);
  if (!link) return '';
  let url;
  try {
    url = new URL(link);
  } catch {
    check(false, 'Enter a complete https link for your ' + label + '.');
  }
  check(
    url.protocol === 'https:' && !url.username && !url.password,
    'Only public https links are supported.',
  );
  if (key === 'siteUrl') {
    check(
      url.pathname === '/' && !url.search && !url.hash,
      'Use only the website address, without a path or query.',
    );
    return url.origin;
  }
  const domain = key + '.com';
  check(
    (url.hostname === domain || url.hostname.endsWith('.' + domain)) &&
      !url.port &&
      /[^/]/.test(url.pathname) &&
      !/^\/(?:l\.php|sharer(?:\.php)?|login(?:\.php)?|dialog|logout)(?:\/|$)/i.test(url.pathname),
    'Enter a link to your ' + label + '.',
  );
  return url.href;
}
function saveStudio(data) {
  const result = { country: 'Liberia' };
  for (const [key, limit] of Object.entries({
    name: 48,
    artist: 70,
    bio: 1100,
    location: 180,
    area: 160,
    currency: 3,
    timeZone: 80,
  })) {
    result[key] = clean(data[key], limit, key, ['name', 'bio', 'currency', 'timeZone'].includes(key));
  }
  result.phone = validPhone(data.phone, false);
  result.email = validEmail(data.email);
  result.currency = result.currency.toUpperCase();
  check(
    /^[A-Z]{3}$/.test(result.currency) && Intl.supportedValuesOf('currency').includes(result.currency),
    'Choose a valid currency.',
  );
  try {
    new Intl.DateTimeFormat('en', { timeZone: result.timeZone });
  } catch {
    check(false, 'Choose a valid time zone.');
  }
  for (const key of ['instagram', 'facebook', 'siteUrl']) result[key] = publicLink(data[key], key);
  result.studio = data.studio === true;
  result.home = data.home === true;
  result.travel = data.travel;
  check(result.home || result.studio, 'Enable at least one visit type.');
  check(
    Number.isInteger(result.travel) && result.travel >= 0 && result.travel <= 180,
    'Enter 0 to 180 minutes for travel.',
  );
  return result;
}
function updatedService(raw, previous, currency, id, imageExists) {
  const { price, minutes, category } = raw;
  check(categoryNames.includes(category), 'Choose a service category.');
  check(Number.isInteger(minutes) && minutes >= 15 && minutes <= 480, 'Duration must be 15 to 480 minutes.');
  const factor = 10 ** currencyPlaces(currency);
  check(
    price === null ||
      (Number.isFinite(price) &&
        price >= 0 &&
        price <= 1e10 &&
        Math.abs(Math.round(price * factor) / factor - price) < 1e-8),
    'Use a non-negative amount in the selected currency or leave price blank.',
  );
  const image = raw.image || previous?.image || 'gel';
  check(imageExists(image), 'Choose a valid service image.');
  return {
    id: previous?.id || id,
    name: clean(raw.name, 60, 'Service name', true),
    description: clean(raw.description, 300, 'Description', true),
    category,
    minutes,
    price,
    active: raw.active === true,
    image,
  };
}
export function editConfiguration(current, body, appointments, id, imageExists, now = Date.now()) {
  check(
    body.revision === current.revision,
    'Studio details changed in another window. Refresh and try again.',
    409,
  );
  const config = structuredClone(current);
  const { data, section } = body;
  check(data && typeof data === 'object', 'Missing changes.');
  const { today } = calendarBounds(current, now);
  if (section === 'studio') {
    const next = saveStudio(data);
    next.artistPhoto = data.artistPhoto || current.studio.artistPhoto || 'artist';
    check(imageExists(next.artistPhoto), 'Choose a valid studio photo.');
    if (next.timeZone !== current.studio.timeZone) {
      check(
        !appointments.some((a) => a.status === 'confirmed' && a.startUtc > now),
        'Reschedule or cancel upcoming visits before changing the studio time zone.',
      );
    }
    if (next.currency !== current.studio.currency) {
      check(
        (!config.services.some((s) => s.price !== null) && !hasExtraPrices(config)) ||
          data.resetPrices === true,
        'Confirm that menu prices should be cleared for the new currency.',
      );
      for (const s of config.services) s.price = null;
      for (const group of Object.values(config.designer.options))
        for (const item of Object.values(group)) item.fee = 0;
    }
    config.studio = next;
  } else if (section === 'designer') {
    config.designer = updatedDesigner(data, config.studio.currency);
  } else if (section === 'service') {
    const i = config.services.findIndex((s) => s.id === data.id);
    check(!data.id || i !== -1, 'Service not found.', 404);
    const item = updatedService(data, config.services[i], config.studio.currency, id, imageExists);
    if (i === -1) config.services.push(item);
    else config.services[i] = item;
    check(
      config.services.some((s) => s.active),
      'Keep at least one service available.',
    );
  } else if (section === 'prices') {
    const factor = 10 ** currencyPlaces(config.studio.currency);
    for (const service of config.services) {
      const amount = data[service.id];
      check(
        amount === null ||
          (Number.isFinite(amount) &&
            amount >= 0 &&
            amount <= 1e10 &&
            Math.abs(Math.round(amount * factor) / factor - amount) < 1e-8),
        'Check the price for ' + service.name + '.',
      );
      service.price = amount;
    }
  } else if (section === 'weekly') {
    check(Array.isArray(data) && data.length === 7, 'Check the weekly schedule.');
    config.weekly = data.map(validateWindows);
  } else if (section === 'override') {
    check(validDay(data.day) && (data.day >= today || data.reset), 'Choose today or a future date.');
    if (data.reset) delete config.overrides[data.day];
    else config.overrides[data.day] = validateWindows(data.windows);
  } else if (section === 'samples') {
    config.showSamples = data.show === true;
  } else if (section === 'feature') {
    check(
      config.gallery.some((g) => g.id === data.id),
      'Design not found.',
      404,
    );
    config.features = config.features.filter((id) => id !== data.id);
    if (data.featured) config.features.unshift(data.id);
    config.features = config.features.slice(0, 4);
  } else if (section === 'look') {
    const i = config.gallery.findIndex((g) => g.id === data.id);
    check(!data.id || i !== -1, 'Design not found.', 404);
    if (data.remove) {
      check(i !== -1, 'Design not found.', 404);
      config.gallery.splice(i, 1);
      config.features = config.features.filter((id) => id !== data.id);
    } else {
      const prior = config.gallery[i];
      check(
        config.services.some((s) => s.id === data.service),
        'Choose a service for this design.',
      );
      check(imageExists(data.image), 'Choose a cover photo.');
      check(
        Array.isArray(data.stages) &&
          data.stages.length === 3 &&
          data.stages.every((x) => x === '' || imageExists(x)),
        'Check the process photos.',
      );
      const item = {
        id: prior?.id || id,
        name: clean(data.name, 60, 'Design name', true),
        service: data.service,
        style: clean(data.style, 36, 'Style', true),
        shape: clean(data.shape, 32, 'Shape'),
        tags: clean(data.tags, 160, 'Search keywords'),
        description: clean(data.description, 500, 'Description', true),
        tools: clean(data.tools, 260, 'Tools and materials'),
        image: data.image,
        position: data.image === prior?.image ? prior.position : 50,
        stages: data.stages,
        sample: [data.image, ...data.stages].some((k) => k && !k.startsWith('upload-')),
      };
      if (i === -1) config.gallery.unshift(item);
      else config.gallery[i] = item;
    }
  } else check(false, 'Unknown studio change.');
  config.revision++;
  return config;
}

export function makeVisit(config, appointments, input, id, now = Date.now()) {
  const { kind, day, time, serviceId, lookId } = input;
  const svc = config.services.find((s) => s.id === serviceId && s.active);
  check(svc, 'Choose an available service.');
  const look = config.gallery.find((g) => g.id === lookId && (config.showSamples !== false || !g.sample));
  check(!lookId || look, 'This design has changed. Choose another one.', 409);
  check(
    config.revision === input.revision,
    'The menu or hours have changed. Please check the details and choose your time again.',
    409,
  );
  const name = clean(input.name, 90, 'Full name', true);
  const phone = validPhone(input.phone, true);
  const address = kind === 'home' ? clean(input.address, 250, 'Home address', true) : '';
  check(kind !== 'home' || address.length >= 5, 'Include your street and area.');
  const email = validEmail(input.email);
  const design = input.design ? checkedDesign(config, input.design) : null;
  check(!design || (!lookId && design.serviceId === serviceId), 'Choose one design for this service.');
  const notes = clean(input.notes, 700, 'Requests');
  check(
    availableSlots(config, appointments, { kind, day, serviceId }, now).includes(time),
    'This time is no longer available. Please pick another slot.',
    409,
  );
  const travel = kind === 'home' ? config.studio.travel : 0;
  return {
    id,
    kind,
    day,
    time,
    startUtc: instantAt(config.studio.timeZone, day, minuteOf(time)),
    travel,
    zone: config.studio.timeZone,
    studioName: config.studio.name,
    serviceId,
    service: svc.name,
    minutes: svc.minutes,
    price: design ? designEstimate(config, design).total : svc.price,
    design,
    county: validCounty(input.county),
    reason: choiceFrom(designMotives, input.reason),
    occasion: choiceFrom(occasions, input.occasion),
    currency: config.studio.currency,
    look: design ? designName(design) : look?.name || '',
    lookId: look?.id || '',
    name,
    phone,
    email,
    address,
    notes,
    status: 'confirmed',
    created: now,
    version: 1,
  };
}
export function changeVisit(config, appointments, prior, input, token, now = Date.now()) {
  check(prior, 'Appointment not found.', 404);
  check(prior.version === input.version, 'This appointment changed. Refresh and try again.', 409);
  const updated = { ...prior, version: prior.version + 1 };
  if (input.action === 'payment') {
    check(prior.status === 'completed', 'Complete the appointment before recording a payment.');
    updated.payment =
      input.amount === null
        ? null
        : { amount: validateAmount(input.amount, prior.currency), recordedAt: now };
    return updated;
  }
  if (input.action === 'note') {
    updated.privateNote = clean(input.note, 1200, 'Private notes');
    return updated;
  }
  check(prior.status === 'confirmed', 'Only a confirmed appointment can be changed.', 409);
  if (input.action === 'complete') {
    updated.status = 'completed';
    updated.reviewKey = token;
    updated.completedAt = now;
    if (input.amount != null)
      updated.payment = { amount: validateAmount(input.amount, prior.currency), recordedAt: now };
  } else if (input.action === 'cancel') {
    updated.status = 'cancelled';
  } else if (input.action === 'reschedule') {
    const { day, time } = input;
    const slots = availableSlots(config, appointments, { kind: prior.kind, day, editing: prior }, now);
    check(slots.includes(time), 'This time is no longer available.', 409);
    updated.day = day;
    updated.time = time;
    updated.startUtc = instantAt(prior.zone, day, minuteOf(time));
  } else check(false, 'Choose an appointment action.');
  return updated;
}
export function createReview(visit, input, now = Date.now()) {
  check(
    visit && visit.status === 'completed' && visit.reviewKey === input.key,
    'This review link is unavailable.',
    404,
  );
  check(!visit.review, 'A review has already been received for this visit.', 409);
  check(Number.isInteger(input.rating) && input.rating >= 1 && input.rating <= 5, 'Choose 1 to 5 stars.');
  check(input.consent === true, 'Please confirm we may display your review.');
  return {
    ...visit,
    version: visit.version + 1,
    review: {
      name: clean(input.name, 48, 'Display name') || 'Anonymous',
      text: clean(input.text, 700, 'Review', true),
      rating: input.rating,
      created: now,
      visible: false,
    },
  };
}
export function publicData(config, appointments, now = Date.now()) {
  const reviews = appointments
    .filter((v) => v.status === 'completed' && v.review?.visible)
    .map((v) => ({ ...v.review, service: v.service }))
    .sort((a, b) => b.created - a.created);
  const gallery = config.gallery.filter((g) => config.showSamples !== false || !g.sample);
  const features = config.features.filter((id) => gallery.some((g) => g.id === id));
  return {
    studio: config.studio,
    designer: config.designer,
    revision: config.revision,
    services: config.services.filter((s) => s.active),
    gallery,
    features,
    reviews,
    ...calendarBounds(config, now),
  };
}
