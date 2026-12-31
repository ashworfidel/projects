// Guides and shortcuts make the common jobs accessible in one place.
function studioReminder() {
  const n = board.requests?.filter((r) => r.status === 'new').length || 0;
  const cfg = board.config;
  if (n)
    return `<button type="button" class="quick-task" data-act="admin-tab" data-value="requests">${icon('inbox', 19)}
   <span>${n === 1 ? 'One client request needs your reply' : n + ' client requests need a reply'}</span> ${icon('next', 16)}</button>`;
  if (!cfg.services.some((s) => s.active && s.price !== null))
    return `<button type="button" class="quick-task" data-act="admin-tab" data-value="guide">${icon('help', 19)}
    <span>Setting up your studio? Open the step-by-step guide</span>${icon('next', 16)}</button>`;
  return '';
}
function showOwnerGuide() {
  const cfg = board.config;
  const tasks = [
    [
      'settings',
      'Set your name and contact details',
      'Enter your studio name, business WhatsApp and public location. Choose LRD or USD before entering prices.',
    ],
    [
      'services',
      'Add prices and services',
      'Enter a price beside each treatment. A blank amount lets a client ask for a quote. Use the pencil to change the duration.',
    ],
    [
      'hours',
      'Check the days you work',
      'Save your usual hours. Use a date exception for a day off, a holiday or an extra opening.',
    ],
    [
      'gallery',
      'Show your work',
      'Choose New design and add your best photo. Add the stages if you have them. Turn off sample designs when you’re ready.',
    ],
    [
      'designer',
      'Set extras and rewards',
      'Choose what clients can add to a set. Leave an extra at zero if it’s included. Turn on rewards only when you are ready to offer a discount.',
    ],
    ...(!portable
      ? [
          [
            'requests',
            'Reply to an idea',
            'Choose where the price applies. Include travel for home visits. Your client can then choose a time.',
          ],
        ]
      : []),
    [
      'appointments',
      'After the appointment',
      'Mark the visit complete and record any payment. Ask your client to select Leave a review. Send a private link if needed.',
    ],
    [
      'reviews',
      'Share a review',
      'Review a client’s comment before publishing it. You can take it down at any time.',
    ],
    ...(!portable
      ? [
          [
            'insights',
            'See what’s working',
            'Check the best performing sets, searches and requests. Only payments you record count as revenue.',
          ],
        ]
      : []),
    [
      'web',
      'Set up Steward’s website enquiries',
      'Open Steward’s dashboard. Choose Contact icons for WhatsApp, email and Facebook. Use Enquiries to read requests and plan replies.',
    ],
  ];
  $('#owner-view').innerHTML =
    `<p class="owner-sub">Tap any step to open that part of the dashboard. You can come back here anytime.</p>
  <div class="task-grid">${tasks
    .map(
      (
        [id, title, text],
        i,
      ) => `<button type="button" data-act="admin-tab" data-value="${id}" class="owner-card guide-row">
   <span class="guide-step">${pad(i + 1)}</span><span><strong>${esc(title)}</strong><small>${esc(text)}</small></span>${icon('next', 17)}</button>`,
    )
    .join('')}</div>`;
}
function paymentBox(v) {
  return `<form id="payment-form"><h3>${v.payment ? 'Payment recorded' : 'Record payment'}</h3>
  <p class="hint">${v.payment ? 'Received ' + price(v.payment.amount, v.currency) + '. Correct the amount below if needed.' : 'Enter the amount you received. This updates Insights and does not charge the client.'}</p>
  <div class="payment-controls"><label class="field">Amount (${v.currency})<input type="number" name="amount" step="${10 ** -currencyPlaces(v.currency)}" min="0" max="10000000000" required placeholder="Amount paid" value="${v.payment?.amount ?? v.price ?? ''}"></label>
   <button class="btn small" type="submit">${v.payment ? 'Update' : 'Record'} ${icon('check', 15)}</button></div>
   ${v.payment ? `<button class="link remove" type="button" data-act="clear-payment" data-id="${v.id}">${icon('refresh', 15)} Mark unpaid</button>` : ''}
   ${errorArea}</form>`;
}
function listenPayment(v) {
  $('#payment-form').onsubmit = (e) =>
    submitTask(e, async (data) => {
      await visitAction(v, 'payment', { amount: Number(data.amount) });
      openVisit(v.id);
      toast('Payment recorded');
    });
}
actionMap['clear-payment'] = async (el) => {
  const v = findVisit(el.dataset.id);
  if (
    !(await ask(
      'Mark this visit unpaid?',
      'This removes the amount from your recorded revenue. The appointment stays complete.',
      'Mark unpaid',
      true,
    ))
  )
    return;
  await visitAction(v, 'payment', { amount: null });
  openVisit(v.id);
  toast('Payment removed');
};
let inboxFilter = 'Open';
function showInbox() {
  const all = board.requests || [];
  const filter = {
    Open: (r) => !closedRequest(r),
    'Needs reply': (r) => r.status === 'new',
    'Quotes sent': (r) => r.status === 'quoted',
    Past: closedRequest,
    All: () => true,
  };
  const rows = all
    .filter(filter[inboxFilter])
    .sort((a, b) => Number(b.status === 'new') - Number(a.status === 'new') || b.updated - a.updated);
  $('#owner-view').innerHTML =
    `<p class="owner-sub">Send a price or ask a question. Guests see replies through their private link. Other clients see them in My account. A quote becomes an appointment when the client confirms a time.</p>
   <div class="filters inbox-filters">${Object.entries(filter)
     .map(
       ([key, fn]) =>
         `<button class="pill" type="button" data-act="filter-inbox" data-id="${key}" ${pressed(inboxFilter === key)}>${key} · ${all.filter(fn).length}</button>`,
     )
     .join('')}${rows.length ? `<span class="request-zone">${icon('time', 14)} ${esc(zoneLabel(board.config.studio.timeZone))}</span>` : ''}</div>
   <div id="inbox-list">${
     rows
       .map(
         (
           r,
         ) => `<button type="button" class="account-card request-line" data-act="request-detail" data-id="${r.id}">
     ${r.photo ? `<img src="/api/inspiration/${r.photo}" alt="" loading="lazy">` : r.design ? drawnHand(r.design, true) : pic(lookFor(r.lookId)?.image || serviceFor(r.serviceId, board.config)?.image || 'gel')}
     <div><strong>${esc(r.name)}</strong><p>${esc(r.service)} · ${esc(r.look || r.note || 'Reference photo')}</p>${r.quote ? `<small>${price(r.quote.amount, r.quote.currency)}</small>` : ''}</div>
     ${requestTimes(r, true)}
     ${requestBadge(r, true)}${icon('next', 18)}</button>`,
       )
       .join('') ||
     `<div class="empty"><div class="empty-icon">${icon('inbox', 26)}</div><h3>${inboxFilter === 'Open' ? 'You’re all caught up' : 'No matching requests'}</h3><p>New photo and design requests will appear here.</p></div>`
   }</div>`;
}
actionMap['filter-inbox'] = (el) => {
  inboxFilter = el.dataset.id;
  showInbox();
};

function showDesignerSettings() {
  const cfg = board.config;
  const { options: items, loyalty } = cfg.designer;
  const currency = cfg.studio.currency;
  $('#owner-view').innerHTML = `<form id="manage-designer" class="stack">
   <section class="owner-card">
      <h2>Visit rewards</h2>
      <p class="hint">Signed-in clients earn one stamp per completed visit. When they have enough, they can use a discount on their next priced service. Cancelling that booking returns their stamps.</p>
      <label class="check enable-rewards"><input type="checkbox" name="enabled" ${loyalty.enabled ? 'checked' : ''}> Offer a loyalty discount</label>
      <div class="fields">
        <label class="field">Completed visits needed<input type="number" name="goal" min="1" max="50" value="${loyalty.goal}" required></label>
        <label class="field">Discount (%)<input type="number" name="percent" min="1" max="100" required value="${loyalty.percent}"></label>
      </div>
      <div class="reward-sample" aria-live="polite"></div>
      <small>Changing these settings affects unused stamps. Prices on existing appointments stay the same.</small>
   </section>
   <section class="owner-card design-rates">
      <h2>Design options</h2>
      <p class="hint">Tick the options you offer. Set the extra charge for the whole set in ${currency}. Leave it at zero if the service price already covers it. Keep one option available in each group.</p>
      ${designGroups
        .map(
          (group) => `<details class="designer-group" ${group === 'shape' ? 'open' : ''}>
        <summary>${designTitles[group]}<small>${Object.values(items[group]).filter((x) => x.active).length} available</small>${icon('chevronDown', 17)}</summary>
        <div class="charge-grid">
        ${Object.entries(designLabels[group])
          .map(
            ([key, label]) => `<div class="charge">
          <label class="check"><input type="checkbox" name="use-${group}-${key}" ${items[group][key].active ? 'checked' : ''}>${group === 'colour' ? `<i style="background:${palette[key][1]}"></i>` : ''}${label}</label>
          <label><span>+ ${currency}</span><input class="control" aria-label="${label} extra charge in ${currency}" name="fee-${group}-${key}" type="number" inputmode="decimal" min="0" max="10000000000" step="${10 ** -currencyPlaces(currency)}" value="${items[group][key].fee}" placeholder="0"></label>
        </div>`,
          )
          .join('')}</div>
      </details>`,
        )
        .join('')}
   </section>
   <div class="save-row">${errorArea}<button type="submit" class="btn">Save options &amp; rewards ${icon('check', 17)}</button></div>
 </form>`;
  const form = $('#manage-designer');
  const summary = () => {
    const values = Object.fromEntries(new FormData(form));
    $('.reward-sample', form).textContent = values.enabled
      ? 'After ' +
        values.goal +
        (Number(values.goal) === 1 ? ' visit, give ' : ' visits, give ') +
        values.percent +
        '% off the next priced booking.'
      : 'Rewards are off. No discounts will be offered.';
    for (const group of $$('.designer-group', form))
      $('summary small', group).textContent = $$('input:checked', group).length + ' available';
  };
  form.oninput = summary;
  summary();
  form.onsubmit = (e) =>
    submitTask(e, async (values) => {
      const data = studioOptions();
      data.loyalty = {
        enabled: !!values.enabled,
        goal: Number(values.goal),
        percent: Number(values.percent),
      };
      for (const group of designGroups)
        for (const key of Object.keys(designLabels[group])) {
          const suffix = group + '-' + key;
          data.options[group][key] = {
            active: !!values['use-' + suffix],
            fee: Number(values['fee-' + suffix]),
          };
        }
      await updateConfig('designer', data, 'Options and rewards saved');
    });
}
let insightDays = 30,
  insightRows,
  rankingBy = 'completed',
  reportGeneration = 0;
const measures = {
  completed: 'Completed',
  paid: 'Paid',
  bookings: 'Booked',
  requests: 'Requested',
  saves: 'Saved',
  views: 'Viewed',
};
function showInsights() {
  const generation = ++reportGeneration;
  const area = $('#owner-view');
  area.innerHTML = `<div class="report-head"><div class="filters">${[7, 30, 90].map((n) => `<button class="pill" data-act="period" type="button" data-id="${n}" ${pressed(insightDays === n)}>${n} days</button>`).join('')}</div><small id="report-dates"></small></div>
   <div id="report" aria-live="polite"><p class="hint">Loading your report…</p></div>`;
  request('/admin/insights?days=' + insightDays)
    .then((data) => {
      if (!area.isConnected || generation !== reportGeneration || ownerTab !== 'insights') return;
      insightRows = data;
      drawReport(data);
    })
    .catch((err) => {
      if (area.isConnected && $('#report', area))
        $('#report', area).innerHTML =
          `<div class="empty">${esc(err.message)} <button type="button" class="link" data-act="refresh-owner">Try again</button></div>`;
    });
}
function barList(title, list, empty, subtitle = '', limit = 8) {
  const bars = (rows) =>
    rows
      .map(
        (item) =>
          `<li><div class="between"><span>${esc(item.label)}</span><strong>${item.count}</strong></div><i><b style="width:${(item.count / list[0].count) * 100}%"></b></i></li>`,
      )
      .join('');
  return `<section class="owner-card report-card"><h3>${title}</h3>
   ${subtitle ? `<p class="hint">${subtitle}</p>` : ''}
   ${
     list.length
       ? `<ol class="bar-list">${bars(list.slice(0, limit))}</ol>
    ${list.length > limit ? `<details><summary>Show ${list.length - limit} more</summary><ol class="bar-list">${bars(list.slice(limit))}</ol></details>` : ''}`
       : `<p class="report-empty">${empty}</p>`
   }</section>`;
}
function rankingContent(stats) {
  const list = [...stats.rankings].sort((a, b) => b[rankingBy] - a[rankingBy]);
  const winner = list.find((row) => row[rankingBy]);
  const rows = (
    items,
    services = false,
  ) => `<div class="ranking-scroll" role="region" aria-label="${services ? 'Service' : 'Design'} performance" tabindex="0">
   <table class="ranking-table ${services ? 'service-ranking' : ''}"><thead><tr><th>${services ? 'Service' : 'Design'}</th>
   ${(services ? ['requests', 'bookings', 'completed', 'paid'] : ['views', 'saves', 'requests', 'bookings', 'completed', 'paid']).map((id) => `<th class="${!services && rankingBy === id ? 'sort-key' : ''}">${measures[id]}</th>`).join('')}</tr></thead>
   <tbody>${items
     .map(
       (
         row,
       ) => `<tr><th scope="row">${esc(row.name)}${row.why.length ? `<small>Clients chose it for ${esc(row.why[0].label.toLowerCase())} (${row.why[0].count})</small>` : ''}</th>
    ${(services ? ['requests', 'bookings', 'completed', 'paid'] : ['views', 'saves', 'requests', 'bookings', 'completed', 'paid']).map((id) => `<td data-metric="${measures[id]}" class="${!services && rankingBy === id ? 'sort-key' : ''}">${row[id]}</td>`).join('')}</tr>`,
     )
     .join('')}</tbody>
   </table></div>`;
  return `<div class="report-head"><h2>Top nail designs</h2><label class="sort-choice">Rank by <select aria-label="Rank by" class="control" id="rank-order">${options(Object.entries(measures), rankingBy)}</select></label></div>
   ${winner ? `<p class="leader">${icon('star', 17, true)} <strong>${esc(winner.name)}</strong><span>${measures[rankingBy]} ${winner[rankingBy]} time${winner[rankingBy] === 1 ? '' : 's'}</span></p>` : ''}
   <p class="hint">Custom sets are grouped by colour and shape. Views and saves count actions by visitors who allow analytics. Clients can choose to share their reasons. Paid counts completed visits with a recorded payment.</p>
   ${list.length ? rows(list) : '<p class="report-empty">Open a look with analytics enabled, request a quote or book a design to see it here.</p>'}
   ${stats.services.length ? `<h3>Services</h3>${rows(stats.services, true)}` : ''}`;
}
function renderRanks() {
  const area = $('#ranking');
  area.innerHTML = rankingContent(insightRows);
  $('#rank-order').onchange = (e) => {
    rankingBy = e.target.value;
    renderRanks();
    $('#rank-order').focus({ preventScroll: true });
  };
}
function trafficTrend(data) {
  const width = data.range > 30 ? 7 : data.range > 7 ? 3 : 1;
  const groups = [];
  for (let i = 0; i < data.range; i += width) {
    const slice = data.trend.slice(i, i + width);
    const short = (day) => dayLabel(day, { month: 'short', day: 'numeric' });
    groups.push({
      label: short(slice[0].day) + (slice.length > 1 ? ' – ' + short(slice.at(-1).day) : ''),
      sessions: slice.reduce((sum, d) => sum + d.sessions, 0),
      bookings: slice.reduce((sum, d) => sum + d.bookings, 0),
    });
  }
  const max = Math.max(1, ...groups.flatMap((row) => [row.sessions, row.bookings]));
  return `<section class="owner-card trend"><div class="report-head"><h2>Traffic and bookings</h2>
   <span class="chart-legend"><i></i>Site visits <i></i>Bookings</span></div>
   ${
     max === 1 && !data.sessions && !data.bookings
       ? '<p class="report-empty">Your first visits and appointments will appear here.</p>'
       : `<div class="trend-bars">${groups
           .map(
             (
               g,
               i,
             ) => `<button type="button" aria-label="${g.label}, ${g.sessions} site visit${g.sessions === 1 ? '' : 's'} and ${g.bookings} booking${g.bookings === 1 ? '' : 's'}" data-act="trend-value" data-id="${i}">
        <span><i style="height:${(g.sessions / max) * 100}%"></i><b style="height:${(g.bookings / max) * 100}%"></b></span><small>${g.label.split(' – ')[0]}</small></button>`,
           )
           .join('')}</div>
       <p class="hint" id="chart-value">Choose a bar to see totals for those dates.</p>`
   }
 </section>`;
}

function drawReport(data) {
  const money = (rows) => rows.map((row) => price(row.count, row.label)).join(' + ') || price(0);
  $('#report-dates').textContent =
    dayLabel(data.since, { month: 'short', day: 'numeric' }) +
    ' – ' +
    dayLabel(data.today, { day: 'numeric', month: 'short', year: 'numeric' });
  const cards = [
    ['Payments received', money(data.revenue), 'Only amounts recorded in completed appointments'],
    [
      'Completed visits',
      data.completed,
      data.clients + (data.clients === 1 ? ' client · ' : ' clients · ') + data.repeat + ' returning',
    ],
    [
      'New bookings',
      data.bookings,
      'Booked value ' + money(data.bookedValue) + ' · ' + data.cancelled + ' cancelled',
    ],
    ['Design requests', data.requests, 'From customer accounts'],
    [
      'Visitors',
      data.visitors,
      data.sessions +
        (data.sessions === 1 ? ' site visit · ' : ' site visits · ') +
        data.pages +
        (data.pages === 1 ? ' page load' : ' page loads'),
    ],
    [
      'Site searches',
      data.searchCount,
      data.opened +
        ' tried the designer · ' +
        data.bookingStarts +
        (data.bookingStarts === 1 ? ' booking start' : ' booking starts'),
    ],
  ];
  $('#report').innerHTML =
    `<div class="report-numbers">${cards.map(([title, value, description]) => `<div><span>${title}</span><strong>${esc(value)}</strong><small>${esc(description)}</small></div>`).join('')}</div>
   ${data.missing ? `<button class="quick-task" type="button" data-act="unpaid">${icon('list', 18)}<span>${data.missing} completed visit${data.missing === 1 ? ' has' : 's have'} no recorded payment. Review visits</span>${icon('next', 17)}</button>` : ''}
   <p class="membership-totals">${icon('user', 16)} <strong>${data.membership.total} customer account${data.membership.total === 1 ? '' : 's'}</strong> · ${data.membership.recent} new in this period</p>
   <p class="owner-sub">Booked value covers priced bookings made in this period, excluding cancellations. Revenue follows the date you recorded the payment. ${data.redeemed} loyalty reward${data.redeemed === 1 ? '' : 's'} used on completed visits.</p>
   ${trafficTrend(data)}
   <section class="owner-card ranking" id="ranking"></section>
   <div class="report-grid">
    ${barList('Client preferences', data.motives, 'Clients can share what drew them to a design.', 'Reasons selected on requests and bookings.')}
    ${barList('Most chosen details', data.choices, 'Custom shapes, shades, finishes and details will appear here.')}
    ${barList('Occasions', data.occasions, 'No occasions shared yet.')}
    ${barList('Client counties', data.counties, 'No counties shared yet.', 'From voluntary answers on requests and bookings.')}
   </div>
   <h2 class="report-title">Where visits come from</h2>
   <p class="owner-sub">Visitors are browsers that agreed to analytics. A visit ends after 30 minutes of inactivity or at midnight. Location is approximate. Local tests do not show real places.</p>
   <div class="report-grid">
    ${barList('Sources', data.sources, 'No visits counted yet.', 'Social apps can hide the source. Use a labelled link below for a clearer count.')}
    ${barList('Countries', data.countries, 'No country data yet.')}
    ${barList('Areas and cities', data.places, 'Location is available on the hosted site when the network provides it.', 'Where available, Liberian visits show a county.')}
    <section class="owner-card report-card"><h3>Share by channel</h3><p class="hint">Copy the link for each profile to count visits from that channel. ${!siteBase().startsWith('https://') ? 'These links work on this Mac until you publish the site.' : ''}</p>
      <div class="channel-links">${['Instagram', 'Facebook', 'WhatsApp'].map((label) => `<button type="button" class="link" data-act="copy" data-value="${esc(siteBase() + '/?utm_source=' + label.toLowerCase())}">${icon(label.toLowerCase(), 16)} ${label} ${icon('copy', 16)}</button>`).join('')}</div>
    </section>
   </div>
   <h2 class="report-title">What people search for</h2>
   <p class="owner-sub">Only recognised nail terms are listed. Search totals may be higher. Searches without matches can suggest new designs or gallery keywords.</p>
   <div class="report-grid">
     ${barList('Search phrases', data.searches, 'No recognised phrases yet.')}
     ${barList('No matching results', data.misses, 'No unmatched nail phrases yet.')}
     ${barList('Gallery filters', data.filters, 'Styles and shapes visitors filter by will appear here.')}
   </div>`;
  renderRanks();
}
Object.assign(actionMap, {
  period: (el) => {
    insightDays = Number(el.dataset.id);
    showInsights();
  },
  'trend-value': (el) => {
    for (const b of $$('.trend-bars button')) b.setAttribute('aria-pressed', String(b === el));
    $('#chart-value').textContent = el.getAttribute('aria-label');
  },
  unpaid: () => {
    const items = board.visits.filter(
      (v) =>
        v.status === 'completed' &&
        !v.payment &&
        v.completedAt &&
        clockAt(site.studio.timeZone, v.completedAt).day >= insightRows.since,
    );
    openModal(
      'compact',
      `${closeButton()}<h2 id="modal-title">Check payments</h2><p>Choose an appointment to record what the client paid.</p>
      ${items.map((v) => `<button class="result" data-act="visit" type="button" data-id="${v.id}"><span>${esc(v.name)}<small>${dayLabel(v.day)} · ${esc(v.service)}</small></span>${icon('next', 16)}</button>`).join('')}`,
    );
  },
});
