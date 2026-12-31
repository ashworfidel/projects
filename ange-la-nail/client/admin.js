// Owner workspace. No private data is included in the public page or downloadable example.
const ownerSections = [
  ['appointments', 'calendar', 'Appointments'],
  ...(!portable ? [['requests', 'inbox', 'Requests']] : []),
  ['hours', 'time', 'Availability'],
  ['services', 'list', 'Services & prices'],
  ['gallery', 'photo', 'Gallery'],
  ['designer', 'spark', 'Designer & rewards'],
  ...(!portable ? [['insights', 'chart', 'Insights']] : []),
  ['reviews', 'star', 'Reviews'],
  ['settings', 'settings', 'Settings'],
  ['guide', 'help', 'Studio guide'],
  ['web', 'globe', 'Steward dashboard'],
];
let ownerTab = 'appointments',
  visitFilter = 'Upcoming',
  visitSearch = '',
  overrideDay = '';
const mobileLabels = {
  guide: 'Guide',
  web: 'Steward',
  requests: 'Requests',
  designer: 'Designer',
  insights: 'Insights',
  appointments: 'Visits',
  hours: 'Hours',
  services: 'Prices',
  gallery: 'Gallery',
  reviews: 'Reviews',
  settings: 'Settings',
};
const ownerHome = () => (portable ? '#home' : '/');
const dashboardDate = () => dayLabel(board.today, { weekday: 'long', day: 'numeric', month: 'long' });
function requestedOwnerTab() {
  const tab = new URLSearchParams(location.search).get('tab');
  return ownerSections.some(([name]) => name === tab) ? tab : 'appointments';
}
function renderLogin(message = '') {
  if (activeView !== 'owner') return;
  resetWebDashboard();
  const s = site.studio;
  const inbox = requestedOwnerTab() === 'web';
  document.title = (inbox ? 'Steward dashboard' : 'Studio login') + ' · ' + s.name;
  $('#owner').innerHTML = `<main class="login-page ${inbox ? 'sd-login' : ''}">
    <div class="login-art">${inbox ? '<div class="st-brand">' + stewardMark() + '</div>' : pic('bordeaux', '', 80)}</div>
    <div class="login-content">
      ${inbox ? `<a class="st-brand" href="${stewardHome()}">${stewardMark()}</a>` : `<a href="${ownerHome()}" class="brand">${brand(s.name)}</a>`}
      <form id="signin" class="stack">
        <div><p class="eyebrow">${inbox ? webSections[webView.page][0] : 'Studio dashboard'}</p><h1>${inbox ? 'Steward’s <em>dashboard.</em>' : 'Welcome <em>back.</em>'}</h1></div>
        ${inbox && !portable ? '<p class="hint">Use the same owner password as the salon dashboard to manage enquiries, projects and payments.</p>' : ''}
        ${message ? `<p class="warning">${esc(message)}</p>` : ''}
        ${
          portable
            ? '<p class="hint">This standalone demo uses only this browser. Explore the owner tools with sample data. The live dashboard requires the studio password.</p>'
            : '<label class="field">Owner password<input type="password" name="password" autocomplete="current-password" required maxlength="256" placeholder="Enter your password"></label>'
        }
        ${portable ? '' : '<p class="hint">Two-step sign-in · Have your authenticator app ready. On your first visit, we’ll help you set it up.</p>'}
        ${errorArea}
        <button type="submit" class="btn">${portable ? 'Open preview dashboard' : 'Sign in'} ${icon('right', 18)}</button>
        ${
          portable
            ? ''
            : `<details class="sign-in-help"><summary>Need help signing in? ${icon('chevronDown', 16)}</summary>
           ${['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) ? '<p>On this Mac, open Start Studio.command to find your first password. After you change it, use the one you chose.</p>' : '<p>Use the owner password from your private website setup instructions. If you changed it, use the password you chose.</p>'}
           <p>Open your authenticator app to find a six-digit code. If you lose your phone, enter your password, choose Use a backup code and select Link a new phone.</p></details>`
        }
        <a class="back-site" href="${inbox ? stewardHome() : ownerHome()}">${icon('left', 16)} Back to the website</a>
      </form>
    </div>
  </main>`;
  addPasswordButtons($('#signin'));
  $('#signin').onsubmit = (e) =>
    submitTask(e, async (data) => {
      const step = await request('/login', data);
      if (activeView !== 'owner') return;
      const finish = async () => {
        ownerTab = requestedOwnerTab();
        visitSearch = '';
        visitFilter = 'Upcoming';
        await refreshOwner();
        if (modal.open) closeModal();
      };
      if (portable) return finish();
      $('#signin').reset();
      verifyScreen(step, finish);
    });
}
async function enterAdmin(ticket) {
  ownerTab = requestedOwnerTab();
  resetWebDashboard();
  $('#owner').innerHTML = '<div class="loading">Opening the studio…</div>';
  try {
    const auth = await request('/session');
    if (ticket !== viewGeneration) return;
    if (auth.signedIn) await refreshOwner();
    else renderLogin();
  } catch (err) {
    renderLogin(err.message);
  }
}
function applyBoard(data) {
  if (activeView !== 'owner') return;
  board = data;
  site = publicData(board.config, board.visits);
  site.today = board.today;
  site.until = board.until;
}
async function refreshOwner(silent = false) {
  const next = await request('/admin/dashboard');
  if (activeView !== 'owner') return;
  applyBoard(next);
  if (!silent) renderOwner();
}
function renderOwner() {
  if (!board || activeView !== 'owner') return;
  const s = board.config.studio;
  const section = ownerSections.find((item) => item[0] === ownerTab);
  if (!portable && location.pathname.startsWith('/admin') && requestedOwnerTab() !== ownerTab) {
    history.replaceState(
      null,
      '',
      ownerTab === 'appointments' ? '/admin' : '/admin?tab=' + encodeURIComponent(ownerTab),
    );
  }
  if (ownerTab === 'web') return showWebInbox();
  const newProjects = board.web?.messages?.filter(needsWebReply).length || 0;
  const questions = (board.requests || []).filter((r) => r.status === 'new').length;
  const pending = board.visits.filter((a) => a.review && !a.review.visible).length;
  document.title = section[2] + ' · ' + s.name;
  $('#owner').innerHTML = `<div class="workspace">
    <aside class="rail">
      <div class="rail-heading">
        <a class="brand" href="${ownerHome()}">${brand(s.name)}</a>
        <div class="rail-mobile"><a class="round" href="${ownerHome()}" aria-label="View website">${icon('upRight', 19)}</a>${roundButton('logout', 'logOut', 'Sign out')}</div>
      </div>
      <p class="eyebrow">Owner dashboard</p>
      <nav aria-label="Studio administration">${ownerSections.map(([key, glyph, label]) => `<button type="button" data-act="admin-tab" data-value="${key}" ${key === ownerTab ? 'aria-current="page"' : ''}>${icon(glyph, 19)}<span class="long-label">${label}</span><span class="short-label">${mobileLabels[key]}</span>${key === 'requests' && questions ? `<b>${questions}</b>` : ''}${key === 'web' && newProjects ? `<b>${newProjects}</b>` : ''}${key === 'reviews' && pending ? `<b>${pending}</b>` : ''}</button>`).join('')}</nav>
      <div class="rail-end"><a href="${ownerHome()}">${icon('upRight', 18)} View website</a><button type="button" data-act="logout">${icon('logOut', 18)} Sign out</button></div>
    </aside>
    <main class="owner-main">
      <header class="between owner-title">
        <div><p class="eyebrow">${esc(dashboardDate())}</p><h1>${section[2]}</h1></div>
        <div class="buttons">${roundButton('refresh-owner', 'refresh', 'Refresh dashboard')}
        ${ownerTab === 'appointments' ? '<button type="button" class="btn small" data-act="owner-book">' + icon('plus', 17) + ' New appointment</button>' : ''}
        ${ownerTab === 'gallery' ? '<button type="button" class="btn small" data-act="edit-look">' + icon('plus', 17) + ' New design</button>' : ''}
        ${ownerTab === 'services' ? '<button type="button" class="btn small" data-act="edit-service">' + icon('plus', 17) + ' New service</button>' : ''}
        </div>
      </header>
      ${portable ? '<p class="warning">Preview mode · Changes stay in this browser. Use sample client details only.</p>' : ''}
      ${
        ownerTab === 'appointments' && newProjects
          ? `<button class="quick-task st-alert" type="button" data-act="admin-tab" data-value="web" data-new-projects>
             ${icon('globe', 20)}<span>${newProjects} website ${newProjects === 1 ? 'enquiry needs' : 'enquiries need'} a reply from Steward</span>
             ${icon('next', 17)}</button>`
          : ''
      }
      <div id="owner-view"></div>
    </main>
  </div>`;
  ({
    guide: showOwnerGuide,
    appointments: showVisits,
    requests: showInbox,
    designer: showDesignerSettings,
    insights: showInsights,
    hours: showHours,
    services: showRates,
    gallery: showPortfolio,
    reviews: showModeration,
    settings: showSettings,
  })[ownerTab]();
}
async function updateConfig(section, data, message = 'Changes saved') {
  const result = await request('/admin/config', { revision: board.config.revision, section, data });
  applyBoard(result);
  if (modal.open) closeModal();
  renderOwner();
  toast(message);
}
async function visitAction(visit, action, values = {}) {
  const result = await request('/admin/visit', { id: visit.id, version: visit.version, action, ...values });
  applyBoard(result);
  renderOwner();
}
const findVisit = (id) => board.visits.find((a) => a.id === id);
const refCode = (v) => v.id.slice(0, 8).toUpperCase();
function statusOf(v) {
  return `<span class="status ${v.status}">${v.status[0].toUpperCase() + v.status.slice(1)}</span>`;
}
function showVisits() {
  const scheduled = board.visits.filter((v) => v.status === 'confirmed' && v.day >= board.today);
  const today = scheduled.filter((v) => v.day === board.today);
  const metrics = [
    ['Today', today.length, 'calendar'],
    ['Upcoming', scheduled.length, 'time'],
    ['Completed', board.visits.filter((v) => v.status === 'completed').length, 'check'],
  ];
  $('#owner-view').innerHTML =
    `<div class="metrics">${metrics.map(([label, n, glyph]) => `<button data-act="visit-filter" data-value="${label}" type="button"><span>${icon(glyph, 18)} ${label}</span><strong>${n}</strong></button>`).join('')}</div>
    ${studioReminder()}
    <div class="visit-controls">
      <div id="visit-tabs" class="filters"></div>
      <label class="search-field">${icon('search', 17)}<input type="search" id="client-query" aria-label="Search bookings" placeholder="Name, phone, request or code" value="${esc(visitSearch)}"></label>
    </div>
    <div id="appointments-list" aria-live="polite"></div>
    <p class="hint time-zone">Times shown in ${esc(zoneLabel(board.config.studio.timeZone))}. Select a visit to see the request and contact the client.</p>`;
  $('#client-query').oninput = (e) => {
    visitSearch = e.target.value;
    renderVisitList();
  };
  renderVisitList();
}
function renderVisitList() {
  $('#visit-tabs').innerHTML = ['Upcoming', 'Today', 'Completed', 'Cancelled', 'All']
    .map(
      (value) =>
        `<button type="button" data-act="visit-filter" data-value="${value}" class="pill" ${pressed(value === visitFilter)}>${value}</button>`,
    )
    .join('');
  const rows = board.visits
    .filter((v) => {
      const group =
        visitFilter === 'All' ||
        (visitFilter === 'Upcoming'
          ? v.status === 'confirmed' && v.day >= board.today
          : visitFilter === 'Today'
            ? v.status === 'confirmed' && v.day === board.today
            : v.status === visitFilter.toLowerCase());
      return (
        group &&
        matchesWords(
          [v.name, v.phone, v.email, v.service, v.id, v.day, v.look, v.notes, v.privateNote].join(' '),
          visitSearch,
        )
      );
    })
    .sort(
      (a, b) =>
        (a.startUtc - b.startUtc) * (visitFilter === 'Completed' || visitFilter === 'Cancelled' ? -1 : 1),
    );
  $('#appointments-list').innerHTML = rows.length
    ? `<div class="visit-list">
    ${rows
      .map(
        (v) => `<button type="button" class="visit-row" data-act="visit" data-id="${v.id}">
      <span class="row-time"><strong>${timeLabel(v.time)}</strong><small>${dayLabel(v.day, { weekday: 'short', month: 'short', day: 'numeric' })}</small></span>
      <span class="row-name"><strong>${esc(v.name)}</strong><small>${esc(v.service)} · ${duration(v.minutes)}</small>
      ${v.look || v.notes ? `<span class="request-excerpt">${esc([v.look, v.notes].filter(Boolean).join(' · '))}</span>` : ''}</span>
      <span class="row-location">${icon(v.kind === 'home' ? 'home' : 'pin', 16)} ${visitKind(v.kind)}</span>
      ${statusOf(v)}${icon('next', 16)}</button>`,
      )
      .join('')}</div>`
    : `<div class="empty"><div class="empty-icon">${icon(visitSearch ? 'search' : 'calendar', 26)}</div>
      <h3>${visitSearch ? 'No matching appointments' : visitFilter === 'Upcoming' ? 'No upcoming appointments' : visitFilter === 'Today' ? 'No appointments today' : 'Nothing here yet'}</h3>
      <p>${visitSearch ? 'Check your search or choose All to include other dates and statuses.' : 'Bookings appear here as soon as a client confirms a time.'}</p>
      ${!visitSearch && visitFilter === 'Upcoming' ? '<button type="button" class="underlink" data-act="admin-tab" data-value="hours">Manage availability ' + icon('right', 17) + '</button>' : ''}
    </div>`;
}
function openVisit(id) {
  const a = findVisit(id),
    g = lookFor(a.lookId);
  const message =
    'Hello ' +
    a.name +
    ', this is ' +
    board.config.studio.name +
    ' about your ' +
    a.service +
    ' on ' +
    dayLabel(a.day) +
    ' at ' +
    timeLabel(a.time) +
    '.';
  const reviewURL = a.reviewKey ? feedbackURL(a.reviewKey) : '';
  const offerReview = a.status === 'completed' && !a.review;
  const requestText =
    'Thank you for visiting ' +
    site.studio.name +
    '! Would you like to review your appointment? ' +
    reviewURL;
  openModal(
    'compact visit-panel',
    `${closeButton()}<p class="eyebrow">Booking ${refCode(a)}</p><h2 id="modal-title">${esc(a.name)}</h2>
    <div class="visit-tags">${statusOf(a)}<span>${esc(a.service)} · ${price(a.price, a.currency)}</span></div>
    <dl class="visit-facts">
      <div><dt>Date and time</dt><dd>${dayLabel(a.day)} · ${timeLabel(a.time)}<small>${duration(a.minutes)} · ${esc(zoneLabel(a.zone))}</small></dd></div>
      <div><dt>Visit</dt><dd>${visitKind(a.kind)}${a.address ? '<small>' + esc(a.address) + '</small>' : ''}${a.travel ? '<small>' + a.travel + ' min travel each way</small>' : ''}</dd></div>
      <div><dt>WhatsApp</dt><dd>${external(whatsLink(a.phone, message), esc(a.phone) + ' ' + icon('upRight', 14), 'link')}</dd></div>
      ${a.email ? `<div><dt>Email</dt><dd><a class="link" href="mailto:${esc(a.email)}">${esc(a.email)}</a></dd></div>` : ''}
      ${a.look || a.photo || a.design ? `<div><dt>Design</dt><dd>${ideaSummary(a)}</dd></div>` : ''}
      ${a.county ? `<div><dt>County</dt><dd>${esc(countyName(a.county))}</dd></div>` : ''}
      ${a.occasion || a.reason ? `<div><dt>Preferences</dt><dd>${esc([a.reason, a.occasion].filter(Boolean).join(' · '))}</dd></div>` : ''}
      ${a.requestId ? `<div><dt>Quote</dt><dd><button class="link" type="button" data-act="request-detail" data-id="${a.requestId}">View request ${icon('next', 15)}</button></dd></div>` : ''}
      ${a.reward ? `<div><dt>Reward</dt><dd>${a.reward.percent}% off · originally ${price(a.reward.original, a.currency)}</dd></div>` : ''}
      <div><dt>Client request</dt><dd>${esc(a.notes || 'None')}${a.notes ? `<small>Received ${messageTime(a.created, true, a.zone)} · ${esc(zoneLabel(a.zone))}</small>` : ''}</dd></div>
    </dl>
    ${a.status === 'completed' ? paymentBox(a) : ''}
    <form id="private-notes" class="stack">
      <label class="field">Private notes<textarea name="note" rows="2" maxlength="1200" placeholder="Only visible to you">${esc(a.privateNote)}</textarea></label>
      ${errorArea}<button type="submit" class="underlink">Save notes ${icon('check', 16)}</button>
    </form>
    ${
      a.status === 'confirmed'
        ? `<div class="visit-options buttons">
      <button class="btn small" type="button" data-act="mark-complete" data-id="${a.id}">Mark complete</button>
      <button class="btn ghost small" type="button" data-act="reschedule" data-id="${a.id}">Reschedule</button>
      <button class="link" type="button" data-act="cancel-visit" data-id="${a.id}">${icon('x', 15)} Cancel booking</button>
    </div>`
        : ''
    }
    ${
      offerReview
        ? `<div class="review-invite"><h3>Invite the client to review</h3><p class="hint">${a.customerId ? 'The client can now choose Leave a review or go to My account → Bookings.' : 'The client can choose Leave a review on their saved device, or use their private booking link.'} This invitation works once. ${reviewURL.startsWith('https://') ? 'Send it only to this client.' : 'This is a local link. Send review links from your live dashboard after hosting.'}</p>
      <div class="buttons"><button type="button" class="btn small" data-act="copy" data-value="${esc(reviewURL)}">${icon('copy', 16)} Copy review link</button>
      ${reviewURL.startsWith('https://') ? external(whatsLink(a.phone, requestText), icon('whatsapp', 17) + ' WhatsApp', 'btn ghost small') : ''}</div></div>`
        : ''
    }
    ${a.review ? `<div class="review-invite">${stars(a.review.rating)}<p>${esc(a.review.text)}</p><p class="hint">${a.review.visible ? 'Published' : 'Awaiting publication'}</p></div>` : ''}
  `,
  );
  if (a.status === 'completed') listenPayment(a);
  $('#private-notes').onsubmit = (e) =>
    submitTask(e, async ({ note }) => {
      await visitAction(a, 'note', { note });
      Object.assign(a, findVisit(id));
      toast('Private notes saved');
    });
}
function showModeration() {
  const reviews = board.visits.filter((a) => a.review).sort((a, b) => b.review.created - a.review.created);
  const invites = board.visits.filter((a) => a.status === 'completed' && !a.review);
  $('#owner-view').innerHTML = `<div class="owner-card">
    <h2>Client testimonials</h2><p class="hint">Clients write reviews after a completed visit. Choose which ones appear on the website. Your decision does not change their words or rating.</p>
    ${
      reviews.length
        ? reviews
            .map(
              (a) => `<article class="moderation">
      <div class="between"><div>${stars(a.review.rating)}<h3>${esc(a.review.name)}</h3></div>
      <span class="status ${a.review.visible ? 'completed' : 'pending'}">${a.review.visible ? 'Public' : 'Private'}</span></div>
      <p>${esc(a.review.text)}</p>
      <div class="between"><small>${esc(a.service)} · ${dayLabel(a.day)}</small>
        <button type="button" class="btn small ${a.review.visible ? 'ghost' : ''}" data-act="moderate" data-id="${a.id}">${a.review.visible ? 'Unpublish' : 'Publish'}</button></div>
    </article>`,
            )
            .join('')
        : '<div class="empty"><h3>No reviews yet</h3><p>Mark a visit complete in Appointments to get its private review link.</p></div>'
    }
    </div><div class="owner-card"><h2>Review invitations</h2>
    ${invites.length ? invites.map((v) => `<button class="result" data-act="visit" data-id="${v.id}" type="button"><span>${esc(v.name)}<small>${esc(v.service)} · ${dayLabel(v.day)}</small></span>${icon('next', 17)}</button>`).join('') : '<p class="hint">Completed visits without a review will appear here.</p>'}</div>`;
}
Object.assign(actionMap, {
  'admin-tab': async (el) => {
    if (ownerTab === 'web' && !(await leaveWebSettings())) return;
    preserveToast();
    ownerTab = el.dataset.value;
    if (ownerTab === 'web') {
      resetWebDashboard('overview');
      if (el.hasAttribute('data-new-projects')) Object.assign(webView, { page: 'inbox', filter: 'needs' });
    }
    renderOwner();
    window.scrollTo({ top: 0, behavior: 'instant' });
  },
  'refresh-owner': async () => {
    if (ownerTab === 'web' && !(await leaveWebSettings())) return;
    await refreshOwner();
    toast('Dashboard refreshed');
  },
  logout: async () => {
    await request('/logout', {});
    board = null;
    site = await request('/site');
    renderLogin();
  },
  'owner-book': () => startBooking(),
  'visit-filter': (el) => {
    visitFilter = el.dataset.value;
    renderVisitList();
  },
  visit: (el) => openVisit(el.dataset.id),
  'mark-complete': async (el) => {
    const a = findVisit(el.dataset.id);
    if (
      !(await ask(
        'Complete this visit?',
        'Confirm the service was performed. A private, single-use review link will be created for ' +
          a.name +
          '.',
        'Mark complete',
      ))
    )
      return;
    await visitAction(a, 'complete');
    openVisit(a.id);
    $('#payment-form')?.scrollIntoView({ block: 'nearest' });
    toast('Visit complete. Review link ready.');
  },
  'cancel-visit': async (el) => {
    const a = findVisit(el.dataset.id);
    if (
      !(await ask(
        'Cancel this booking?',
        'The reserved time will reopen. Contact ' + a.name + ' to let them know.',
        'Cancel booking',
        true,
      ))
    )
      return;
    await visitAction(a, 'cancel');
    closeModal();
    toast('Booking cancelled. The time is available again.');
  },
  reschedule: (el) => reschedule(findVisit(el.dataset.id)),
  moderate: async (el) => {
    const a = findVisit(el.dataset.id);
    await visitAction(a, 'moderate', { visible: !a.review.visible });
    toast(a.review.visible ? 'Review removed from the site' : 'Review published');
  },
});

// Weekly hours can contain breaks. A date exception replaces just that day's schedule.
function windowRows(group, index, windows) {
  const id = group + '-' + index;
  return `<div class="day-window" id="${id}">
    <div class="day-label">
      <strong>${group === 'week' ? dayNames[index] : 'Special hours'}</strong>
      <label class="open-switch"><input type="checkbox" data-day-open="${id}" ${windows.length ? 'checked' : ''} aria-label="${group === 'week' ? dayNames[index] : 'Selected date'} open"><span>${windows.length ? 'Open' : 'Closed'}</span></label>
    </div>
    <div class="time-ranges">
      ${windows
        .map(
          ([from, to], i) => `<div class="range">
        <input class="control" type="time" data-range="from" value="${from}" aria-label="${id} opening time ${i + 1}" required><span>to</span>
        <input class="control" type="time" data-range="to" value="${to}" aria-label="${id} closing time ${i + 1}" required>
        ${roundButton('drop-window', 'minus', 'Remove range', 'data-row="' + id + '" data-index="' + i + '"')}
      </div>`,
        )
        .join('')}
      ${windows.length && windows.length < 6 ? `<button type="button" class="add-range" data-act="new-window" data-row="${id}">${icon('plus', 14)} Add hours</button>` : ''}
    </div></div>`;
}
function readWindows(id) {
  return $$('#' + id + ' .range').map((el) => [
    $('[data-range=from]', el).value,
    $('[data-range=to]', el).value,
  ]);
}
function repaintHours(id, windows) {
  const [type, n] = id.split('-');
  $('#' + id).outerHTML = windowRows(type, +n, windows);
  $('[data-day-open="' + id + '"]').onchange = (e) =>
    repaintHours(id, e.target.checked ? [['09:00', '18:00']] : []);
}
function buildException() {
  const cfg = board.config;
  const windows = rangesOn(cfg, overrideDay);
  $('#exception-times').innerHTML = windowRows('override', 0, windows);
  repaintHours('override-0', windows);
  const count = board.visits.filter((v) => v.day === overrideDay && v.status === 'confirmed').length;
  $('#exception-notes').textContent =
    (Object.hasOwn(cfg.overrides, overrideDay) ? 'Custom hours for this date. ' : 'Using weekly hours. ') +
    (count ? count + ' confirmed visit' + (count === 1 ? '' : 's') + ' will stay booked.' : '');
}
function showHours() {
  const cfg = board.config;
  if (!overrideDay || overrideDay < board.today) overrideDay = board.today;
  const changes = Object.entries(cfg.overrides)
    .filter(([d]) => d >= board.today)
    .sort(([a], [b]) => a.localeCompare(b));
  $('#owner-view').innerHTML = `<div class="owner-columns hours-columns">
    <section class="owner-card"><h2>Weekly hours</h2>
      <p class="hint">${esc(zoneLabel(cfg.studio.timeZone))} · Add a second range for a break. Existing appointments stay booked.</p>
      <form id="week-form">
        ${[1, 2, 3, 4, 5, 6, 0].map((i) => windowRows('week', i, cfg.weekly[i])).join('')}
        ${errorArea}<button class="btn" type="submit">Save weekly hours</button>
      </form>
    </section>
    <div class="stack">
      <section class="owner-card">
        <h2>Change one day</h2><p class="hint">Set a day off, open an extra date or change a shift.</p>
        <form id="exception-form" class="stack">
          <label class="field">Date<input type="date" id="exception-date" min="${board.today}" value="${overrideDay}" required></label>
          <div id="exception-times"></div><p id="exception-notes" class="hint"></p>
          ${errorArea}<div class="buttons"><button type="submit" class="btn small">Save date</button><button type="button" class="btn ghost small" data-act="day-off">Close all day</button></div>
        </form>
      </section>
      <section class="owner-card"><h2>Upcoming changes</h2>
        ${
          changes
            .map(
              ([
                d,
                ranges,
              ]) => `<div class="exception"><button type="button" class="exception-date" data-act="edit-date" data-day="${d}">${dayLabel(d)}<small>${ranges.length ? ranges.map(([a, b]) => timeLabel(a) + ' – ' + timeLabel(b)).join(', ') : 'Closed all day'}</small></button>
        <button type="button" class="link" data-act="clear-date" data-day="${d}">${icon('refresh', 15)} Reset</button></div>`,
            )
            .join('') || '<p class="hint">No upcoming changes.</p>'
        }
      </section>
      <p class="hint">Start times run every 30 minutes. Bookings open 90 days ahead and close one hour before a slot. Home visits include ${cfg.studio.travel} minutes of travel on each side.</p>
    </div></div>`;
  for (let i = 0; i < 7; i++) repaintHours('week-' + i, cfg.weekly[i]);
  buildException();
  $('#exception-date').onchange = (e) => {
    if (!validDay(e.target.value) || e.target.value < board.today) return;
    overrideDay = e.target.value;
    buildException();
  };
  $('#week-form').onsubmit = (e) =>
    submitTask(e, () =>
      updateConfig(
        'weekly',
        cfg.weekly.map((_, i) => readWindows('week-' + i)),
        'Weekly hours saved',
      ),
    );
  $('#exception-form').onsubmit = (e) =>
    submitTask(e, () =>
      updateConfig(
        'override',
        { day: overrideDay, windows: readWindows('override-0') },
        'Availability updated',
      ),
    );
}
Object.assign(actionMap, {
  'new-window': (el) => {
    const id = el.dataset.row;
    const ranges = readWindows(id);
    let start = minuteOf(ranges.at(-1)?.[1] || '08:00') + 30;
    if (start >= 1380) start = 540;
    repaintHours(id, [...ranges, [toTime(start), toTime(Math.min(start + 120, 1439))]]);
  },
  'drop-window': (el) => {
    const id = el.dataset.row;
    repaintHours(
      id,
      readWindows(id).filter((_, i) => i !== +el.dataset.index),
    );
  },
  'day-off': async () => {
    if (
      await ask(
        'Close this date?',
        dayLabel(overrideDay) + ' will close to new bookings. Existing appointments stay in place.',
        'Close day',
      )
    )
      await updateConfig('override', { day: overrideDay, windows: [] }, 'Date closed to new bookings');
  },
  'edit-date': (el) => {
    overrideDay = el.dataset.day;
    $('#exception-date').value = overrideDay;
    buildException();
    $('#exception-date').focus();
  },
  'clear-date': async (el) => {
    if (
      await ask(
        'Reset hours?',
        dayLabel(el.dataset.day) + ' will follow your normal weekly schedule.',
        'Reset hours',
      )
    )
      await updateConfig('override', { day: el.dataset.day, reset: true }, 'Weekly hours restored');
  },
});

function rateInput(service, currency, name) {
  return `<input type="number" name="${name}" min="0" max="10000000000" step="${10 ** -currencyPlaces(currency)}" inputmode="decimal"
    placeholder="On request" value="${service.price ?? ''}" aria-label="${esc(service.name)} price in ${currency}" class="control rate-input">`;
}
function showRates() {
  const { services, studio: s } = board.config;
  $('#owner-view').innerHTML = `<section class="owner-card">
    <div class="between"><h2>Service menu</h2>
      <button class="underlink" type="button" data-act="admin-tab" data-value="settings">Currency · ${s.currency} ${icon('edit', 16)}</button>
    </div>
    <p class="hint">Enter your prices in ${s.currency}. Leave a field blank for “Price on request”. Existing appointments keep their original rate.</p>
    <form id="rates-form">
    ${services
      .map(
        (svc) => `<div class="price-row">
      ${pic(svc.image)}<div class="price-name"><strong>${esc(svc.name)}</strong><small>${esc(svc.category)} · ${duration(svc.minutes)} ${svc.active ? '' : '· Hidden'}</small></div>
      <label class="price-field"><span>${s.currency}</span>${rateInput(svc, s.currency, svc.id)}</label>
      ${roundButton('edit-service', 'edit', 'Edit ' + svc.name, 'data-id="' + svc.id + '"')}
    </div>`,
      )
      .join('')}
    <div class="save-row">${errorArea}<button class="btn" type="submit">Save prices ${icon('check', 18)}</button></div></form></section>`;
  $('#rates-form').onsubmit = (e) =>
    submitTask(e, (values) =>
      updateConfig(
        'prices',
        Object.fromEntries(services.map((s) => [s.id, values[s.id] === '' ? null : Number(values[s.id])])),
        'Prices saved to the website',
      ),
    );
}
async function preparePhoto(file) {
  check(file && /^image\/(png|jpeg|webp|avif)$/.test(file.type), 'Choose a JPEG, PNG, WebP or AVIF photo.');
  check(file.size <= 18 * 1024 * 1024, 'Choose a photo smaller than 18 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const factor = Math.min(1, (portable ? 900 : 1900) / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.naturalWidth * factor);
    canvas.height = Math.round(image.naturalHeight * factor);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fcf8f3';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    let result = canvas.toDataURL('image/jpeg', portable ? 0.78 : 0.88);
    if (result.length > 2900000) result = canvas.toDataURL('image/jpeg', 0.72);
    return result;
  } finally {
    URL.revokeObjectURL(url);
  }
}
function photoInput(name, key, label, required = false) {
  return `<label class="upload-field"><span>${esc(label)}</span>
    <span class="upload-preview" data-preview="${name}">${key ? pic(key, '', lookFor(key)?.position || 50) : icon('photo', 25)}</span>
    <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" name="${name}" ${required ? 'required' : ''}>
    <span class="upload-button">${icon(key ? 'refresh' : 'plus', 15)} ${key ? 'Replace photo' : 'Add photo'}</span></label>`;
}
function listenPhotos(form) {
  for (const field of $$('input[type=file]', form))
    field.onchange = async () => {
      if (!field.files[0]) return;
      try {
        const image = await preparePhoto(field.files[0]);
        $('[data-preview="' + field.name + '"]', form).innerHTML = `<img alt="" src="${image}">`;
        const removal = field
          .closest('.upload-field')
          .parentElement.querySelector(':scope > .stage-clear input');
        if (removal) removal.checked = false;
        field.closest('.upload-field').querySelector('.upload-button').innerHTML =
          icon('refresh', 15) + ' Replace photo';
      } catch (err) {
        field.value = '';
        showError(form, err.message);
      }
    };
}
async function photoKey(file, previous) {
  if (!file?.size) return previous || '';
  const image = await preparePhoto(file);
  return (await request('/admin/upload', { image })).key;
}
function serviceEditor(id) {
  const { services, studio: s } = board.config;
  const svc = services.find((i) => i.id === id) || {
    name: '',
    price: null,
    minutes: 60,
    category: categoryNames[0],
    description: '',
    active: true,
    image: 'gel',
  };
  openModal(
    'compact editor',
    `${closeButton()}<h2 id="modal-title">${id ? 'Edit service' : 'New service'}</h2>
    <form class="stack" id="service-form">
      <label class="field">Service name<input name="name" value="${esc(svc.name)}" required maxlength="60"></label>
      <label class="field">Category<select name="category">${options(categoryNames, svc.category)}</select></label>
      <div class="fields">
        <label class="field">Minutes<input type="number" name="minutes" min="15" max="480" step="1" required value="${svc.minutes}"></label>
        <label class="field">Price (${s.currency})${rateInput(svc, s.currency, 'price')}</label>
      </div>
      <label class="field">Description<textarea name="description" required maxlength="300">${esc(svc.description)}</textarea></label>
      <div class="photo-fields">${photoInput('photo', svc.image, 'Service image')}</div>
      <label class="check"><input type="checkbox" name="active" ${svc.active ? 'checked' : ''}> Show this service and accept bookings</label>
      ${errorArea}<button class="btn" type="submit">Save service</button>
    </form>`,
  );
  const form = $('#service-form');
  listenPhotos(form);
  form.onsubmit = (e) =>
    submitTask(e, async (values) => {
      const image = await photoKey(values.photo, svc.image);
      await updateConfig(
        'service',
        {
          id,
          name: values.name,
          category: values.category,
          description: values.description,
          minutes: Number(values.minutes),
          price: values.price === '' ? null : Number(values.price),
          active: !!values.active,
          image,
        },
        'Service saved',
      );
    });
}
function showPortfolio() {
  const cfg = board.config;
  $('#owner-view').innerHTML =
    `<p class="owner-sub">Add your finished designs with optional process photos. Feature a design to put it first on the homepage. The four most recently featured looks rotate there.</p>
    ${cfg.gallery.some((g) => g.sample) ? `<div class="sample-controls"><label class="check"><input type="checkbox" id="show-samples" ${cfg.showSamples !== false ? 'checked' : ''}> Show sample designs on the website</label><small>Switch this off to display only your uploaded work.</small></div>` : ''}
    <div class="portfolio-grid">${
      cfg.gallery
        .map(
          (g) => `<article class="owner-card portfolio-item">
      <button type="button" data-act="edit-look" data-id="${g.id}" aria-label="Edit ${esc(g.name)}"><span class="crop">${pic(g.image, g.description, g.position, 'loading="lazy"')}</span>
      <span class="between"><strong>${esc(g.name)}</strong>${icon('edit', 16)}</span></button>
      <p class="hint">${esc(g.style)} · ${g.sample ? 'Inspiration' : 'Portfolio'}</p>
      <button class="feature-pick" ${g.sample && cfg.showSamples === false ? 'disabled' : ''} data-act="feature-look" type="button" data-id="${g.id}" ${pressed(cfg.features.includes(g.id))}>${icon('star', 15, cfg.features.includes(g.id))} ${cfg.features.includes(g.id) ? 'Featured · ' + (cfg.features.indexOf(g.id) + 1) : 'Feature on home'}</button>
      <div class="look-actions" role="group" aria-label="Actions for ${esc(g.name)}">${
        g.sample && cfg.showSamples === false
          ? '<small>Hidden</small>'
          : `<button type="button" class="look-action" data-act="inspect-look" data-id="${g.id}">${icon('eye', 16)} Preview</button>
      <button type="button" class="look-action" data-act="share" data-id="${g.id}">${icon('share', 16)} Share</button>`
      }
      <button type="button" class="look-action" data-act="delete-look" data-id="${g.id}">${icon('trash', 16)} Remove</button></div>
    </article>`,
        )
        .join('') ||
      '<div class="empty full"><h3>Add your first design</h3><p>Your photos will appear in the gallery.</p></div>'
    }</div>`;
  const toggle = $('#show-samples');
  if (toggle)
    toggle.onchange = async () => {
      toggle.disabled = true;
      try {
        await updateConfig(
          'samples',
          { show: toggle.checked },
          toggle.checked ? 'Sample looks visible' : 'Only original designs are visible',
        );
      } catch (err) {
        toggle.checked = !toggle.checked;
        toggle.disabled = false;
        toast(err.message);
      }
    };
}
function lookEditor(id) {
  const cfg = board.config;
  const g = cfg.gallery.find((l) => l.id === id) || {
    name: '',
    service: cfg.services.find((s) => s.active).id,
    style: '',
    shape: '',
    tools: '',
    description: '',
    image: '',
    stages: ['', '', ''],
  };
  openModal(
    'compact editor look-editor',
    `${closeButton()}<h2 id="modal-title">${id ? 'Edit design' : 'New design'}</h2>
    <form id="look-form" class="stack">
      <div class="fields">
        <label class="field">Design name<input required name="name" maxlength="60" value="${esc(g.name)}"></label>
        <label class="field">Bookable service<select name="service">${options(
          cfg.services.map((s) => [s.id, s.name + (s.active ? '' : ' (hidden)')]),
          g.service,
        )}</select></label>
        <label class="field">Style<input name="style" list="styles" required maxlength="36" placeholder="e.g. French" value="${esc(g.style)}"></label>
        <label class="field">Shape<input name="shape" maxlength="32" placeholder="e.g. Almond" value="${esc(g.shape)}"></label>
        <datalist id="styles">${options([...new Set(cfg.gallery.map((item) => item.style))], '')}</datalist>
        <label class="field full">Description<textarea required name="description" maxlength="500">${esc(g.description)}</textarea></label>
        <label class="field full">Colours &amp; search keywords<input name="tags" maxlength="160" value="${esc(g.tags)}" placeholder="e.g. Burgundy, red tips, wedding"><small>Add public search terms clients might use to find this look.</small></label>
        <label class="field full">Tools and materials<input name="tools" maxlength="260" value="${esc(g.tools)}" placeholder="Brushes, finishes and colours"></label>
      </div>
      <div class="photo-fields">
        ${photoInput('photo', g.image, 'Detail photo', !id)}
        ${['Before', 'Process', 'Full set'].map((label, i) => `<div>${photoInput('stage' + i, g.stages[i], label)}${g.stages[i] ? `<label class="stage-clear"><input type="checkbox" name="remove${i}" aria-label="Remove ${label} photo"><span>${icon('trash', 14)} Remove</span><span>${icon('refresh', 14)} Undo</span></label>` : ''}</div>`).join('')}
      </div>
      <p class="hint">Only the detail photo is required. Use JPEG, PNG, WebP or AVIF, up to 18 MB each. Designs with sample images are labelled as inspiration.</p>
      ${errorArea}<button type="submit" class="btn">Save design</button>
    </form>`,
  );
  const form = $('#look-form');
  listenPhotos(form);
  form.onsubmit = (e) =>
    submitTask(e, async (values) => {
      const image = await photoKey(values.photo, g.image);
      const stages = [];
      for (let i = 0; i < 3; i++)
        stages.push(values['remove' + i] ? '' : await photoKey(values['stage' + i], g.stages[i]));
      const { name, service, style, shape, description, tools, tags } = values;
      await updateConfig(
        'look',
        { id, name, service, style, shape, description, tools, tags, image, stages },
        id ? 'Gallery design updated' : 'Design added to the gallery',
      );
    });
}
Object.assign(actionMap, {
  'edit-service': (el) => serviceEditor(el.dataset.id),
  'edit-look': (el) => lookEditor(el.dataset.id),
  'feature-look': (el) =>
    updateConfig(
      'feature',
      { id: el.dataset.id, featured: el.getAttribute('aria-pressed') !== 'true' },
      'Homepage updated',
    ),
  'inspect-look': (el) => showLook(el.dataset.id),
  'delete-look': async (el) => {
    const id = el.dataset.id;
    if (
      await ask(
        'Remove design?',
        '“' +
          board.config.gallery.find((g) => g.id === id).name +
          '” will be removed from the gallery. Existing bookings will keep the design name.',
        'Remove',
        true,
      )
    )
      await updateConfig('look', { id, remove: true }, 'Design removed');
  },
});

// All customer-facing studio identity and contact fields are managed here.
// Test the exact destinations before publishing a contact. Blank or incomplete values focus their field.
function previewContacts(form, message = '', fields = studioChannels) {
  const preview = $('.contact-preview .contact-channels', form);
  const refresh = () => {
    const profile = {};
    for (const field of fields) {
      const input = form.elements.namedItem(field);
      if (!input) continue;
      try {
        if (field === 'email') profile.email = stewardEmail(input.value);
        else if (field === 'phone') profile.phone = validPhone(input.value, false);
        else profile[field] = publicLink(input.value, field);
      } catch {
        profile[field] = null;
      }
    }
    preview.innerHTML = contactLinks(profile, message, true, fields);
  };
  for (const field of fields) form.elements.namedItem(field)?.addEventListener('input', refresh);
  preview.addEventListener('click', (event) => {
    const button = event.target.closest('[data-contact-field]');
    if (button) form.elements.namedItem(button.dataset.contactField).focus();
  });
  refresh();
}
const contactPreview = (title = 'Footer preview') => `<div class="contact-preview">
  <p>${esc(title)}</p>
  <div class="contact-channels"></div>
  <small>Try each icon. Save your changes to show it on the website.</small>
</div>`;
function showSettings() {
  const s = board.config.studio;
  const timeZones = [...new Set([s.timeZone, 'UTC', ...Intl.supportedValuesOf('timeZone')])].sort();
  const currencies = [
    ['LRD', 'LRD · Liberian dollar'],
    ['USD', 'USD · US dollar'],
    ...Intl.supportedValuesOf('currency').filter((c) => !['LRD', 'USD'].includes(c)),
  ];
  const value = (attr) => esc(s[attr]);
  $('#owner-view').innerHTML = `<form id="settings-form" class="stack">
    <section class="owner-card">
      <h2>Studio identity</h2>
      <p class="hint">The site name appears in the wordmark, page title, booking receipt and shared links.</p>
      <div class="fields">
        <label class="field">Site name<input name="name" maxlength="48" value="${value('name')}" required autocomplete="organization"></label>
        <label class="field">Artist’s name<input name="artist" maxlength="70" value="${value('artist')}" placeholder="Your name"></label>
        <label class="field full">About the artist<textarea name="bio" rows="5" maxlength="1100" required>${value('bio')}</textarea></label>
        <div class="photo-fields full">${photoInput('artistPhoto', s.artistPhoto || 'artist', 'About photo')}</div>
      </div>
    </section>
    <section class="owner-card">
      <h2>Appointments</h2>
      <div class="fields">
        <label class="field full">Studio country<input value="Liberia" readonly><small>Local times use Monrovia. WhatsApp country code +231.</small></label>
        <label class="field">Menu currency<select name="currency">${options(currencies, s.currency)}</select></label>
        <label class="field">Studio time zone<select name="timeZone">${options(timeZones, s.timeZone)}</select></label>
        <label class="check"><input type="checkbox" name="studio" ${s.studio ? 'checked' : ''}> Offer studio appointments</label>
        <label class="check"><input type="checkbox" name="home" ${s.home ? 'checked' : ''}> Offer home visits</label>
        <label class="field">Public studio location<input name="location" maxlength="180" value="${value('location')}" placeholder="Neighbourhood or public address"><small>Leave blank to share directions privately.</small></label>
        <label class="field">Home service area<input name="area" maxlength="160" value="${value('area')}" placeholder="Towns or neighbourhoods"></label>
        <label class="field">Travel each way (minutes)<input type="number" name="travel" min="0" max="180" step="1" required value="${s.travel}"><small>This time is blocked before and after a home visit.</small></label>
      </div>
    </section>
    <section class="owner-card">
      <h2>Contact &amp; social links</h2>
      <p class="hint">These details are for the salon. Enter a WhatsApp number and paste the full link to your Facebook page. Leave any field blank to hide it.</p>
      <div class="fields">
        <label class="field">WhatsApp number<input name="phone" type="tel" autocomplete="tel" maxlength="28" value="${value('phone')}" placeholder="+231"></label>
        <label class="field">Public email<input type="email" name="email" maxlength="200" value="${value('email')}" placeholder="Studio email"></label>
        <label class="field">Instagram profile<input name="instagram" type="url" maxlength="250" value="${value('instagram')}" placeholder="https://www.instagram.com/…"></label>
        <label class="field">Facebook page<input name="facebook" type="url" maxlength="250" value="${value('facebook')}" placeholder="https://www.facebook.com/…"></label>
        <label class="field full">Public website address<input name="siteUrl" type="url" maxlength="250" value="${value('siteUrl')}" placeholder="https://…"><small>Optional. Use your live domain for public sharing. Private booking and review links stay on the site that issued them. Saving a domain does not publish the site.</small></label>
      </div>
      ${contactPreview()}
    </section>
    <div class="save-row"><div class="buttons"><button class="btn" type="submit">Save settings ${icon('check', 17)}</button><button type="button" class="btn ghost" data-act="share">${icon('share', 17)} Share site</button></div>${errorArea}</div>
  </form>
  ${
    portable
      ? ''
      : `<section class="owner-card password-card">
    <h2>Account security</h2>
    <p class="hint">${icon('lock', 16)} Two-step sign-in is active. You have ${board.backupRemaining} unused backup codes. To replace your authenticator or refresh your codes, sign out and select “Link a new phone” at the verification step.</p>
    <h3>Change password</h3><p class="hint">Choose a unique password of at least 12 characters. Other signed-in sessions will end.</p>
    <form id="password-form" class="fields">
      <label class="field full">Current password<input type="password" autocomplete="current-password" name="current" required maxlength="256"></label>
      <label class="field">New password<input type="password" autocomplete="new-password" name="password" required minlength="12" maxlength="256"></label>
      <label class="field">Repeat new password<input type="password" autocomplete="new-password" name="repeat" required minlength="12" maxlength="256"></label>
      ${errorArea}<div class="full"><button type="submit" class="btn ghost">Change password</button></div>
    </form>
  </section>`
  }`;
  addPasswordButtons($('#owner-view'));
  const form = $('#settings-form');
  previewContacts(form);
  listenPhotos(form);
  form.onsubmit = (e) =>
    submitTask(e, async (values) => {
      const currencyChanged = values.currency !== s.currency;
      if (
        currencyChanged &&
        (hasExtraPrices(board.config) || board.config.services.some((i) => i.price !== null))
      ) {
        const accepted = await ask(
          'Change menu currency?',
          'Designer extras will reset to zero and menu prices will return to “Price on request” until you enter prices in ' +
            values.currency +
            '. Existing bookings will keep their original amounts.',
          'Change and clear prices',
        );
        if (!accepted) return;
      }
      const artistPhoto = await photoKey(values.artistPhoto, s.artistPhoto || 'artist');
      await updateConfig(
        'studio',
        {
          ...values,
          artistPhoto,
          home: !!values.home,
          studio: !!values.studio,
          travel: +values.travel,
          resetPrices: currencyChanged,
        },
        'Studio details saved',
      );
    });
  if (!portable)
    $('#password-form').onsubmit = (e) =>
      submitTask(e, async ({ current, password, repeat }, form) => {
        check(password === repeat, 'The new passwords must match.');
        await request('/admin/password', { current, password });
        form.reset();
        toast('Your password was changed');
      });
}

let syncing = false;
async function syncSchedule() {
  const ready = () =>
    board &&
    activeView === 'owner' &&
    ['appointments', 'reviews', 'requests', 'insights', 'web'].includes(ownerTab) &&
    !webSaving && !$('#steward-contact [data-dirty]') &&
    !document.hidden &&
    !modal.open &&
    !notice.open &&
    !document.activeElement?.matches('input,select,textarea');
  if (syncing || !ready()) return;
  syncing = true;
  const prev = board;
  try {
    const next = await request('/admin/dashboard');
    if (!ready() || prev !== board) return;
    const changed =
      prev.config.revision !== next.config.revision ||
      prev.web?.unavailable !== next.web?.unavailable ||
      prev.web?.profile.version !== next.web?.profile.version ||
      prev.web?.projects?.length !== next.web?.projects?.length ||
      next.web?.projects?.some(
        (p, i) => p.id !== prev.web?.projects?.[i]?.id || p.version !== prev.web?.projects?.[i]?.version,
      ) ||
      prev.web?.messages.length !== next.web?.messages.length ||
      next.web?.messages.some(
        (row, i) => row.id !== prev.web?.messages[i]?.id || row.version !== prev.web?.messages[i]?.version,
      ) ||
      prev.today !== next.today ||
      prev.visits.length !== next.visits.length ||
      prev.requests?.length !== next.requests?.length ||
      next.requests?.some(
        (r, i) => prev.requests?.[i]?.id !== r.id || prev.requests?.[i]?.version !== r.version,
      ) ||
      next.visits.some((v, i) => prev.visits[i]?.id !== v.id || prev.visits[i]?.version !== v.version);
    if (changed) {
      const added = next.visits.length > prev.visits.length;
      applyBoard(next);
      renderOwner();
      if (added) toast('A new appointment was booked');
      else if (!prev.web?.unavailable && next.web?.messages.length > prev.web?.messages.length)
        toast('New website enquiry for Steward');
      else if (next.web?.messages.some((m) => m.tracking?.pending && prev.web?.messages.find((old) => old.id === m.id)?.tracking?.lastResponse !== m.tracking.lastResponse))
        toast('New client response for Steward');
      else if (
        next.requests?.some(
          (r) => r.status === 'new' && prev.requests?.find((v) => v.id === r.id)?.version !== r.version,
        )
      )
        toast('New client request in your inbox');
    }
  } catch {
    /* The manual refresh action reports persistent connection errors. */
  } finally {
    syncing = false;
  }
}
