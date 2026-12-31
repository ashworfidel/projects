// Each appointment holds a service snapshot. Availability is checked again when the client submits.
let booking,
  availabilityRequest = 0;
let receiptData;
function startBooking(serviceId = '', lookId = '', choices = {}) {
  const s = serviceFor(serviceId);
  const account = activeView === 'visitor' && !choices.guest && member;
  const visit = ['studio', 'home'].includes(choices.kind) && site.studio[choices.kind] ? choices.kind : '';
  if (activeView === 'visitor') eventCount('booking');
  booking = {
    key: randomKey(),
    step: s ? 2 : 1,
    serviceId: s?.id || '',
    kind: choices.quoteRequest?.quote?.kind || visit || (site.studio.studio ? 'studio' : 'home'),
    fromVisit: !!visit,
    day: '',
    time: '',
    start: site.today,
    details: account
      ? {
          ...account.profile,
          phone: choices.quoteRequest?.phone ?? account.profile.phone,
          county: choices.quoteRequest?.county ?? account.profile.county,
        }
      : choices.guest
        ? {
            name: choices.quoteRequest.name,
            phone: choices.quoteRequest.phone,
            county: choices.quoteRequest.county,
          }
        : {},
    member: !!account,
    guest: choices.guest,
    design: choices.design,
    quoted: choices.quoteRequest,
    image: '',
    lookId,
    revision: site.revision,
  };
  renderBooking();
}
function currentService() {
  if (booking.editing) {
    const a = booking.editing;
    return {
      name: a.service,
      minutes: a.minutes,
      price: a.price,
      image: serviceFor(a.serviceId, board.config)?.image || 'gel',
    };
  }
  const service = serviceFor(booking.serviceId);
  if (booking.quoted) return { ...service, price: booking.quoted.quote.amount };
  if (booking.design && service) return { ...service, price: designEstimate(site, booking.design).total };
  return service;
}
function bookingSummary() {
  const b = booking,
    s = currentService(),
    g = lookFor(b.lookId);
  if (!s)
    return `<div class="summary-blank">${pic('art', 'Floral nail art on a sheer base')}<p>Choose your treatment, then pick a time that suits you.</p></div>`;
  const info = b.editing || site.studio;
  return `<div class="chosen-service">
    ${b.design || b.quoted?.design ? drawnHand(b.design || b.quoted.design, true) : pic(g?.image || lookFor(b.quoted?.lookId)?.image || s.image, '', g?.position || 50)}
    <div><strong>${esc(s.name)}</strong><p>${duration(s.minutes)} · ${price(s.price, info.currency)}</p>
    ${b.design ? `<p>${esc(designName(b.design))}</p>` : b.quoted ? `<p>Studio quote · ${esc(b.quoted.look || refCode(b.quoted))}</p>` : g ? `<p>${esc(g.name)}</p>` : ''}</div>
    ${!b.editing && !b.design && !b.quoted ? '<button class="link" type="button" data-act="change-service">Change</button>' : ''}
  </div>
  <div class="visit-meta" id="visit-meta"></div>`;
}
function updateVisitMeta() {
  const { kind, day, time } = booking;
  const area = $('#visit-meta');
  if (!area) return;
  area.innerHTML = `<span>${icon(kind === 'studio' ? 'pin' : 'home', 17)} ${visitKind(kind)}</span>
    ${day ? `<span>${icon('calendar', 17)} ${dayLabel(day)}</span>` : ''}
    ${time ? `<span>${icon('time', 17)} ${timeLabel(time)}</span>` : ''}`;
}
function bookingServices() {
  return `<div class="choice-list">${categoryNames
    .map((c) => {
      const services = site.services.filter((s) => s.category === c);
      return services.length
        ? `<section><h3 class="eyebrow">${c}</h3>
      ${services
        .map(
          (s) => `<button type="button" class="choice" data-act="choose-service" data-id="${s.id}">
        ${pic(s.image)}<span><strong>${esc(s.name)}</strong><small>${duration(s.minutes)} · ${price(s.price)}</small></span>${icon('next', 17)}
      </button>`,
        )
        .join('')}</section>`
        : '';
    })
    .join('')}</div>`;
}
function bookingSchedule() {
  const b = booking,
    studio = b.editing ? board.config.studio : site.studio;
  const kinds = ['studio', 'home'].filter((k) => studio[k]);
  return `${
    !b.editing && !b.quoted?.quote?.kind && kinds.length > 1
      ? `<div class="kind-picker" role="group" aria-label="Appointment location">
    ${kinds.map((k) => `<button type="button" data-act="kind" data-kind="${k}" ${pressed(b.kind === k)}>${icon(k === 'studio' ? 'pin' : 'home', 18)} ${visitKind(k)}</button>`).join('')}</div>`
      : ''
  }
    ${b.quoted?.quote?.kind ? `<div class="quoted-place">${icon(b.kind === 'home' ? 'home' : 'pin', 18)}<strong>${visitKind(b.kind)}</strong><span>As quoted</span></div>` : ''}
    <p id="visit-location" class="hint"></p>
    <div id="schedule"></div>
    <div class="booking-bottom">${errorArea}
      ${!b.editing ? '<button type="button" class="link back-link" data-act="change-service">Back</button>' : ''}
      <button type="button" class="btn" id="schedule-next" data-act="confirm-time" disabled>${b.editing ? 'Reschedule' : 'Continue'} ${icon('right', 18)}</button>
    </div>`;
}
function bookingDetails() {
  const b = booking,
    d = b.details,
    s = currentService();
  return `<form id="client-details">
    ${portable ? '<p class="warning">Local preview. Use sample details only. This booking stays in this browser.</p>' : ''}
    ${
      !portable && !b.member && !b.quoted && activeView === 'visitor'
        ? `<div class="guest-option">
        <span>Booking as a guest<small>Sign in only if you want to save your details.</small></span>
        <button type="button" class="link" data-act="booking-account">${icon('user', 16)} Sign in or create account</button>
       </div>`
        : ''
    }
    <div class="fields">
      <label class="field full">Full name<input name="name" autocomplete="name" required maxlength="90" placeholder="Your name" value="${esc(d.name)}"></label>
      <label class="field full">WhatsApp number<input name="phone" autocomplete="tel" type="tel" required maxlength="28" inputmode="tel" placeholder="+231" value="${esc(d.phone)}"><small>Use a local Liberian number or include your country code.</small></label>
      ${b.kind === 'home' ? `<label class="field full">Home address<textarea name="address" required autocomplete="street-address" rows="2" minlength="5" maxlength="250" placeholder="Street, building and area">${esc(d.address)}</textarea></label>` : ''}
      <label class="field full"><span>Email <span class="optional">(optional)</span></span><input name="email" type="email" autocomplete="email" maxlength="200" value="${esc(d.email)}" placeholder="Email address"></label>
      ${countyInput(d.county, 'full')}
      ${b.member ? `<label class="check full"><input type="checkbox" name="rememberContact" ${d.rememberContact ? 'checked' : ''}> Save this WhatsApp number and county to my profile</label>` : ''}
      ${!portable && !b.member && activeView === 'visitor' ? `<label class="check full review-memory"><input name="rememberGuest" type="checkbox" ${d.rememberGuest ? 'checked' : ''}><span>Remember this visit for reviews on this device<small>Only on a personal device. Anyone using this browser can rate the visit for up to 120 days.</small></span></label>` : ''}
      ${b.quoted ? '' : imagePicker('reference', b.image)}
      <label class="field full"><span>Requests <span class="optional">(optional)</span></span><textarea name="notes" rows="2" maxlength="700" placeholder="Shape, colours, removal or anything else to know">${esc(d.notes)}</textarea></label>
      ${b.quoted ? '' : preferenceInputs(d)}
      ${b.member && member?.loyalty.available && s.price > 0 ? `<label class="check redeem full"><input name="redeem" type="checkbox" ${d.redeem ? 'checked' : ''}><span>Use my ${member.loyalty.percent}% reward · Pay ${price(discounted(s.price, member.loyalty.percent, site.studio.currency))}</span></label>` : ''}
    </div>
    <div class="booking-terms">
      ${s.price != null ? `<div class="between live-total"><strong>Total</strong><strong id="booking-total">${price(s.price)}</strong></div>` : ''}
      ${s.price == null ? '<p>The studio will agree the price with you before your visit.</p>' : ''}
      <p>By booking, you agree the studio may use your details to manage your appointment and contact you on WhatsApp.</p>
    </div>
    <div class="booking-bottom">${errorArea}
      <button type="button" class="link back-link" data-act="change-time">Back</button>
      <button type="submit" class="btn">Confirm booking ${icon('check', 18)}</button>
    </div>
  </form>`;
}
function renderBooking(message = '') {
  const b = booking;
  const title = b.editing
    ? 'Move appointment'
    : ['Choose a service', 'Date &amp; time', 'Your details'][b.step - 1];
  const content = b.step === 1 ? bookingServices() : b.step === 2 ? bookingSchedule() : bookingDetails();
  openModal(
    'booking-panel',
    `${closeButton()}<div class="booking-layout">
    <aside class="booking-side">
      <div class="eyebrow">${b.editing ? 'Reschedule' : 'Your appointment'}</div>
      ${bookingSummary()}
      <div class="side-footer">${emblem()}<span>${esc(site.studio.name)}</span></div>
    </aside>
    <div class="booking-main">
      ${!b.editing ? `<div class="progress" aria-label="Step ${b.step} of 3">${[1, 2, 3].map((n) => `<i class="${b.step >= n ? 'reached' : ''}"></i>`).join('')} Step ${b.step} of 3</div>` : '<p class="eyebrow">Studio calendar</p>'}
      <h2 id="modal-title">${title}</h2>
      ${b.fromVisit && b.step === 1 ? `<div class="quoted-place">${icon(b.kind === 'home' ? 'home' : 'pin', 18)}<strong>${visitKind(b.kind)}</strong></div>` : ''}
      ${message ? `<p class="warning">${esc(message)}</p>` : ''}
      ${content}
    </div>
  </div>`,
  );
  updateVisitMeta();
  if (b.step === 2) loadSlots();
  if (b.step === 3) {
    const form = $('#client-details');
    form.onsubmit = (event) => submitTask(event, submitBooking);
    listenReference(form, b);
    if (form.elements.redeem) {
      const update = () => {
        const initial = currentService().price;
        $('#booking-total').textContent = price(
          form.elements.redeem.checked
            ? discounted(initial, member.loyalty.percent, site.studio.currency)
            : initial,
        );
      };
      form.elements.redeem.onchange = update;
      update();
    }
  }
}
function weekLength() {
  return innerWidth < 375 ? 5 : 7;
}
async function loadSlots() {
  const b = booking;
  const cfg = b.editing ? board.config : site;
  const range = b.editing ? board : site;
  const size = weekLength(),
    generation = ++availabilityRequest;
  const target = $('#schedule');
  if (!target) return;
  const address =
    b.kind === 'home'
      ? cfg.studio.area
        ? 'Service area · ' + cfg.studio.area
        : 'Enter your address at the next step.'
      : cfg.studio.location || 'Studio address shared before your visit.';
  $('#visit-location').textContent = b.editing
    ? 'Original visit · ' + dayLabel(b.editing.day) + ' at ' + timeLabel(b.editing.time)
    : address;
  if (b.start < range.today || b.start > range.until) b.start = range.today;
  target.innerHTML = '<p class="muted slot-loader" role="status">Checking the calendar…</p>';
  $('#schedule-next').disabled = true;
  const params = new URLSearchParams({
    start: b.start,
    count: String(size),
    serviceId: b.serviceId,
    kind: b.kind,
  });
  if (b.editing) params.set('id', b.editing.id);
  try {
    const response = await request((b.editing ? '/admin/slots?' : '/slots?') + params);
    if (!target.isConnected || generation !== availabilityRequest) return;
    const { days, today, until } = response;
    range.today = today;
    range.until = until;
    if (!Object.keys(days).length && b.start !== today) {
      b.start = today;
      return loadSlots();
    }
    b.slots = days;
    if (!days[b.day]?.length) {
      b.day = Object.keys(days).find((d) => days[d].length) || '';
      b.time = '';
    }
    if (b.day && !days[b.day].includes(b.time)) b.time = '';
    paintSchedule();
  } catch (error) {
    if (!target.isConnected || generation !== availabilityRequest) return;
    target.innerHTML = `<p class="error-area" role="alert">${esc(error.message)}</p><button type="button" data-act="retry-times" class="underlink">Try again</button>`;
  }
}
function paintSchedule() {
  const b = booking,
    days = Object.keys(b.slots),
    range = b.editing ? board : site;
  const last = days.at(-1),
    now = range.today;
  const options = { month: 'long', year: 'numeric' };
  // A week can cross into another month or year. Match the selected appointment.
  const caption = dayLabel(b.day || days[0], options);
  const times = b.slots[b.day] || [];
  const zone = b.editing ? board.config.studio.timeZone : site.studio.timeZone;
  const disabledPrev = b.start <= now ? 'disabled' : '',
    disabledNext = last >= range.until ? 'disabled' : '';
  $('#schedule').innerHTML = `<div class="between schedule-nav">
    <label class="pick-date" title="Jump to date">${caption} ${icon('calendar', 17)}
      <input type="date" id="jump-date" aria-label="Jump to date" value="${b.day || b.start}" min="${now}" max="${range.until}">
    </label>
    <div class="line">${roundButton('prev-week', 'previous', 'Previous dates', disabledPrev)}${roundButton('next-week', 'next', 'Next dates', disabledNext)}</div>
  </div>
  <div class="day-choices" style="--days:${weekLength()}" role="group" aria-label="Available dates">
    ${days
      .map(
        (
          d,
        ) => `<button type="button" data-act="choose-day" data-day="${d}" ${pressed(b.day === d)} ${b.slots[d].length ? '' : 'disabled'}>
      <small>${dayLabel(d, { weekday: 'short' })}</small><strong>${Number(d.slice(-2))}</strong><small>${dayLabel(d, { month: 'short' })}</small><span class="sr"> ${d.slice(0, 4)}${b.slots[d].length ? '' : ', unavailable'}</span></button>`,
      )
      .join('')}
  </div>
  <div class="time-heading"><strong>Available times</strong><span>${esc(zoneLabel(zone))}</span></div>
  <div class="time-choices" role="group" aria-label="Appointment start">
    ${times.map((t) => `<button type="button" data-act="choose-slot" data-time="${t}" ${pressed(b.time === t)}>${timeLabel(t)}</button>`).join('')}
  </div>
  ${times.length ? '' : `<div class="empty"><p>No openings for this service on these days.</p>${disabledNext ? '' : '<button type="button" class="underlink" data-act="next-week">Check later dates</button>'}</div>`}`;
  $('#jump-date').onchange = (e) => {
    const date = e.target.value;
    if (validDay(date) && date >= now && date <= range.until) {
      b.day = b.start = date;
      b.time = '';
      loadSlots();
    }
  };
  $('#schedule-next').disabled = !b.time;
  updateVisitMeta();
}
function moveWeek(direction) {
  const b = booking,
    range = b.editing ? board : site;
  const start = plusDays(b.start, direction * weekLength());
  b.start = start < range.today ? range.today : start > range.until ? range.until : start;
  b.day = b.time = '';
  loadSlots();
}
function storeDetails() {
  const form = $('#client-details');
  if (form) booking.details = { ...Object.fromEntries(new FormData(form)) };
}
function saveBookingAccount() {
  const b = booking;
  const form = $('#client-details');
  if (!form || form.hasAttribute('aria-busy') || $('button[type="submit"]', form).disabled) return;
  storeDetails();
  const resume = () => {
    if (booking !== b || activeView !== 'visitor') return;
    if (member) {
      b.member = true;
      for (const key of ['name', 'phone', 'email', 'county']) b.details[key] ||= member.profile[key];
    }
    renderBooking();
  };
  signIn('login', resume, 'Save your visit to My account. Your appointment choices will stay here.', {
    name: b.details.name,
    email: b.details.email,
    back: resume,
  });
}
actionMap['booking-account'] = saveBookingAccount;
async function submitBooking(data, form) {
  const b = booking;
  storeDetails();
  const payload = {
    key: b.key,
    revision: b.revision,
    serviceId: b.serviceId,
    kind: b.kind,
    lookId: b.lookId,
    day: b.day,
    time: b.time,
    ...data,
    design: b.design,
    member: b.member,
    redeem: !!data.redeem,
    rememberContact: !!data.rememberContact,
    rememberGuest: activeView === 'visitor' && !b.member && !!data.rememberGuest,
    image: b.image,
    requestId: b.quoted?.id,
    requestVersion: b.quoted?.version,
    guestRequestKey: b.guest?.key,
  };
  try {
    const receipt = await request('/book', payload);
    if (booking !== b) return;
    if (b.guest) history.replaceState(null, '', receiptURL(b.key));
    showReceipt({ ...receipt, accessKey: b.key, reviewAccess: b.member || payload.rememberGuest });
    if (b.member) syncMember().catch(() => {});
  } catch (err) {
    if (err.status === 401 && b.member && !b.quoted) {
      b.member = false;
      renderBooking('Your session ended. Sign in again to save this visit or continue as a guest.');
      return;
    }
    if (err.status !== 409) throw err;
    site = await request('/site');
    renderSiteContent();
    b.revision = site.revision;
    if (b.guest) {
      await openGuestThread(b.guest.key);
      toast(err.message);
      return;
    }
    if (b.member) await syncMember();
    if (
      b.quoted &&
      (!serviceFor(b.serviceId) ||
        serviceFor(b.serviceId)?.minutes !== b.quoted.quote.minutes ||
        site.studio.currency !== b.quoted.quote.currency ||
        (b.quoted.quote.kind && !site.studio[b.quoted.quote.kind]) ||
        !member?.requests.find(
          (r) => r.id === b.quoted.id && r.version === b.quoted.version && r.status === 'quoted',
        ))
    ) {
      await openAccount('requests');
      toast(err.message);
      return;
    }
    if (b.design) {
      const valid = defaultDesign(site, b.design);
      if (Object.keys(valid).some((k) => valid[k] !== b.design[k])) {
        loadDesign(valid);
        toast('Your set needs a new option. Please check the design.');
        return;
      }
    }
    b.time = '';
    b.step = serviceFor(b.serviceId) ? 2 : 1;
    if (!site.studio[b.kind]) b.kind = site.studio.studio ? 'studio' : 'home';
    if (b.lookId && !lookFor(b.lookId)) b.lookId = '';
    renderBooking(err.message);
  }
}
async function viewReceipt(key) {
  try {
    const r = await request('/confirmation', { key });
    showReceipt({ ...r, accessKey: key }, true);
  } catch (err) {
    openModal(
      'compact prose',
      `${closeButton()}<h2 id="modal-title">Booking unavailable</h2>
      <p>${esc(err.message)} You can ask the studio to check your booking reference.</p>
      <button type="button" class="btn" data-act="close">Done</button>`,
    );
  }
}
function showReceipt(r, reopened = false) {
  receiptData = r;
  const s = site.studio;
  const ref = r.id.slice(0, 8).toUpperCase();
  const venue =
    r.kind === 'studio'
      ? s.location || 'Studio address shared before your visit.'
      : 'At the address you provided';
  const what = whatsLink(
    s.phone,
    'Hello ' +
      s.name +
      ', my appointment reference is ' +
      ref +
      ' for ' +
      dayLabel(r.day) +
      ' at ' +
      timeLabel(r.time) +
      '.',
  );
  const active = r.status === 'confirmed',
    complete = r.status === 'completed';
  const heading = complete
    ? 'Visit complete'
    : !active
      ? 'Booking cancelled'
      : portable
        ? 'Preview saved'
        : reopened
          ? 'Your appointment'
          : 'You’re booked.';
  const message = complete
    ? r.reviewed
      ? 'Thank you for sharing your review.'
      : 'Your visit is complete. You can now rate the service and share your experience.'
    : !active
      ? 'This time is no longer reserved. Book another appointment whenever you’re ready.'
      : portable
        ? 'This example is saved only in this browser. No appointment was sent to a salon.'
        : reopened
          ? 'Here are the current details for this booking.'
          : r.reviewAccess
            ? 'Your appointment is confirmed. After your service, choose Leave a review on the website to find this visit. Keep your private link for updates.'
            : 'Your appointment is confirmed. Keep this private link to check for changes and review your visit afterwards.';
  openModal(
    'compact receipt',
    `${closeButton()}<div class="receipt-brand"><span class="confirmation-icon">${icon(complete ? 'heart' : active ? 'check' : 'x', 32)}</span><span>${esc(r.studioName || s.name)}</span></div>
    <h2 id="modal-title">${heading}</h2>
    <p>${message}</p>
    ${r.design ? drawnHand(r.design, true) : ''}
    <div class="receipt-lines">
      ${r.reward ? `<div>${icon('gift', 17)} ${r.reward.percent}% reward applied</div>` : ''}
      <div><strong>${esc(r.service)}</strong>${r.look ? '<span>' + esc(r.look) + '</span>' : ''}</div>
      <div>${icon('calendar', 19)} <span>${dayLabel(r.day)} · ${timeLabel(r.time)}<small>${esc(zoneLabel(r.zone))} · ${duration(r.minutes)}</small></span></div>
      <div>${icon(r.kind === 'home' ? 'home' : 'pin', 19)} <span>${visitKind(r.kind)}<small>${esc(venue)}</small></span></div>
      <div class="between"><span>Service price</span><strong>${price(r.price, r.currency)}</strong></div>
      <div class="between"><span>Booking reference</span><strong>${ref}</strong></div>
    </div>
    ${active ? `<button class="copy-confirmation" type="button" data-act="copy" data-value="${esc(receiptURL(r.accessKey))}">${icon('copy', 17)} Copy private booking link</button>` : ''}
    <div class="buttons">
      ${
        active
          ? `<button type="button" data-act="calendar-file" class="btn">${icon('calendar', 18)} Add to calendar</button>`
          : complete && r.reviewKey
            ? `<button class="btn" type="button" data-act="receipt-review" data-key="${esc(r.reviewKey)}">Rate your visit ${icon('star', 17)}</button>`
            : !complete
              ? '<button class="btn" type="button" data-act="book">Book again</button>'
              : ''
      }
      <button type="button" class="btn ghost" data-act="close">Done</button>
    </div>
    ${s.phone ? external(what, icon('whatsapp', 18) + ' Message the studio', 'underlink') : ''}`,
  );
  booking = null;
  if (activeView === 'owner') refreshOwner().catch((err) => toast(err.message));
}
function saveCalendar() {
  const v = receiptData;
  const stamp = (ts) => new Date(ts).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const safe = (value) =>
    String(value)
      .replace(/\\/g, '\\\\')
      .replace(/\r?\n/g, '\\n')
      .replace(/([,;])/g, '\\$1');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Independent Nail Studio//Appointments//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    'UID:' + v.id + '@nail-studio.local',
    'DTSTAMP:' + stamp(Date.now()),
    'DTSTART:' + stamp(v.startUtc),
    'DTEND:' + stamp(v.startUtc + v.minutes * 60000),
    'SUMMARY:' + safe(v.service + ' · ' + v.studioName),
    ...(!portable ? ['URL:' + (v.accessKey ? receiptURL(v.accessKey) : location.origin + '/#account')] : []),
    'LOCATION:' + safe(v.kind === 'home' ? 'Home visit' : site.studio.location || 'Studio'),
    'DESCRIPTION:' + safe('Booking ' + v.id.slice(0, 8).toUpperCase() + (v.look ? ' • ' + v.look : '')),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ];
  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'nail-appointment.ics';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function reschedule(v) {
  booking = {
    editing: v,
    step: 2,
    serviceId: v.serviceId,
    lookId: v.lookId,
    kind: v.kind,
    day: '',
    time: '',
    start: v.day >= board.today && v.day <= board.until ? v.day : board.today,
  };
  renderBooking();
}
Object.assign(actionMap, {
  book: (el) => startBooking(el.dataset.id, el.dataset.look),
  'visit-book': (el, event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    startBooking('', '', { kind: el.dataset.kind });
  },
  'choose-service': (el) => {
    const b = booking;
    if (b.serviceId !== el.dataset.id) b.time = '';
    b.serviceId = el.dataset.id;
    if (b.lookId && serviceFor(lookFor(b.lookId)?.service) && lookFor(b.lookId)?.service !== b.serviceId)
      b.lookId = '';
    b.step = 2;
    renderBooking();
  },
  'change-service': () => {
    if (booking.quoted) return requestDetail(booking.quoted.id, false, booking.guest);
    if (booking.design) return loadDesign(booking.design);
    storeDetails();
    booking.step = 1;
    renderBooking();
  },
  'change-time': () => {
    storeDetails();
    booking.step = 2;
    renderBooking();
  },
  kind: (el) => {
    if (booking.quoted?.quote?.kind || el.dataset.kind === booking.kind) return;
    booking.kind = el.dataset.kind;
    booking.time = '';
    for (const option of $$('.kind-picker button'))
      option.setAttribute('aria-pressed', String(option === el));
    updateVisitMeta();
    loadSlots();
  },
  'choose-day': (el) => {
    booking.day = el.dataset.day;
    booking.time = '';
    paintSchedule();
    $('.day-choices button[aria-pressed=true]')?.focus({ preventScroll: true });
  },
  'choose-slot': (el) => {
    booking.time = el.dataset.time;
    for (const option of $$('.time-choices button'))
      option.setAttribute('aria-pressed', String(option === el));
    $('#schedule-next').disabled = false;
    updateVisitMeta();
  },
  'retry-times': loadSlots,
  'next-week': () => moveWeek(1),
  'prev-week': () => moveWeek(-1),
  'confirm-time': async (el) => {
    const b = booking;
    if (!b.time || b.checkingAccount) return;
    if (b.editing) {
      el.disabled = true;
      try {
        await visitAction(b.editing, 'reschedule', { day: b.day, time: b.time });
        closeModal();
        toast('Appointment moved. Let the client know.');
      } catch (err) {
        if (modal.open) {
          showError(modal, err.message);
          b.time = '';
          await loadSlots();
        }
      }
      return;
    }
    let message = '';
    if (activeView === 'visitor' && !portable && !b.member && !b.guest && !b.detailsOpened) {
      el.disabled = true;
      const label = el.innerHTML;
      b.checkingAccount = true;
      el.textContent = 'Checking account…';
      const checked = await initialAccountCheck;
      b.checkingAccount = false;
      el.innerHTML = label;
      el.disabled = !b.time;
      if (!el.isConnected || !modal.open || b !== booking || !b.time || b.step !== 2) return;
      if (member) {
        b.member = true;
        b.details = { ...member.profile };
      } else if (!checked) {
        message =
          'We couldn’t check your account. You can book as a guest, or reload the site to try signing in again.';
      }
    }
    b.detailsOpened = true;
    b.step = 3;
    renderBooking(message);
  },
  'calendar-file': saveCalendar,
  'receipt-review': (el) => reviewForm(el.dataset.key),
});

// Only a completed visit can create a one-use invitation. Private booking details stay off this form.
function reviewChoices(list, guest = false) {
  if (!list.length) return '';
  const ready = list.filter((v) => v.reviewKey && !v.reviewed && v.status === 'completed');
  const pending = list.filter((v) => v.status === 'confirmed');
  const reviewed = list.filter((v) => v.reviewed);
  const rows = [...ready, ...pending.slice(0, 2), ...reviewed.slice(0, 2)];
  if (!rows.length) return '';
  return `<section class="review-choices"><h3>${guest ? 'Saved on this device' : 'Your appointments'}</h3>
   ${rows
     .map(
       (v) => `<div class="review-appointment">
     <div><strong>${esc(v.service)}</strong><small>${dayLabel(v.day)} · ${timeLabel(v.time)}</small></div>
     ${v.reviewKey && !v.reviewed ? `<button type="button" class="btn small" data-act="receipt-review" data-key="${esc(v.reviewKey)}">${icon('star', 15)} Rate visit</button>` : `<span class="review-done">${v.reviewed ? icon('check', 16) + ' Review submitted' : 'After your visit'}</span>`}
   </div>`,
     )
     .join('')}
   ${pending.length ? '<p class="hint">You can rate your appointment once the studio marks it complete.</p>' : ''}
  </section>`;
}
async function openReviewCenter() {
  let device = { visits: [] };
  if (!portable) {
    const [, saved] = await Promise.all([syncMember(), request('/review/visits')]);
    if (activeView !== 'visitor') return;
    device = saved;
  }
  const s = site.studio;
  const mine = reviewChoices(member?.visits || []);
  const guest = reviewChoices(device.visits, true);
  openModal(
    'compact review-center',
    `${closeButton()}<p class="eyebrow">Client reviews</p><h2 id="modal-title">Review your <em>visit</em></h2>
    <p>Choose a completed appointment to share your experience. Each visit can be reviewed once.</p>
    ${mine}
    ${guest}
    ${device.canForget ? `<button type="button" class="link" data-act="forget-guest-reviews">${icon('trash', 15)} Forget visits on this device</button>` : ''}
    ${portable ? '' : member ? `${!mine ? '<p class="hint">There are no visits linked to your account yet. You can also use the private link from your confirmation.</p>' : ''}<button type="button" class="link" data-act="view-bookings">${icon('calendar', 16)} My bookings</button>` : `<button type="button" class="btn ${guest ? 'ghost small' : ''}" data-act="review-sign-in">${icon('user', 17)} Sign in to find my visits</button>`}
    <section class="review-by-link">
      <h3>Have a private link?</h3>
      <p class="hint">Use the booking link from your confirmation or a review link sent by the studio.</p>
      <form id="find-review" class="stack">
        <label class="field">Booking or review link<input type="text" name="invitation" maxlength="512" required autocomplete="off" placeholder="Paste your private link"></label>
        ${errorArea}<button type="submit" class="btn ghost">Open review form ${icon('right', 17)}</button>
      </form>
      ${s.phone ? external(whatsLink(s.phone, 'Hi, could you send me the review link for my visit?'), icon('whatsapp', 18) + ' Ask for my review link', 'link') : '<p class="hint">Lost your link? Ask the studio for a private review invitation.</p>'}
    </section>`,
  );
  $('#find-review').onsubmit = (e) =>
    submitTask(e, async ({ invitation }) => {
      const value = invitation.trim();
      if (!portable && /^https?:/i.test(value)) {
        let origin = '';
        try {
          origin = new URL(value).origin;
        } catch {}
        check(origin === location.origin, 'Open this link on the studio website that issued it.');
      }
      if (value.includes('#visit/')) {
        const info = await request('/confirmation', { key: value.split('#visit/').pop() });
        if (info.reviewed) return reviewThanks(true);
        check(info.reviewKey, 'The studio can accept a review once your appointment is marked complete.');
        return reviewForm(info.reviewKey);
      }
      const key = value.split('#review/').pop();
      check(
        /^[a-zA-Z0-9_-]{43}$/.test(key),
        'Use your full booking or review link. The short booking reference alone cannot open a review.',
      );
      return reviewForm(key);
    });
}
Object.assign(actionMap, {
  'review-help': openReviewCenter,
  'review-sign-in': () =>
    signIn(
      'login',
      openReviewCenter,
      'Sign in to choose a completed appointment. No invitation link is needed.',
    ),
  'view-bookings': () => openAccount('visits'),
  'forget-guest-reviews': async () => {
    if (
      !(await ask(
        'Forget saved visits?',
        'This removes review access from this browser. Keep your private links. Your bookings and reviews will stay with the studio.',
        'Forget visits',
      ))
    )
      return;
    await request('/review/forget', {});
    await openReviewCenter();
    toast('Saved visits removed from this device');
  },
});
async function reviewForm(key) {
  let info;
  try {
    info = await request('/review/info', { key });
  } catch (err) {
    openModal(
      'compact prose',
      `${closeButton()}<h2 id="modal-title">Review link unavailable</h2><p>${esc(err.message)} Contact the studio for the link to your completed visit.</p><button type="button" class="btn" data-act="close">Done</button>`,
    );
    return;
  }
  if (info.used) return reviewThanks(true);
  openModal(
    'compact review-panel',
    `${closeButton()}<p class="eyebrow">${esc(info.service)}</p>
    <h2 id="modal-title">How was your <em>visit?</em></h2>
    <form class="stack" id="review-form">
      <fieldset class="rating-picker"><legend>Rate your experience</legend>
        <div class="rating-buttons">${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" value="${n}" name="rating" required aria-label="${n} ${n === 1 ? 'star' : 'stars'}">${icon('star', 32)}</label>`).join('')}</div>
      </fieldset>
      <label class="field"><span>Public display name <span class="optional">(optional)</span></span><input type="text" name="name" maxlength="48" placeholder="Anonymous" autocomplete="off"></label>
      <label class="field">Your review<textarea rows="4" required name="text" maxlength="700" placeholder="What did you think of your nails and your visit?"></textarea></label>
      <label class="check"><input type="checkbox" name="consent" required> I’m happy for the studio to publish this rating, review, service and display name.</label>
      ${errorArea}<button type="submit" class="btn">Send review ${icon('right', 18)}</button>
    </form>`,
  );
  for (const el of $$('.rating-buttons input'))
    el.onchange = () => {
      $$('.rating-buttons label').forEach((item, i) => item.classList.toggle('filled', i < Number(el.value)));
    };
  $('#review-form').onsubmit = (e) =>
    submitTask(e, async (values) => {
      await request('/review', { ...values, rating: +values.rating, key, consent: !!values.consent });
      reviewThanks(false);
      if (member) syncMember().catch(() => {});
    });
}
function reviewThanks(used) {
  openModal(
    'compact receipt',
    `${closeButton()}<span class="confirmation-icon">${icon('heart', 30)}</span>
    <h2 id="modal-title">Thank <em>you.</em></h2>
    <p>${used ? 'Your review for this appointment has already been received.' : 'Your review is with the studio. It will appear on the website only after approval.'}</p>
    <button type="button" class="btn" data-act="close">Back to the studio</button>`,
  );
}
