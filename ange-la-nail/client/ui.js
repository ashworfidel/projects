const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
const esc = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
const textMatch = (value) =>
  String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9\p{L}]+/gu, ' ')
    .trim();
const matchesWords = (value, query) =>
  textMatch(query)
    .split(' ')
    .every((term) => textMatch(value).includes(term));
const randomKey = () =>
  [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
const actionMap = Object.create(null);
const modal = $('#modal'),
  notice = $('#notice'),
  viewer = $('#full-photo');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let site = initialData;
let board = null;
let modalType = '',
  modalReturnFocus = null,
  noticeReturnFocus = null;
let toastTimer;
const iconPaths = {
  eye: '<path d="M2 12s3.4-7 10-7 10 7 10 7-3.4 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 5 2.3Q12 12 12 14m0 3h.1"/>',
  chart: '<path d="M4 20V10m8 10V4m8 16v-7" stroke-width="2.8"/>',
  inbox: '<path d="m3 12 3-8h12l3 8v7H3Z M3 12h5l1 3h6l1-3h5"/>',
  spark: '<path d="M10 3c0 6 3 9 8 9-5 0-8 3-8 9 0-6-3-9-8-9 5 0 8-3 8-9ZM19 2v6m-3-3h6M19 17v4m-2-2h4"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v3"/>',
  gift: '<path d="M4 11v10h16V11M2 7h20v4H2zM12 7v14M12 7c-4-10-14 0 0 0s4-10 0 0Z"/>',
  expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/>',
  upRight: '<path d="M5 19 19 5M5.5 5H19v13.5"/>',
  left: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  right: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  down: '<path d="M12 3.5v17m-7-7 7 7 7-7"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  previous: '<path d="m15 5-7 7 7 7"/>',
  plus: '<path d="M4 12h16M12 4v16"/>',
  minus: '<path d="M4 12h16"/>',
  x: '<path d="M5 5 19 19M5 19 19 5"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7.5 3v4m9-4v4M3 10.5h18M7.5 15H9m3 0h1"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16.2 16.2 5 5"/>',
  heart:
    '<path d="M12 21C7.3 16.9 2 13.3 2 8.5A5.4 5.4 0 0 1 12 5.7 5.4 5.4 0 0 1 22 8.5c0 4.8-5.3 8.4-10 12.5Z"/>',
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 6.5v6l4 2.5"/>',
  home: '<path d="M3 10.5 12 3l9 7.5v10H3Zm6 10v-7h6v7"/>',
  pin: '<path d="M19.5 10c0 5.4-7.5 12-7.5 12S4.5 15.4 4.5 10a7.5 7.5 0 0 1 15 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  seal: '<path d="m12 2 3 2 3.5.2.8 3.3L22 10l-1.1 3.3.3 3.4-3 1.6-1.9 2.9-3.5-.5-3.3 1-2.3-2.5-3.3-1.1-.2-3.5L2 11.5l2-2.8.5-3.4L8 4.6Z"/><path d="m8 12 2.5 2.5L16 9"/>',
  star: '<path d="m12 2 3 6.3 7 .9-5.1 5 1.3 7-6.2-3.4-6.2 3.4 1.3-7L2 9.2l7-.9Z"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M7.5 10V7a4.5 4.5 0 0 1 9 0v3M12 14v3"/>',
  share:
    '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.5 10.5 7-4M8.5 13.5l7 4"/>',
  instagram:
    '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle fill="currentColor" cx="17.4" cy="6.7" r=".65"/>',
  facebook:
    '<path fill="currentColor" stroke="none" d="M14 22v-9h3l.5-3.6H14V7.1c0-1 .3-1.8 1.8-1.8H18V2.2c-.4-.1-1.7-.2-3-.2-3.1 0-5 1.9-5 5.1v2.3H7V13h3v9Z"/>',
  whatsapp:
    '<path d="M3.7 16.6a9.5 9.5 0 1 1 3.6 3.7L2 22Z"/><path fill="currentColor" stroke="none" d="M9 6.7c-.4-.3-1.1-.3-1.7.3-1.4 1.4-.6 3.6 1.5 6.1 1.8 2.3 4.9 4.3 6.8 3.8 1.4-.4 2.1-1.3 2.1-2.6-.3-.6-2.8-1.7-3.2-1.6-.3.1-.9 1.4-1.4 1.4-.6 0-3.6-2.4-3.6-3.2 0-.4 1.1-1.1 1-1.6Z"/>',
  mail: '<rect x="2.5" y="4.5" width="19" height="15" rx="2"/><path d="m4 6 8 7 8-7"/>',
  copy: '<rect x="8" y="8" width="12.5" height="13" rx="2"/><path d="M16 5V3H3v13h2"/>',
  edit: '<path d="M4 16 16.5 3.5a2.8 2.8 0 0 1 4 4L8 20l-5 1ZM14 6l4 4"/>',
  photo:
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m4 18 5-5 3 3 4-5 5 5"/>',
  list: '<path d="M8.5 6H21m-12.5 6H21m-12.5 6H21M3 6h1m-1 6h1m-1 6h1"/>',
  settings:
    '<path d="M3 6h9m5 0h4M3 12h3m5 0h10M3 18h11m5 0h2"/><circle cx="14.5" cy="6" r="2.3"/><circle cx="8.5" cy="12" r="2.3"/><circle cx="16.5" cy="18" r="2.3"/>',
  logOut: '<path d="M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5"/>',
  refresh: '<path d="M20 9a8.5 8.5 0 1 0-.5 7M20 3v6h-6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  trash: '<path d="M3 6h18M5 6l1 15h12l1-15M9 6V3h6v3m-5 4v7m4-7v7"/>',
};
function icon(key, size = 20, filled = false) {
  return `<svg class="i i-${key}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true">${iconPaths[key] || ''}</svg>`;
}
function emblem() {
  return `<svg class="mark" viewBox="0 0 50 50" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="1.45">${[0, 45, 90, 135].map((a) => `<ellipse cx="25" cy="25" rx="8.3" ry="23.1" transform="rotate(${a} 25 25)"/>`).join('')}</svg>`;
}
function brand(name) {
  return `${emblem()}<span class="wordmark ${name.length > 13 ? 'long' : ''}">${esc(name)}</span>`;
}
const photoSrc = (key) => pictureMap[key] || (portable ? readPreview().images[key] : '/media/' + key);
const pic = (key, alt = '', position = 50, extra = '') =>
  `<img src="${esc(photoSrc(key))}" alt="${esc(alt)}" style="object-position:${Number(position)}% center" draggable="false" ${extra}>`;
const serviceFor = (id, source = site) => source.services.find((s) => s.id === id);
const lookFor = (id) => site.gallery.find((g) => g.id === id);
function price(amount, currency = site.studio.currency) {
  if (amount == null) return 'Price on request';
  return new Intl.NumberFormat('en', {
    style: 'currency',
    currency,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : currencyPlaces(currency),
  }).format(amount);
}
const duration = (mins) =>
  [mins >= 60 ? Math.floor(mins / 60) + ' hr' : '', mins % 60 ? (mins % 60) + ' min' : '']
    .filter(Boolean)
    .join(' ');
const timeLabel = (t) =>
  (+t.slice(0, 2) % 12 || 12) + ':' + t.slice(-2) + (+t.slice(0, 2) < 12 ? ' AM' : ' PM');
const dayLabel = (day, options = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) =>
  new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(new Date(day + 'T12:00:00Z'));
const visitKind = (kind) => (kind === 'home' ? 'At home' : 'In studio');
const zoneLabel = (zone) => (zone === 'UTC' ? 'UTC' : zone.split('/').at(-1).replaceAll('_', ' ') + ' time');
function messageTime(stamp, detailed = false, zone = site.studio.timeZone) {
  const moment = messageMoment(stamp, zone);
  if (!moment) return 'Time unavailable';
  const { iso, date, time, precise } = moment;
  const title = date + ' at ' + precise + ' · ' + zoneLabel(zone);
  const display = (detailed ? precise : time).replace(' ', '\u00a0');
  return `<time class="message-time" datetime="${iso}" title="${esc(title)}">${date} at&nbsp;${display}</time>`;
}
function messageStamp(label, stamp, detailed = false) {
  return `<span class="message-stamp">${icon('time', 14)}<span>${esc(label)} ${messageTime(stamp, detailed)}</span></span>`;
}
const selected = (a, b) => (a === b ? 'selected' : '');
const pressed = (is) => `aria-pressed="${!!is}"`;
const options = (items, current) =>
  items
    .map((item) => {
      const [v, label] = Array.isArray(item) ? item : [item, item];
      return `<option value="${esc(v)}" ${selected(v, current)}>${esc(label)}</option>`;
    })
    .join('');
const errorArea = '<p class="error-area" role="alert" hidden></p>';
const roundButton = (act, shape, title, extra = '') =>
  `<button type="button" class="round" data-act="${act}" aria-label="${esc(title)}" ${extra}>${icon(shape)}</button>`;
const closeButton = () => roundButton('close', 'x', 'Close', 'data-close');
const external = (url, content, classes = '') =>
  `<a class="${classes}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${content}</a>`;
const whatsLink = (phone, text = '') =>
  'https://wa.me/' + phone.replace(/\D/g, '') + (text ? '?text=' + encodeURIComponent(text) : '');
const studioChannels = ['phone', 'facebook', 'instagram'];
const stewardChannels = ['phone', 'email', 'facebook'];
const contactChannels = {
  phone: ['whatsapp', 'WhatsApp'],
  email: ['mail', 'Email'],
  facebook: ['facebook', 'Facebook'],
  instagram: ['instagram', 'Instagram'],
};
function contactLinks(profile, message = '', preview = false, fields = studioChannels) {
  return fields
    .map((field) => {
      const [shape, label] = contactChannels[field];
      if (preview && !(field in profile)) return '';
      const value = profile[field];
      const glyph = `<span class="channel-icon ${shape}">${icon(shape, shape === 'facebook' ? 23 : 25)}</span>`;
      if (value) {
        if (field === 'email')
          return `<a class="channel-link" href="mailto:${esc(value)}" aria-label="Email Steward" title="Email Steward">${glyph}</a>`;
        const url = field === 'phone' ? whatsLink(value, message) : value;
        return `<a class="channel-link" href="${esc(url)}" aria-label="${label}" title="${label}" target="_blank" rel="noopener noreferrer">${glyph}</a>`;
      }
      if (!preview) return '';
      return `<button type="button" class="channel-link missing" data-contact-field="${field}">${glyph}${value === null ? 'Check' : 'Add'} ${label}</button>`;
    })
    .join('');
}
const siteBase = () => site.studio.siteUrl || (portable ? location.href.split('#')[0] : location.origin);
function lookURL(id) {
  if (!id) return siteBase();
  return portable && !site.studio.siteUrl ? siteBase() + '#look/' + id : siteBase() + '/look/' + id;
}
function receiptURL(key) {
  return (portable ? location.href.split('#')[0] : location.origin + '/') + '#visit/' + key;
}
function feedbackURL(key) {
  return (portable ? location.href.split('#')[0] : location.origin + '/') + '#review/' + key;
}
function stars(n) {
  return `<span class="stars" role="img" aria-label="${n} out of 5 stars">${[1, 2, 3, 4, 5].map((i) => icon('star', 17, i <= n)).join('')}</span>`;
}
async function request(endpoint, body) {
  if (portable) return demoRequest(endpoint, body);
  let response;
  try {
    response = await fetch('/api' + endpoint, {
      method: body === undefined ? 'GET' : 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json', 'X-Studio-Request': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('Could not reach the studio. Check your connection and try again.');
  }
  const result = await response.json().catch(() => ({ message: 'The studio is temporarily unavailable.' }));
  if (!response.ok) {
    if (response.status === 401 && member && (endpoint.startsWith('/account/') || endpoint === '/book')) {
      putMember(null);
      if (endpoint !== '/book' || booking?.quoted)
        signIn('login', () => openAccount(), 'Your session ended. Sign in to see saved information.');
    }
    if (response.status === 401 && endpoint.startsWith('/admin/')) {
      board = null;
      closeModal();
      renderLogin('Your session expired. Sign in again.');
    }
    throw Object.assign(new Error(result.message), { status: response.status });
  }
  return result;
}
function toast(message) {
  const box = $('#toast');
  const target = notice.open ? notice : modal.open ? modal : document.body;
  target.append(box);
  box.textContent = message;
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (box.hidden = true), 3600);
}
function preserveToast() {
  const el = $('#toast');
  if (el) {
    el.hidden = true;
    document.body.append(el);
  }
}
function showError(scope, message) {
  const area = $('.error-area', scope);
  if (!area) return toast(message);
  area.textContent = message;
  area.hidden = false;
  area.scrollIntoView({ block: 'nearest' });
}
async function submitTask(event, cb) {
  event.preventDefault();
  const form = event.currentTarget;
  if (form.getAttribute('aria-busy') === 'true') return;
  const btn = $('button[type=submit]', form);
  const msg = $('.error-area', form);
  if (msg) msg.hidden = true;
  form.setAttribute('aria-busy', 'true');
  if (btn) btn.disabled = true;
  try {
    await cb(Object.fromEntries(new FormData(form)), form);
  } catch (err) {
    if (form.isConnected) showError(form, err.message);
    else toast(err.message);
  } finally {
    form.removeAttribute('aria-busy');
    if (btn) btn.disabled = false;
  }
}
function addPasswordButtons(scope) {
  for (const field of $$('input[type="password"]', scope)) {
    if (field.closest('.password-entry')) continue;
    const wrap = document.createElement('span');
    wrap.className = 'password-entry';
    field.before(wrap);
    const control = document.createElement('button');
    control.type = 'button';
    const label =
      field.closest('label')?.textContent.trim().split('At least')[0].trim().toLowerCase() || 'password';
    field.setAttribute('aria-label', label[0].toUpperCase() + label.slice(1));
    wrap.append(field, control);
    const update = () => {
      const visible = field.type === 'text';
      control.textContent = visible ? 'Hide' : 'Show';
      control.setAttribute('aria-label', (visible ? 'Hide ' : 'Show ') + label);
    };
    control.onclick = () => {
      field.type = field.type === 'text' ? 'password' : 'text';
      update();
    };
    update();
  }
}
function openModal(type, html, opts = {}) {
  preserveToast();
  if (!modal.open) modalReturnFocus = document.activeElement;
  modalType = type;
  modal.className = 'panel ' + type;
  modal.innerHTML = html;
  addPasswordButtons(modal);
  const dismiss = modal.classList.contains('compact')
    ? modal.querySelector(':scope > [data-close]:first-child')
    : null;
  if (dismiss) {
    const dock = document.createElement('div');
    dock.className = 'dismiss-dock';
    dismiss.before(dock);
    dock.append(dismiss);
  }
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  const focus = $(opts.focus || '[autofocus]', modal) || $('#modal-title', modal);
  if (focus) {
    if (focus.tagName.startsWith('H')) focus.tabIndex = -1;
    focus.focus({ preventScroll: true });
  }
  $('html').classList.add('locked');
}
function closeModal() {
  preserveToast();
  if (notice.open) notice.close();
  if (modal.open) modal.close();
  modalType = '';
  modal.innerHTML = '';
  $('html').classList.remove('locked');
  if (modalReturnFocus?.isConnected) modalReturnFocus.focus({ preventScroll: true });
  if (
    location.hash === '#account' ||
    location.hash === '#book' ||
    location.hash === '#book/studio' ||
    location.hash === '#book/home' ||
    location.hash.startsWith('#visit/') ||
    location.hash.startsWith('#request/') ||
    location.hash.startsWith('#look/') ||
    location.hash.startsWith('#review/') ||
    location.pathname.startsWith('/look/')
  ) {
    history.replaceState(null, '', portable ? location.href.split('#')[0] : '/');
  }
}
function ask(title, body, confirm = 'Confirm', danger = false) {
  preserveToast();
  return new Promise((resolve) => {
    noticeReturnFocus = document.activeElement;
    notice.innerHTML = `<h2 id="notice-title">${esc(title)}</h2><p>${esc(body)}</p><div class="buttons"><button type="button" class="btn ghost" data-cancel>Go back</button><button type="button" class="btn ${danger ? 'danger' : ''}" data-accept>${esc(confirm)}</button></div>`;
    notice.returnValue = '';
    notice.showModal();
    $('[data-cancel]', notice).onclick = () => notice.close();
    $('[data-accept]', notice).onclick = () => notice.close('ok');
    notice.onclose = () => {
      noticeReturnFocus?.focus?.({ preventScroll: true });
      resolve(notice.returnValue === 'ok');
    };
  });
}
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Copied to clipboard');
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    (modal.open ? modal : document.body).append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    if (ok) toast('Copied to clipboard');
    else window.prompt('Copy this link', text);
  }
}
function onSwipe(el, callback, visual) {
  let start;
  el.style.touchAction = 'pan-y pinch-zoom';
  el.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('button,a,input,select,textarea'))
      return;
    start = { x: event.clientX, y: event.clientY, id: event.pointerId };
  });
  el.addEventListener('pointermove', (event) => {
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x,
      dy = event.clientY - start.y;
    if (!start.dragging && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
      start = null;
      return;
    }
    if (Math.abs(dx) > 8) {
      start.dragging = true;
      el.setPointerCapture?.(start.id);
      if (!reduce.matches) visual?.(dx);
    }
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'])
    el.addEventListener(end, (e) => {
      if (!start || start.id !== e.pointerId) return;
      const { x, y } = start;
      start = null;
      visual?.(0);
      if (end !== 'pointerup') return;
      const d = e.clientX - x;
      if (Math.abs(d) > 40 && Math.abs(d) > Math.abs(e.clientY - y) * 1.3) callback(d < 0 ? 1 : -1);
    });
}
Object.assign(actionMap, { close: closeModal, copy: (el) => copyText(el.dataset.value) });
