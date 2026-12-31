function replySuggestions(item) {
  const hello = 'Hi ' + item.name.trim().split(/\s+/)[0] + ', it’s Steward. ';
  const project = item.business ? ' for ' + item.business : '';
  const question = {
    shop: 'How many products will you start with, and how should customers pay?',
    booking: 'What services and appointment times should people be able to book?',
    business: 'Which services would you like to feature first?',
    portfolio: 'Which projects or photos would you like to showcase?',
    custom: 'What’s the most important thing visitors should be able to do on your site?',
  }[item.type];
  return {
    'First reply': hello + 'Thanks for getting in touch about your website' + project + '. ' + question,
    'Plan a call':
      hello + 'I’ve read your website brief' + project + '. What day and time would work for a short call?',
    'Follow up':
      hello +
      'I’m following up on your website' +
      project +
      '. Are you still interested, or has anything changed since you sent the brief?',
  };
}

// Steward uses the owner sign-in and a dedicated workspace for website projects.
Object.assign(iconPaths, {
  overview:
    '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  speech:
    '<path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.6c-1.5 0-2.8-.3-4-.9l-5 1.3L4.3 16A9 9 0 1 1 20.5 11.5Z"/><path d="M8 10h8m-8 4h5"/>',
  archive: '<path d="M4 8h16v12H4ZM3 4h18v4H3zm6 8h6"/>',
  chain: '<path d="m9 15 6-6m-4-2 3-3a4.2 4.2 0 1 1 6 6l-3 3m-4 4-3 3a4.2 4.2 0 1 1-6-6l3-3"/>',
});
const webSections = {
  overview: ['Overview', 'overview', 'Overview'],
  inbox: ['Enquiries', 'inbox', 'Enquiries'],
  projects: ['Projects', 'folder', 'Projects'],
  followups: ['Follow-ups', 'calendar', 'Follow-ups'],
  insights: ['Insights', 'chart', 'Insights'],
  contacts: ['Contact icons', 'settings', 'Contacts'],
};
const webFilters = [
  ['all', 'All enquiries'],
  ['active', 'Open projects'],
  ['needs', 'Needs reply'],
  ['responses', 'Client replied'],
  ['due', 'Follow-ups due'],
  ...Object.entries(projectStages),
];
const webView = {};
function resetWebDashboard(page = new URLSearchParams(location.search).get('view')) {
  Object.assign(webView, {
    page: Object.hasOwn(webSections, page) ? page : 'overview',
    projectId: '',
    search: '',
    filter: 'all',
    type: '',
    source: '',
    sort: 'recent',
    period: 30,
    count: 20,
  });
}
async function leaveWebSettings() {
  return (
    !$('#steward-contact [data-dirty]') ||
    (await ask(
      'Leave without saving?',
      'Changes to your public contact icons will be lost.',
      'Discard changes',
      true,
    ))
  );
}
const webMessages = () => board.web?.messages || [];
const webRecord = (id) => webMessages().find((m) => m.id === id);
const webDay = (stamp) => clockAt(board.config.studio.timeZone, stamp).day;
const webShortDay = (day) => dayLabel(day, { month: 'short', day: 'numeric' });
function webDate(stamp) {
  return new Intl.DateTimeFormat('en', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: board.config.studio.timeZone,
  }).format(stamp);
}
const webLast = (m) => m.tracking?.events?.at(-1)?.at || m.created;
const webMoney = (value, currency) =>
  currency +
  ' ' +
  Number(value).toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  });
const wonProject = isWonEnquiry;
const webBadge = (m) => {
  const stage = projectStage(m);
  const reply = m.tracking?.pending && activeProject(m);
  return `<span class="sd-badge" data-stage="${reply ? 'response' : stage}">${reply ? 'Replied' : projectStages[stage]}</span>`;
};
const webNavButton = (page, caption, glyph = 'right', filter = '') =>
  `<button type="button" class="sd-inline" data-act="sd-page" data-page="${page}" data-filter="${filter}">${caption} ${icon(glyph, 16)}</button>`;
const webBlank = (shape, title, copy, action = '') =>
  `<div class="sd-empty">${icon(shape, 25)}<strong>${title}</strong><p>${copy}</p>${action}</div>`;
const webPageLink = () =>
  `<a class="sd-button sd-outline" href="${stewardHome()}" ${portable ? '' : 'target="_blank" rel="noopener"'}>View page ${icon('upRight', 17)}</a>`;
const webAddButton = () =>
  `<button type="button" class="sd-button" data-act="sd-add">${icon('plus', 17)} Add enquiry</button>`;
function showWebInbox() {
  const { page } = webView;
  const rows = webMessages();
  const needs = rows.filter(needsWebReply).length;
  const due = rows.filter((m) => projectDue(m, board.today)).length;
  const offline = !board.web || board.web.unavailable;
  const label = webSections[page][0];
  document.title = label + ' · Steward dashboard';
  if (!portable && location.pathname.startsWith('/admin')) {
    const link = '/admin?tab=web' + (page === 'overview' ? '' : '&view=' + page);
    if (location.pathname + location.search !== link) history.replaceState(null, '', link);
  }
  const exit = `<button type="button" data-act="admin-tab" data-value="appointments" aria-label="Salon dashboard">${icon('left', 18)}<span>Salon dashboard</span></button>`;
  const signout = `<button type="button" data-act="logout" aria-label="Sign out">${icon('logOut', 18)}<span>Sign out</span></button>`;
  $('#owner').innerHTML = `<div class="sd-shell">
    <aside class="sd-sidebar">
      <div class="sd-brandline"><a class="st-brand" href="${stewardHome()}" aria-label="Steward website">${stewardMark()}</a><div class="sd-small-actions">${exit}${signout}</div></div>
      <div class="sd-side-caption">Workspace</div>
      <nav aria-label="Steward dashboard">${Object.entries(webSections)
        .map(([key, [name, shape, short]]) => {
          const total = key === 'inbox' ? needs : key === 'followups' ? due : 0;
          return `<button type="button" data-act="sd-page" data-page="${key}" aria-label="${name}" ${page === key ? 'aria-current="page"' : ''}>
        ${icon(shape, 19)}<span class="sd-long">${name}</span><span class="sd-short">${short}</span>${total ? `<b>${total}</b>` : ''}</button>`;
        })
        .join('')}</nav>
      <div class="sd-sidefoot">${exit}${signout}</div>
    </aside>
    <main class="sd-main" tabindex="-1" id="sd-main">
      <header class="sd-top"><div><p class="sd-date">${esc(dashboardDate())} · ${esc(zoneLabel(board.config.studio.timeZone))}</p><h1>${label}</h1></div>
        <div class="sd-actions">${roundButton('refresh-owner', 'refresh', 'Refresh dashboard')}${webPageLink()}
        ${!offline && ['overview', 'inbox'].includes(page) ? webAddButton() : ''}</div></header>
      ${portable ? '<p class="warning">Preview only · Use sample details. Changes stay in this browser.</p>' : ''}
      <div id="owner-view"></div>
      <p class="sd-footnote">${icon('lock', 14)} ${page === 'projects' ? 'Only the owner can see these records. Projects stay available after enquiries expire.' : 'Owner access · Enquiries and their history are kept for 180 days.'}</p>
    </main></div>`;
  if (offline) {
    $('#owner-view').innerHTML =
      `<section class="sd-panel">${webBlank('inbox', 'Project inbox offline', 'We couldn’t reach Steward’s database. Salon bookings are still available.', '<button class="sd-button" data-act="refresh-owner">Try again</button>')}</section>`;
    return;
  }
  ({
    overview: showWebOverview,
    inbox: showWebList,
    projects: showWebProjects,
    followups: showWebFollowUps,
    insights: showWebInsights,
    contacts: showWebSettings,
  })[page]();
}
function metricCard(label, count, shape, filter, description, focus = false) {
  return `<button type="button" class="sd-metric ${focus ? 'sd-focus' : ''}" data-act="sd-page" data-page="${filter === 'won' ? 'projects' : 'inbox'}" data-filter="${filter === 'won' ? 'all' : filter}">
    <span class="sd-stat-label">${label}${icon(shape, 19)}</span>
    <strong>${count}</strong><span class="sd-stat-footer">${description}${icon('upRight', 15)}</span></button>`;
}
const enquiryLabel = (m) => projectSource(m) === 'Website' ? 'Received' : 'Logged';
const enquiryActivity = (m) => projectSource(m) === 'Website' ? 'Enquiry received' : 'Enquiry logged';
const responseLabel = (event) => event.channel === 'Website' ? 'Client replied' : 'Client reply logged';
function webRow(m, brief = false) {
  const t = m.tracking || {};
  const letters = m.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => Array.from(s)[0])
    .join('')
    .toUpperCase();
  const previous = lastEnquiryReply(m);
  const excerpt = t.pending && previous ? previous.text : m.brief;
  const details = [projectLabel(m.type), m.business].filter(Boolean).join(' · ');
  const follow = scheduledProject(m)
    ? `<span class="sd-due ${projectDue(m, board.today) ? 'is-due' : ''}">${icon('calendar', 14)} ${webShortDay(t.followUp)}</span>`
    : '';
  return `<button type="button" class="sd-row ${brief ? 'sd-brief' : ''}" data-act="web-message" data-id="${esc(m.id)}">
    <span class="sd-avatar" data-type="${esc(m.type)}" aria-hidden="true">${esc(letters)}</span>
    <span class="sd-person"><strong>${esc(m.name)}</strong>
      <span>${esc(details)}</span>${brief ? `<span class="sd-excerpt">${esc(excerpt)}</span>` : ''}</span>
    <span class="sd-row-side">${webBadge(m)}${follow}</span>
    <span class="sd-row-more">
      <span class="message-stamps">${messageStamp(enquiryLabel(m), m.created)}
        ${previous ? messageStamp(responseLabel(previous), previous.at) : ''}</span>
      ${brief ? `<span class="sd-reference">${esc(m.reference)} · ${esc(projectSource(m))}</span>` : ''}
    </span>
    ${icon('next', 16)}</button>`;
}
function followItem(m) {
  const t = m.tracking,
    overdue = t.followUp < board.today;
  const when = overdue
    ? 'Overdue'
    : t.followUp === board.today
      ? 'Today'
      : t.followUp === plusDays(board.today, 1)
        ? 'Tomorrow'
        : dayLabel(t.followUp, { weekday: 'long' });
  return `<button type="button" class="sd-reminder ${overdue ? 'is-late' : ''}" data-act="web-message" data-tab="plan" data-id="${esc(m.id)}">
    <span class="sd-calendar"><small>${dayLabel(t.followUp, { month: 'short' })}</small>${Number(t.followUp.slice(-2))}</span>
    <span class="sd-person"><strong>${esc(m.name)}</strong><span>${esc(t.nextStep || projectLabel(m.type))}</span></span>
    <span class="sd-when">${when}</span>${icon('next', 15)}</button>`;
}
const followList = () =>
  webMessages()
    .filter(scheduledProject)
    .sort((a, b) => a.tracking.followUp.localeCompare(b.tracking.followUp) || a.created - b.created);
function webBars(values, total, format = (key) => key) {
  return `<div class="sd-bars">${Object.entries(values)
    .sort((a, b) => b[1] - a[1])
    .map(
      ([key, n]) =>
        `<div><span>${esc(format(key))}<b>${n}</b></span><div class="sd-track"><i style="width:${total ? (100 * n) / total : 0}%"></i></div></div>`,
    )
    .join('')}</div>`;
}
function showWebOverview() {
  const rows = webMessages();
  const active = rows.filter(activeProject);
  const follow = followList();
  const due = follow.filter((m) => projectDue(m, board.today));
  const waiting = active.filter(needsWebReply);
  const newReplies = waiting.filter((m) => m.tracking?.pending);
  const fresh = rows
    .filter((m) => m.status !== 'archived')
    .sort((a, b) => Number(needsWebReply(b)) - Number(needsWebReply(a)) || webLast(b) - webLast(a));
  const types = projectReport(rows, board.today, board.config.studio.timeZone).types;
  const popular = Object.entries(types)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  const activity = rows
    .flatMap((m) => [
      { m, at: m.created, label: enquiryActivity(m) },
      ...(m.tracking?.events || []).map((e) => ({ m, at: e.at, label: activityLabel(e) })),
    ])
    .sort((a, b) => b.at - a.at)
    .slice(0, 4);
  $('#owner-view').innerHTML = `<div class="sd-metrics">
    ${metricCard('Needs reply', waiting.length, 'speech', 'needs', newReplies.length === 1 ? '1 client reply' : newReplies.length ? newReplies.length + ' client replies' : 'View inbox', true)}
    ${metricCard('Enquiries', rows.length, 'inbox', 'all', active.length + ' open')}
    ${metricCard('Follow-ups due', due.length, 'calendar', 'due', follow.length + ' scheduled')}
    ${metricCard('Projects won', webProjects().length, 'seal', 'won', 'View projects')}
    </div>
    <div class="sd-columns">
      <div class="sd-col">
        <section class="sd-panel"><header><h2>Latest enquiries</h2>${webNavButton('inbox', 'View all')}</header>
        ${
          fresh.length
            ? fresh
                .slice(0, 5)
                .map((m) => webRow(m, true))
                .join('')
            : webBlank(
                'inbox',
                'Your inbox is clear',
                'Website enquiries will appear here. You can also add a request from a chat or call.',
                webAddButton(),
              )
        }</section>
        <section class="sd-panel"><header><h2>Recent activity</h2>${icon('time', 19)}</header>
        ${activity.length ? activity.map(({ m, at, label }) => `<button class="sd-activity" type="button" data-act="web-message" data-tab="history" data-id="${esc(m.id)}"><span><strong>${esc(label)}</strong><small>${esc(m.name)}</small></span>${messageTime(at)}</button>`).join('') : webBlank('time', 'No activity yet', 'New requests and updates will appear here.')}</section>
      </div>
      <div class="sd-col">
        <section class="sd-panel"><header><h2>Follow-ups</h2>${webNavButton('followups', 'View all')}</header>
          ${follow.length ? follow.slice(0, 4).map(followItem).join('') : webBlank('calendar', 'No follow-ups scheduled', 'Open an enquiry and choose Plan to set a reminder.', webNavButton('inbox', 'Choose enquiry'))}</section>
        <section class="sd-panel"><header><h2>Website requests</h2>${webNavButton('insights', 'Insights')}</header>
          ${popular.length ? webBars(Object.fromEntries(popular), rows.length, projectLabel) : webBlank('chart', 'No requests yet', 'See which website types people request most.')}</section>
      </div>
    </div>`;
}
function showWebFollowUps() {
  const rows = followList();
  const groups = [
    ['Overdue', rows.filter((m) => m.tracking.followUp < board.today)],
    ['Today', rows.filter((m) => m.tracking.followUp === board.today)],
    ['Upcoming', rows.filter((m) => m.tracking.followUp > board.today)],
  ];
  $('#owner-view').innerHTML =
    `<div class="sd-topline"><p>${rows.length} scheduled · ${esc(zoneLabel(board.config.studio.timeZone))}</p>${webNavButton('inbox', 'Choose enquiry')}</div>
    <div class="sd-col">${
      groups
        .filter(([, list]) => list.length)
        .map(
          ([label, list]) =>
            `<section class="sd-panel"><header><h2>${label}</h2><span>${list.length}</span></header>${list.map(followItem).join('')}</section>`,
        )
        .join('') ||
      `<section class="sd-panel">${webBlank('calendar', 'No follow-ups yet', 'Open an enquiry, choose Plan and save a follow-up date. Reminders appear here and on your overview.', webNavButton('inbox', 'Open enquiries'))}</section>`
    }</div>`;
}

function activityLabel(event) {
  if (event.kind === 'note') return 'Private note';
  if (event.kind === 'update') return 'Project updated';
  const who = event.kind === 'received' ? responseLabel(event) : 'Your reply logged';
  return who + ' · ' + event.channel;
}
function selectedProjects() {
  const { filter, type, source, search, sort } = webView;
  const digits = search.trim().replace(/[\s().+-]/g, '');
  const phoneSearch = /^\d{4,}$/.test(digits) ? digits.replace(/^0(?=[578])/, '231') : '';
  const rows = webMessages().filter((m) => {
    if ((type && type !== m.type) || (source && source !== projectSource(m))) return false;
    const t = m.tracking || {};
    const match =
      filter === 'all'
        ? true
        : filter === 'active'
          ? activeProject(m)
          : filter === 'needs'
            ? needsWebReply(m)
            : filter === 'due'
              ? projectDue(m, board.today)
              : filter === 'responses'
                ? Boolean(t.lastResponse)
                : filter === 'won'
                  ? wonProject(m)
                  : projectStage(m) === filter;
    if (!match) return false;
    if (!search.trim() || (phoneSearch && m.phone.includes(phoneSearch))) return true;
    return matchesWords(
      [
        m.name,
        m.business,
        m.phone,
        m.reference,
        projectLabel(m.type),
        m.brief,
        t.nextStep,
        ...(t.events || []).flatMap((e) => [e.text, e.choice]),
      ].join(' '),
      search,
    );
  });
  return rows.sort((a, b) =>
    sort === 'newest'
      ? b.created - a.created
      : sort === 'oldest'
        ? a.created - b.created
        : sort === 'name'
          ? a.name.localeCompare(b.name)
          : webLast(b) - webLast(a),
  );
}
function showWebList() {
  const filters = [
    ['filter', 'Status', webFilters],
    ['type', 'Project', [['', 'All types'], ...projectTypes]],
    ['source', 'Source', [['', 'All sources'], 'Website', ...leadSources]],
    [
      'sort',
      'Sort by',
      [
        ['recent', 'Last activity'],
        ['newest', 'Newest first'],
        ['oldest', 'Oldest first'],
        ['name', 'Name'],
      ],
    ],
  ];
  $('#owner-view').innerHTML = `<section class="sd-panel">
    <div class="sd-search">
      <label class="search-field">${icon('search', 18)}<input type="search" id="web-search" aria-label="Search website enquiries" placeholder="Name, phone or keyword" autocomplete="off" maxlength="120" value="${esc(webView.search)}"></label>
      <div class="sd-listfilters">${filters.map(([id, label, items]) => `<label class="field">${label}<select data-web-filter="${id}">${options(items, webView[id])}</select></label>`).join('')}</div>
    </div>
    <div id="web-list"></div></section>`;
  $('#web-search').oninput = (event) => {
    webView.search = event.target.value;
    webView.count = 20;
    renderWebMessages();
  };
  for (const el of $$('[data-web-filter]'))
    el.onchange = () => {
      webView[el.dataset.webFilter] = el.value;
      webView.count = 20;
      renderWebMessages();
    };
  renderWebMessages();
}
function renderWebMessages() {
  const rows = selectedProjects();
  const filtered = webView.filter !== 'all' || webView.type || webView.source || webView.search;
  const clear = `<button class="sd-inline" type="button" data-act="sd-page" data-page="inbox">Clear filters ${icon('x', 15)}</button>`;
  $('#web-list').innerHTML =
    `<div class="sd-listhead"><span role="status">${rows.length} ${rows.length === 1 ? 'enquiry' : 'enquiries'}</span>
     ${filtered ? clear : ''}</div>
    ${
      rows
        .slice(0, webView.count)
        .map((m) => webRow(m, true))
        .join('') ||
      (filtered
        ? webBlank('search', 'No matches', 'Try changing the search or filters.')
        : webBlank(
            'inbox',
            'No enquiries yet',
            'Website forms arrive here. Add a client who contacted you directly.',
            webAddButton(),
          ))
    }
    ${rows.length > webView.count ? `<div class="sd-more"><button class="sd-button sd-outline" type="button" data-act="sd-more">Show more ${icon('down', 15)}</button></div>` : ''}`;
}
function showWebInsights() {
  const r = projectReport(webMessages(), board.today, board.config.studio.timeZone, webView.period);
  const n = r.rows.length;
  const minutes = r.averageMinutes;
  const delay =
    minutes == null
      ? '—'
      : minutes === 0
        ? '&lt;1 min'
        : minutes < 60
          ? minutes + ' min'
          : minutes < 1440
            ? (minutes / 60).toFixed(1) + ' hr'
            : (minutes / 1440).toFixed(1) + ' days';
  const share = (a, b) => (b ? Math.round((a * 100) / b) + '%' : '—');
  const stats = [
    ['Enquiries', n, r.replies + ' with a response', 'inbox'],
    ['First reply', delay, 'Average time to contact', 'time'],
    [
      'Reply rate',
      share(r.answered, r.contacted),
      r.answered + ' of ' + r.contacted + ' contacted',
      'speech',
    ],
    ['Win rate', share(r.won, r.won + r.closed), r.won + ' of ' + (r.won + r.closed) + ' decided', 'seal'],
  ];
  const answers = Object.values(r.answers).reduce((sum, count) => sum + count, 0);
  const charts = [
    ['Website requests', r.types, n, projectLabel],
    ['Enquiry sources', r.sources, n],
    ['Client responses', r.answers, answers],
    ['Project stages', r.stages, n, (key) => projectStages[key]],
    ['Requested timing', r.timing, n],
  ];
  const amounts = Object.entries(r.values);
  $('#owner-view').innerHTML = `<div class="sd-topline"><p>Based on when enquiries arrived.</p>
      <select aria-label="Enquiry period" id="sd-period">${options(
        [7, 30, 90, 180].map((days) => [String(days), 'Last ' + days + ' days']),
        String(webView.period),
      )}</select></div>
    <div class="sd-metrics">${stats.map(([label, value, caption, shape], i) => `<div class="sd-metric ${i ? '' : 'sd-focus'}"><span class="sd-stat-label">${label}${icon(shape, 18)}</span><strong>${value}</strong><span class="sd-stat-footer">${caption}</span></div>`).join('')}</div>
    <div class="sd-charts">${charts
      .map(
        ([
          title,
          group,
          total,
          format,
        ]) => `<section class="sd-panel"><header><h2>${title}</h2><span>${total}</span></header>
      ${total ? webBars(group, total, format) : title === 'Client responses' ? webBlank('speech', 'No responses yet', 'Share a reply link or log a client’s answer to see their preferences.') : webBlank('chart', 'No data for this period', 'Select a longer period to see earlier enquiries.')}</section>`,
      )
      .join('')}
    <section class="sd-panel"><header><h2>Won project value</h2>${icon('seal', 18)}</header>
      ${
        amounts.length
          ? `<div class="sd-value">${amounts.map(([currency, cents]) => `<strong>${esc(webMoney(cents / 100, currency))}</strong>`).join('')}<p>Quoted amounts for projects marked Won. This total does not confirm payment.</p></div>`
          : webBlank(
              'seal',
              'No won quotes yet',
              'Add a quote in Plan and mark the project Won to count its value here.',
            )
      }</section>
    </div>
    <details class="sd-explain"><summary>How these numbers work ${icon('chevronDown', 16)}</summary>
    <p>First reply measures the time until you log an outgoing message or mark an enquiry contacted. Reply rate counts contacted clients who responded afterwards. Each selected response counts once on the chart.</p>
    <p>Win rate compares won projects with all won and closed projects. Archived outcomes still count. Quote totals keep USD and LRD separate.</p></details>`;
  $('#sd-period').onchange = (e) => {
    webView.period = Number(e.target.value);
    showWebInsights();
    $('#sd-period').focus();
  };
}
function showWebSettings() {
  const profile = board.web.profile;
  $('#owner-view').innerHTML = `<div class="sd-columns">
    <section class="sd-panel">
      <header><h2>Public contact details</h2>${icon('globe', 19)}</header>
      <form id="steward-contact" class="sd-form">
        <p>These icons appear beside “Tell me about your idea” on Steward’s page. Leave a field blank to hide that icon.</p>
        <label class="field">Steward’s WhatsApp number<input name="phone" maxlength="28" autocomplete="off" type="tel" value="${esc(profile.phone)}" placeholder="+231"></label>
        <label class="field">Steward’s public email<input name="email" type="email" maxlength="200" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(profile.email)}" placeholder="hello@example.com"></label>
        <label class="field">Steward’s Facebook page<input name="facebook" type="url" maxlength="250" autocomplete="off" value="${esc(profile.facebook)}" placeholder="https://www.facebook.com/…"></label>
        ${contactPreview('Contact icon preview')}
        ${errorArea}
        <div><button type="submit" class="sd-button">Save contact icons ${icon('check', 17)}</button></div>
      </form>
    </section>
    <section class="sd-panel">
      <header><h2>Where messages go</h2>${icon('help', 19)}</header>
      <div class="sd-form"><strong>Enquiry forms and reply links</strong>
        <p>Visitors can send a brief without a login. Their details and responses appear in Enquiries, even if you hide all the icons.</p>
        <strong>Direct messages</strong>
        <p>WhatsApp, email and Facebook open their own apps. Use Add enquiry or Log update to keep a copy of a conversation here.</p>
        <div>${webNavButton('inbox', 'Go to enquiries')}</div>
      </div>
    </section></div>`;
  const form = $('#steward-contact');
  previewContacts(form, stewardGreeting(), stewardChannels);
  form.oninput = (event) => (event.target.dataset.dirty = 'yes');
  form.onsubmit = (e) =>
    submitTask(e, async (data) => {
      const contact = parseWebContact(data);
      if (
        profile.phone &&
        !contact.phone &&
        !(await ask(
          'Hide Steward’s number?',
          'Visitors will still be able to send an enquiry through your form.',
          'Hide number',
        ))
      )
        return;
      await saveWeb({ action: 'contact', version: profile.version, ...contact }, 'Contact icons saved', form);
    });
}

// Only the server issues a live reply token. It exists in the open composer and never in the saved transcript.
let webSaving = false;
async function saveWeb(body, message, origin, keepOpen = false) {
  if (webSaving) throw new Error('Another change is saving. Please wait a moment.');
  webSaving = true;
  try {
    const { replyToken, reference, received, ...next } = await request('/admin/website', body);
    if (activeView !== 'owner' || ownerTab !== 'web' || !board) return;
    const same = origin.isConnected;
    if (!same) {
      if (!modal.open && !$('#steward-contact [data-dirty]')) await refreshOwner();
      return;
    }
    if (!keepOpen && modal.contains(origin)) closeModal();
    applyBoard(next);
    if (body.action === 'add') resetWebDashboard('inbox');
    renderOwner();
    if (message) toast(message);
    return { replyToken, reference };
  } finally {
    webSaving = false;
  }
}
function addWebEnquiry() {
  const key = randomKey();
  openModal(
    'compact sd-dialog',
    `${closeButton()}
    <div class="sd-kicker">Steward · New client</div>
    <h2 id="modal-title">Add enquiry</h2>
    <form id="sd-new" class="sd-editor">
      <p class="hint">Save a request from a call, a message or a referral. This won’t send anything to the client.</p>
      <div class="sd-pair">
        <label class="field">Client name<input required name="name" maxlength="70" autocomplete="off" placeholder="Full name"></label>
        <label class="field">WhatsApp number<input required type="tel" name="phone" autocomplete="off" maxlength="28" placeholder="+231"></label>
      </div>
      <label class="field">Business or project (optional)<input name="business" maxlength="100" autocomplete="off"></label>
      <div class="sd-pair">
        <label class="field">Source<select name="source">${options(leadSources, 'WhatsApp')}</select></label>
        <label class="field">Website type<select required name="type">${options([['', 'Choose a type'], ...projectTypes], '')}</select></label>
      </div>
      <label class="field">When do they need it?<select name="timing">${options(projectTiming, 'Flexible')}</select></label>
      <label class="field">Client’s request<textarea required name="brief" rows="4" minlength="5" maxlength="1200" placeholder="What would they like the website to do?"></textarea></label>
      ${errorArea}
      <div class="sd-actions"><button type="submit" class="sd-button">Save enquiry ${icon('check', 17)}</button></div>
    </form>`,
  );
  $('#sd-new').onsubmit = (e) =>
    submitTask(e, async (data, form) => {
      const result = await saveWeb(
        { action: 'add', key, ...parseProject(data), source: data.source },
        'Enquiry added',
        form,
      );
      const saved = result?.reference && webMessages().find((m) => m.reference === result.reference);
      if (saved) openWebMessage(saved.id);
    });
}
function webComposer(m) {
  const suggestions = replySuggestions(m);
  const initial = m.status === 'contacted' ? 'Follow up' : 'First reply';
  return `<form class="sd-editor" id="sd-compose">
    <div class="sd-between"><strong>${icon('spark', 17)} Reply assistant</strong>
      <select aria-label="Choose a reply" id="web-suggestion">${options(Object.keys(suggestions), initial)}</select></div>
    <label class="field">Your message<textarea name="text" rows="4" maxlength="1200" id="web-reply" required>${esc(suggestions[initial])}</textarea></label>
    <div class="sd-linkbox" id="sd-linkbox"></div>
    <div class="sd-actions">
      <a class="sd-button" id="web-whatsapp" target="_blank" rel="noopener noreferrer">${icon('whatsapp', 18)} Reply on WhatsApp</a>
      <button type="button" class="sd-button sd-outline" id="copy-web-reply">${icon('copy', 16)} Copy</button>
    </div>
    <p class="hint">Open WhatsApp and tap Send. Then come back and save the message you sent. WhatsApp chats stay in WhatsApp.</p>
    ${errorArea}
    <div><button type="submit" class="sd-button sd-light">${icon('check', 17)} ${m.tracking?.firstContact ? 'Log sent reply' : 'Mark contacted'}</button></div>
  </form>`;
}
function webEntry(m) {
  const choices = activeProject(m)
    ? [
        ['received', 'Client response'],
        ['sent', 'Message I sent'],
        ['note', 'Private note'],
      ]
    : [['note', 'Private note']];
  return `<form class="sd-editor" id="sd-entry">
    <div class="sd-pair">
      <label class="field">Update type<select name="kind">${options(choices, choices[0][0])}</select></label>
      <label class="field" data-channel>Channel<select name="channel">${options(leadSources, leadSources.includes(projectSource(m)) ? projectSource(m) : 'WhatsApp')}</select></label>
    </div>
    <label class="field" data-choice>Client’s preference<select name="choice">${options([['', 'Unspecified'], ...answerTypes], '')}</select></label>
    <label class="field"><span id="sd-log-label">Message</span><textarea name="text" maxlength="1200" rows="4" required></textarea></label>
    <p class="hint">Saved to the owner’s history. Nothing is sent to the client.</p>
    ${errorArea}
    <div><button class="sd-button" type="submit">Save update ${icon('check', 17)}</button></div>
  </form>`;
}
function webPlan(m) {
  const t = m.tracking || {};
  const limit = plusDays(new Date(m.expires || m.created + enquiryLifetime).toISOString().slice(0, 10), -1);
  return `<form class="sd-editor" id="sd-plan">
    <label class="field">Project stage<select name="stage">${options(
      Object.entries(projectStages).filter(([key]) => key !== 'archived'),
      projectStage(m),
    )}</select></label>
    <div class="sd-pair">
      <label class="field">Quote (optional)<input type="number" name="quote" inputmode="decimal" step="0.01" min="0.01" max="9999999999.99" value="${esc(t.quote)}" placeholder="Amount"></label>
      <label class="field">Currency<select name="currency">${options(['USD', 'LRD'], t.currency || board.config.studio.currency)}</select></label>
    </div>
    <div class="sd-editor" data-reminder>
      <label class="field">Next step (optional)<input name="nextStep" maxlength="180" value="${esc(t.nextStep)}" placeholder="Send a proposal or arrange a call"></label>
      <label class="field">Follow-up date (optional)<input type="date" name="followUp" max="${limit}" value="${esc(t.followUp)}"></label>
      <p class="hint">Reminders appear on your dashboard. Clear the date when you’re done.</p>
      ${t.followUp ? '<div><button type="button" class="sd-inline" id="sd-clear-date">Clear reminder</button></div>' : ''}
    </div>
    <p class="hint" data-resolved hidden>Won or closed projects have no pending reminders or active reply links. Choose Contacted to reopen.</p>
    ${errorArea}
    <div><button class="sd-button" type="submit">Save plan ${icon('check', 17)}</button></div>
  </form>`;
}
function webHistory(m) {
  const events = [...(m.tracking?.events || [])].reverse();
  return `<div class="sd-history">
    ${events
      .map(
        (e) => `<article data-kind="${esc(e.kind)}">
      <div class="sd-between"><strong>${esc(activityLabel(e))}</strong>${messageTime(e.at, true)}</div>
      ${e.choice ? `<span class="sd-badge" data-stage="response">${esc(e.choice)}</span>` : ''}
      <p>${esc(e.text)}</p></article>`,
      )
      .join('')}
    <article><div class="sd-between"><strong>${enquiryActivity(m)} · ${esc(projectSource(m))}</strong>${messageTime(m.created, true)}</div>
      <p>${esc(m.brief)}</p></article>
  </div>`;
}
function openWebMessage(id, preferred) {
  const m = webRecord(id);
  if (!m) return toast('Refresh to see the latest enquiries.');
  const t = m.tracking || {};
  const incoming = lastEnquiryReply(m);
  const archived = m.status === 'archived';
  const tabs = [
    ...(activeProject(m) ? [['reply', 'Reply', webComposer]] : []),
    ...(!archived
      ? [
          ['log', 'Log update', webEntry],
          ['plan', 'Plan', webPlan],
        ]
      : []),
    ['history', 'History', webHistory],
  ];
  const initial = tabs.some(([key]) => key === preferred)
    ? preferred
    : activeProject(m)
      ? 'reply'
      : archived
        ? 'history'
        : 'plan';
  const stage = projectStage(m);
  openModal(
    'compact sd-dialog',
    `${closeButton()}
    <div class="sd-kicker">${esc(m.reference)} · ${esc(projectSource(m))} · ${esc(zoneLabel(board.config.studio.timeZone))}</div>
    <h2 id="modal-title">${esc(m.name)}</h2>
    <div class="sd-tags"><span class="sd-badge" data-stage="${stage}">${projectStages[stage]}</span>${t.quote ? `<span>${esc(webMoney(t.quote, t.currency))}</span>` : ''}
      ${scheduledProject(m) ? `<span>${icon('calendar', 14)} Follow up ${webShortDay(t.followUp)}</span>` : ''}</div>
    <div class="sd-summary">
      <strong>${esc([projectLabel(m.type), m.business].filter(Boolean).join(' · '))}</strong>
      <span>${esc(m.timing)} · ${esc(m.phone)}</span>
      <p>${esc(m.brief)}</p>
      ${messageStamp(enquiryLabel(m), m.created, true)}
    </div>
    ${incoming && t.pending && activeProject(m) ? `<div class="sd-summary sd-incoming"><strong>${esc(incoming.choice || 'New reply')} · ${esc(incoming.channel)}</strong><p>${esc(incoming.text)}</p>${messageStamp(responseLabel(incoming), incoming.at, true)}</div>` : ''}
    ${webProjects().some(p => p.id === id) ? `<button type="button" class="sd-button sd-light sp-open" data-act="sp-open" data-id="${esc(id)}">${icon('folder',17)} Open project ${icon('right',16)}</button>` : ''}
    <div class="sd-tabs" role="group" aria-label="Enquiry actions">${tabs.map(([key, title]) => `<button type="button" aria-controls="sd-pane-${key}" data-sd-tab="${key}" ${pressed(initial === key)}>${title}</button>`).join('')}</div>
    ${tabs.map(([key, title, draw]) => `<div id="sd-pane-${key}" data-sd-pane="${key}" ${initial === key ? '' : 'hidden'}>${draw(m)}</div>`).join('')}
    <div class="sd-end"><span>Kept until ${dayLabel(webDay(m.expires || m.created + enquiryLifetime), { month: 'short', day: 'numeric', year: 'numeric' })}</span>
      <button type="button" class="sd-inline" id="sd-archive">${icon(archived ? 'refresh' : 'archive', 16)} ${archived ? 'Restore enquiry' : 'Archive'}</button></div>`,
  );
  let version = m.version;
  const change = async (data, message, origin, keepOpen = false) => {
    const result = await saveWeb({ id, version, ...data }, message, origin, keepOpen);
    if (result && keepOpen) version++;
    return result;
  };
  for (const button of $$('[data-sd-tab]', modal))
    button.onclick = () => {
      const key = button.dataset.sdTab;
      for (const btn of $$('[data-sd-tab]', modal)) btn.setAttribute('aria-pressed', String(btn === button));
      for (const pane of $$('[data-sd-pane]', modal)) pane.hidden = pane.dataset.sdPane !== key;
    };
  const archive = $('#sd-archive');
  archive.onclick = async () => {
    if (
      !archived &&
      !(await ask(
        'Archive this enquiry?',
        'Any reply link will stop working. You can restore the enquiry and its history from the Archived filter.',
        'Archive',
      ))
    )
      return;
    archive.disabled = true;
    try {
      await change(
        { action: 'status', status: archived ? 'restore' : 'archived' },
        archived ? 'Enquiry restored' : 'Enquiry archived',
        archive,
      );
    } catch (err) {
      toast(err.message);
    } finally {
      archive.disabled = false;
    }
  };
  if (archived) return;
  const plan = $('#sd-plan'),
    stageField = plan.elements.stage;
  stageField.onchange = () => {
    const resolved = ['won', 'closed'].includes(stageField.value);
    $('[data-reminder]', plan).hidden = resolved;
    $('[data-resolved]', plan).hidden = !resolved;
  };
  stageField.onchange();
  if ($('#sd-clear-date')) $('#sd-clear-date').onclick = () => (plan.elements.followUp.value = '');
  plan.onsubmit = (e) =>
    submitTask(e, (data, form) => change({ action: 'plan', ...data }, 'Project plan saved', form));
  const log = $('#sd-entry'),
    kind = log.elements.kind;
  kind.onchange = () => {
    $('[data-channel]', log).hidden = kind.value === 'note';
    $('[data-choice]', log).hidden = kind.value !== 'received';
    $('#sd-log-label').textContent = {
      note: 'Private note',
      received: 'Client’s message',
      sent: 'Your message',
    }[kind.value];
  };
  kind.onchange();
  log.onsubmit = (e) =>
    submitTask(e, (data, form) => change({ action: 'entry', ...data }, 'Update added to history', form));
  if (activeProject(m)) setupWebReply(m, change);
}

function setupWebReply(m, change) {
  const composer = $('#sd-compose');
  const field = $('#web-reply'),
    select = $('#web-suggestion'),
    link = $('#web-whatsapp'),
    copy = $('#copy-web-reply');
  const box = $('#sd-linkbox'),
    drafts = replySuggestions(m);
  let selectedReply = select.value,
    privateLink = '';
  const outgoing = () => {
    const include = privateLink && $('#sd-include', box)?.checked;
    return field.value.trim() + (include ? '\n\nYou can reply here too (one use only)\n' + privateLink : '');
  };
  const updateDraft = () => {
    drafts[selectedReply] = field.value;
    const valid = !!field.value.trim();
    copy.disabled = !valid;
    if (valid) {
      link.href = whatsLink(m.phone, outgoing());
      link.removeAttribute('aria-disabled');
    } else {
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
    }
  };
  function displayInvite() {
    const expires = webRecord(m.id)?.tracking?.inviteUntil;
    const active = expires > Date.now();
    box.innerHTML = `<div class="sd-between"><strong>${icon('chain', 17)} Client reply link</strong>
      <button class="sd-inline" type="button" id="sd-invite">${active ? 'Replace link' : 'Create link'}</button></div>
      <p class="hint">${active ? 'One use · Expires ' + webDate(expires) + '. ' + (privateLink ? 'Share only with this client.' : 'Replace this link if you need a new copy.') : 'Give this client a one-use link to reply directly to this enquiry. Valid for up to 14 days.'}</p>
      ${
        privateLink
          ? `<div class="sd-linkline"><input readonly aria-label="Client reply link" value="${esc(privateLink)}"><button type="button" class="sd-inline" id="sd-copy-link">${icon('copy', 15)} Copy link</button></div>
        <label class="sd-include"><input id="sd-include" type="checkbox" checked> Include link in my message</label>`
          : ''
      }
      ${active ? '<button class="sd-inline" type="button" id="sd-revoke">Disable link</button>' : ''}`;
    if (privateLink) {
      $('#sd-include', box).onchange = updateDraft;
      $('#sd-copy-link', box).onclick = () => copyText(privateLink);
    }
    const manageLink = async (action) => {
      const revoke = action === 'revoke';
      if (
        active &&
        !(await ask(
          revoke ? 'Disable the reply link?' : 'Replace the reply link?',
          'The current link will stop working immediately.',
          revoke ? 'Disable link' : 'Replace link',
        ))
      )
        return;
      const buttons = $$('button', box);
      for (const button of buttons) button.disabled = true;
      try {
        const result = await change(
          { action },
          revoke ? 'Reply link disabled' : 'Reply link ready',
          composer,
          true,
        );
        if (!result || !composer.isConnected) return;
        privateLink = result.replyToken
          ? (portable ? location.href.split('#')[0] : location.origin + '/steward') +
            '#steward-reply/' +
            m.reference +
            '/' +
            result.replyToken
          : '';
        displayInvite();
        updateDraft();
      } catch (err) {
        showError(composer, err.message);
      } finally {
        for (const button of buttons) button.disabled = false;
      }
    };
    $('#sd-invite', box).onclick = () => manageLink('invite');
    if (active) $('#sd-revoke', box).onclick = () => manageLink('revoke');
  }
  displayInvite();
  field.oninput = updateDraft;
  select.onchange = () => {
    selectedReply = select.value;
    field.value = drafts[selectedReply];
    updateDraft();
  };
  copy.onclick = () => copyText(outgoing());
  composer.onsubmit = (e) =>
    submitTask(e, async ({ text }, form) => {
      await change(
        { action: 'entry', kind: 'sent', channel: 'WhatsApp', text },
        'Sent reply saved to history',
        form,
      );
    });
  updateDraft();
}
Object.assign(actionMap, {
  'sd-page': async (el) => {
    if (!(await leaveWebSettings())) return;
    resetWebDashboard(el.dataset.page);
    webView.filter = el.dataset.filter || 'all';
    renderOwner();
    $('#sd-main').focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  },
  'sd-add': addWebEnquiry,
  'sd-more': () => {
    const start = webView.count;
    webView.count += 20;
    renderWebMessages();
    $$('#web-list .sd-row')[start]?.focus({ preventScroll: true });
  },
  'web-message': (el) => openWebMessage(el.dataset.id, el.dataset.tab),
});
