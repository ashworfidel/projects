// The owner dashboard supplies the same models for the server and portable preview.
Object.assign(iconPaths, {
  folder:
    '<path d="M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M3 10h18"/>',
  wallet: '<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M3 9h18M7 15h4"/>',
});
const webProjects = () => board.web?.projects || [];
const openDelivery = () => webProjects().find((p) => p.id === webView.projectId);
const projectCash = (cents, currency) => (cents == null ? 'Set price' : webMoney(cents / 100, currency));
const projectDay = (day) => dayLabel(day, { month: 'short', day: 'numeric', year: 'numeric' });
const projectStageName = (p) => (delivered(p) ? 'Delivered' : deliverySteps[p.completed.length]);
const projectTimingLabel = (p) => {
  if (delivered(p)) return 'Delivered ' + projectDay(webDay(p.completed.at(-1)));
  if (!p.due) return 'No target date';
  return (p.due < board.today ? 'Overdue · ' : 'Due ') + projectDay(p.due);
};
const deliveryBadge = (p) => (p.demo ? '<span class="sp-test">Test project</span>' : '');
const projectSummary = (p) => {
  const { paid, due } = deliveryBalance(p);
  return `<dl class="sp-figures">
    <div><dt>Agreed price</dt><dd>${p.price == null ? 'Not set' : projectCash(p.price, p.currency)}</dd></div>
    <div><dt>Paid</dt><dd>${p.price == null ? '—' : projectCash(paid, p.currency)}</dd></div>
    <div><dt>Balance due</dt><dd>${due == null ? '—' : projectCash(due, p.currency)}</dd></div>
    </dl>`;
};
const stepHints = [
  'Confirm the pages, features and content with the client.',
  'Get approval for the layout, colours and type.',
  'Build the pages, forms and integrations.',
  'Check the site on phones and computers. Test the complete customer journey.',
  'Share the website with the client and confirm the final changes.',
  'Publish the site and hand over access and instructions.',
];
function showWebProjects() {
  const project = openDelivery();
  if (project) return showProjectDetail(project);
  const rows = webProjects();
  const root = $('#owner-view');
  if (!rows.length) {
    root.innerHTML = `<section class="sd-panel">${webBlank(
      'folder',
      'Start with a won enquiry',
      'Open an enquiry and choose Plan. Set the stage to Won and save it to start tracking delivery and payments.',
      webNavButton('inbox', 'View enquiries'),
    )}</section>`;
    return;
  }
  const totals = Object.entries(deliveryTotals(rows));
  root.innerHTML = `<div class="sp-work">
    ${
      totals.length
        ? `<section class="sp-totals"><h2>Client totals</h2>
      ${totals
        .map(
          ([currency, t]) => `<dl class="sp-figures">
        <div><dt>Agreed</dt><dd>${projectCash(t.price, currency)}</dd></div>
        <div><dt>Paid</dt><dd>${projectCash(t.paid, currency)}</dd></div>
        <div><dt>Balance due</dt><dd>${projectCash(t.due, currency)}</dd></div></dl>`,
        )
        .join('')}
      <p>All priced client projects, including delivered websites. Test projects are excluded.</p></section>`
        : ''
    }
    <div class="sp-filter"><label>${icon('search', 18)}<input type="search" id="sp-search" aria-label="Search projects" placeholder="Search by client, business or reference" value="${esc(webView.search)}"></label>
    <select id="sp-filter" aria-label="Filter projects">${options(
      [
        ['all', 'All projects'],
        ['building', 'In progress'],
        ['delivered', 'Delivered'],
        ['balance', 'Balance due'],
        ['late', 'Overdue'],
        ['demo', 'Test projects'],
      ],
      webView.filter,
    )}</select></div>
    <div class="sp-list" id="sp-list"></div></div>`;
  $('#sp-search').oninput = (e) => {
    webView.search = e.target.value;
    renderProjectRows();
  };
  $('#sp-filter').onchange = (e) => {
    webView.filter = e.target.value;
    renderProjectRows();
  };
  renderProjectRows();
}
function renderProjectRows() {
  const { filter, search } = webView;
  const matches = webProjects().filter((p) => {
    if (
      search.trim() &&
      !matchesWords([p.name, p.business, p.reference, projectLabel(p.type)].join(' '), search)
    )
      return false;
    if (filter === 'building') return !delivered(p);
    if (filter === 'delivered') return delivered(p);
    if (filter === 'balance') return deliveryBalance(p).due > 0;
    if (filter === 'late') return !delivered(p) && p.due && p.due < board.today;
    if (filter === 'demo') return p.demo;
    return true;
  });
  $('#sp-list').innerHTML = matches.length
    ? matches
        .map(
          (p) => `<button class="sd-panel sp-row" type="button" data-act="sp-open" data-id="${esc(p.id)}">
    <span class="sp-identity"><span class="sp-caption">${esc(projectLabel(p.type))} ${deliveryBadge(p)}</span>
    <strong>${esc(p.business || p.name)}</strong><span>${esc(p.business ? p.name : p.reference)}</span></span>
    <span class="sp-status"><span><b>${projectStageName(p)}</b><strong>${deliveryPercent(p)}%</strong></span>
      <span class="sp-track"><i style="width:${deliveryPercent(p)}%"></i></span>
      <span class="${!delivered(p) && p.due && p.due < board.today ? 'sp-late' : ''}">${projectTimingLabel(p)}</span></span>
    <span class="sp-row-cash">${p.price == null ? 'Agreed price' : deliveryBalance(p).due ? 'Balance due' : 'Paid in full'}<strong>${p.price == null ? 'Set price' : projectCash(deliveryBalance(p).due || p.price, p.currency)}</strong></span>
    <span class="sp-go">${icon('right', 19)}</span>
  </button>`,
        )
        .join('')
    : `<div class="sd-panel">${webBlank('search', 'No matching projects', 'Choose another filter or search for a different client.')}</div>`;
}
function paymentHistory(p) {
  if (!p.payments.length)
    return `<p class="sp-help">No payments recorded. Add a deposit or instalment once you’ve received it.</p>`;
  return `<ul class="sp-payments">${[...p.payments]
    .sort((a, b) => b.day.localeCompare(a.day) || b.created - a.created)
    .map(
      (entry) =>
        `<li><div class="sp-paidrow">
      <div><strong class="${entry.voided ? 'sp-voided' : ''}">${projectCash(entry.amount, entry.currency)}</strong>
        <span>${esc(entry.method)} · ${projectDay(entry.day)}</span></div>
      ${entry.voided ? '<span class="sp-test">Voided</span>' : `<button class="sd-inline" type="button" data-act="sp-edit" data-form="void-payment" data-key="${esc(entry.key)}" aria-label="Void payment of ${projectCash(entry.amount, entry.currency)} from ${projectDay(entry.day)}">Void</button>`}
      </div>
      ${entry.receipt ? `<p>Receipt ${esc(entry.receipt)}</p>` : ''}
      ${entry.note ? `<p>${esc(entry.note)}</p>` : ''}
      ${entry.voided ? `<p>Voided ${projectDay(webDay(entry.voided))} · ${esc(entry.reason)}</p>` : ''}</li>`,
    )
    .join('')}</ul>`;
}
function projectLog(p) {
  const activities = [...p.history, { at: p.created, title: 'Project opened' }];
  for (const rec of p.payments) {
    const money = projectCash(rec.amount, rec.currency);
    activities.push({
      at: rec.created,
      title: 'Payment recorded · ' + money,
      text: rec.method + ' on ' + projectDay(rec.day),
    });
    if (rec.voided) activities.push({ at: rec.voided, title: 'Payment voided · ' + money, text: rec.reason });
  }
  return activities
    .sort((a, b) => b.at - a.at)
    .map(
      (e) => `<article>
    <div class="sd-between"><strong>${esc(e.title)}</strong><time>${esc(webDate(e.at))}</time></div>
    ${e.text ? `<p>${esc(e.text)}</p>` : ''}</article>`,
    )
    .join('');
}
function showProjectDetail(p) {
  const { paid, due } = deliveryBalance(p),
    done = delivered(p),
    index = p.completed.length;
  const stage = projectStageName(p),
    step = deliverySteps[index];
  const linked = webRecord(p.id);
  const late = !done && p.due && p.due < board.today;
  $('#owner-view').innerHTML = `<div class="sp-work sp-detail">
    <div class="sp-head"><button type="button" class="sd-inline" data-act="sp-back">${icon('left', 16)} All projects</button>
      <div class="sd-actions">${linked ? `<button type="button" class="sd-inline" data-act="web-message" data-tab="history" data-id="${esc(p.id)}">View enquiry ${icon('next', 15)}</button>` : ''}
      <button type="button" class="sd-inline" data-act="sp-edit" data-form="details">${icon('settings', 16)} Edit details</button></div>
    </div>
    <section class="sp-cover">
      <div class="sp-identity"><span class="sp-caption">${esc(projectLabel(p.type))} · ${esc(p.reference)} ${deliveryBadge(p)}</span>
        <h2>${esc(p.business || p.name)}</h2><p>${p.business ? esc(p.name) + ' · ' : ''}<span class="${late ? 'sp-late' : ''}">${projectTimingLabel(p)}</span></p>
      </div>
      ${projectSummary(p)}
      <div class="sp-cover-foot">
        <span>${p.demo ? 'Test payments stay out of client totals.' : p.price == null ? 'Set an agreed price to record payments.' : !due ? 'Payments match the agreed price.' : paid ? 'Partly paid' : 'Waiting for first payment'}</span>
        ${p.price == null ? '<button type="button" class="sd-button" data-act="sp-edit" data-form="details">Set agreed price ' + icon('right', 16) + '</button>' : due > 0 ? '<button type="button" class="sd-button" data-act="sp-edit" data-form="payment">' + icon('plus', 17) + ' Record payment</button>' : '<strong>' + icon('check', 17) + ' Paid in full</strong>'}
      </div>
    </section>
    <div class="sp-columns">
      <section class="sd-panel sp-progress">
        <header><h2>Website progress</h2><strong>${deliveryPercent(p)}%</strong></header>
        <div class="sp-inner"><div class="sp-track" role="progressbar" aria-label="Website progress" aria-valuenow="${deliveryPercent(p)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${deliveryPercent(p)}%"></i></div>
        <ol>${deliverySteps
          .map(
            (
              label,
              i,
            ) => `<li class="${i < index ? 'is-finished' : i === index ? 'is-next' : ''}" ${i === index ? 'aria-current="step"' : ''}>
          <span>${i < index ? icon('check', 15) : i + 1}</span><div><strong>${label}</strong>
          ${i === index ? `<p>${stepHints[i]}</p>` : ''}</div>
          ${i < index ? `<time>${projectDay(webDay(p.completed[i]))}</time>` : i === index ? '<b>Current</b>' : ''}</li>`,
          )
          .join('')}</ol>
        ${
          done
            ? `<p class="sp-finish">${icon('seal', 18)} Website delivered${due > 0 ? ' · Payment outstanding' : p.price == null ? ' · Price not set' : ''}</p>`
            : `<button type="button" class="sd-button" data-act="sp-edit" data-form="milestone">${icon('check', 17)} ${step === 'Delivery' ? 'Mark delivered' : 'Complete ' + stage.toLowerCase()}</button>`
        }
        ${index > 0 ? `<button type="button" class="sd-inline sp-reopen" data-act="sp-edit" data-form="reopen-step">Reopen ${deliverySteps[index - 1].toLowerCase()}</button>` : ''}</div>
      </section>
      <div class="sp-side">
        <section class="sd-panel"><header><h2>Payments</h2><span>${due === 0 ? 'Paid in full' : paid ? 'Partly paid' : 'No payments'}</span></header>${paymentHistory(p)}</section>
        <section class="sd-panel"><header><h2>Project history</h2><button type="button" class="sd-inline" data-act="sp-edit" data-form="note">${icon('plus', 15)} Add note</button></header>
          <div class="sd-history sp-history">${projectLog(p)}</div></section>
      </div>
    </div></div>`;
}

function deliveryForm(p, operation, key) {
  const { due, paid } = deliveryBalance(p);
  const step = deliverySteps[p.completed.length];
  const noteBox = (label = 'Note (optional)', required = false) =>
    `<label class="field">${label}<textarea name="note" maxlength="800" rows="3" ${required ? 'required' : ''}></textarea></label>`;
  const projectAmountInput = 'type="number" step="0.01" min="0.01" inputmode="decimal"';
  switch (operation) {
    case 'details': {
      const quote = webRecord(p.id)?.tracking;
      const initialPrice = p.price != null ? (p.price / 100).toFixed(2) : (quote?.quote ?? '');
      const currency =
        p.currency || quote?.currency || (board.config.studio.currency === 'USD' ? 'USD' : 'LRD');
      return {
        title: 'Project details',
        submit: 'Save details',
        success: 'Project details saved',
        html: `${p.price == null && quote?.quote ? '<p class="hint">The original quote is filled in. Confirm the price with your client before saving.</p>' : ''}
        <div class="sd-pair">
          <label class="field">Agreed price<input name="price" ${projectAmountInput} max="9999999999.99" placeholder="Amount" value="${esc(initialPrice)}" ${paid ? 'required' : ''}></label>
          <label class="field">Currency<select name="currency" ${paid ? 'disabled' : ''}>${options(['USD', 'LRD'], currency)}</select></label></div>
        <label class="field">Target delivery date (optional)<input type="date" name="due" value="${esc(p.due)}"></label>
        <label class="sp-check"><input type="checkbox" name="demo" ${p.demo ? 'checked' : ''} ${p.payments.length ? 'disabled' : ''}>
          <span><strong>Test project</strong><small>Exclude payments and balances from client totals. This setting locks after the first payment.</small></span></label>`,
        payload: (form) => ({
          ...form,
          demo: p.payments.length ? p.demo : form.demo === 'on',
          currency: paid ? p.currency : form.currency,
        }),
      };
    }
    case 'payment': {
      const requestKey = randomKey();
      return {
        title: 'Record payment',
        submit: 'Save payment',
        success: 'Payment recorded',
        html: `<p class="sp-remains">Balance due <strong>${projectCash(due, p.currency)}</strong></p>
          <div class="sd-pair">
          <label class="field">Amount received (${p.currency})<input required name="amount" ${projectAmountInput} max="${(due / 100).toFixed(2)}" placeholder="0.00"></label>
          <label class="field">Date received<input type="date" required name="day" max="${board.today}" value="${board.today}"></label></div>
          <label class="field">Payment method<select name="method" required>${options([['', 'Select a method'], ...receiptMethods], '')}</select></label>
          <label class="field">Receipt reference (optional)<input name="receipt" autocomplete="off" maxlength="80"></label>
          ${noteBox()}
          <p class="hint">${p.demo ? 'This is a test entry. It stays out of client totals.' : 'Only record money already received. This does not charge the client.'} Keep PINs and account numbers out of notes.</p>`,
        payload: (form) => ({ ...form, currency: p.currency, key: requestKey }),
      };
    }
    case 'void-payment': {
      const payment = p.payments.find((item) => item.key === key && !item.voided);
      if (!payment) return;
      return {
        title: 'Void payment?',
        submit: 'Void payment',
        success: 'Payment voided and balance updated',
        html: `<p class="sp-remains">${projectDay(payment.day)} <strong>${projectCash(payment.amount, payment.currency)}</strong></p>
          <p class="hint">This corrects the balance and keeps the original entry in Payments. It does not issue a refund.</p>
          <label class="field">Reason for correction<textarea name="reason" required maxlength="240" rows="3"></textarea></label>`,
        payload: (form) => ({ ...form, key }),
      };
    }
    case 'milestone': {
      if (!step) return;
      const final = step === 'Delivery';
      return {
        title: final ? 'Mark website delivered?' : 'Complete ' + step.toLowerCase() + '?',
        submit: final ? 'Confirm delivery' : 'Mark complete',
        success: final ? 'Website marked delivered' : step + ' completed',
        html: `<p class="hint">${stepHints[p.completed.length]} ${final ? 'The delivery date will be recorded today.' : 'Next up is ' + deliverySteps[p.completed.length + 1].toLowerCase() + '.'}</p>
        ${final && due !== 0 ? `<p class="sp-remains">${due == null ? 'No price has been set.' : 'Still due after delivery'} <strong>${due == null ? '' : projectCash(due, p.currency)}</strong></p>` : ''}
        ${noteBox('Feedback or handover notes (optional)')}
        ${final ? `<label class="sp-check"><input type="checkbox" name="confirmed" required><span>${p.demo ? 'Confirm a simulated handover for this test project.' : 'I handed the website over to the client.'}</span></label>` : ''}`,
        payload: (form) => ({ ...form, step, confirmed: form.confirmed === 'on' }),
      };
    }
    case 'reopen-step': {
      const label = deliverySteps[p.completed.length - 1];
      if (!label) return;
      return {
        title: 'Reopen ' + label.toLowerCase() + '?',
        submit: 'Reopen step',
        success: label + ' reopened',
        html: `<p class="hint">This will move progress back one step. Your payments and history will stay in place.</p>${noteBox()}`,
      };
    }
    case 'note':
      return {
        title: 'Add progress note',
        submit: 'Save note',
        success: 'Note saved',
        html: `${noteBox('Progress or client feedback', true)}<p class="hint">For the owner only. Nothing will be sent to the client.</p>`,
      };
  }
}
function editDelivery(el) {
  const p = openDelivery();
  if (!p) return;
  const operation = el.dataset.form;
  const view = deliveryForm(p, operation, el.dataset.key);
  if (!view) return;
  openModal(
    'compact sd-dialog',
    `${closeButton()}<div class="sd-kicker">${esc(p.reference)}${p.demo ? ' · Test project' : ''}</div>
    <h2 id="modal-title">${esc(view.title)}</h2><p class="sp-form-for">${esc(p.business || p.name)}</p>
    <form class="sd-editor" id="sp-form">${view.html}${errorArea}
    <button type="submit" class="sd-button">${esc(view.submit)} ${icon('check', 17)}</button></form>`,
  );
  $('#sp-form').onsubmit = (e) =>
    submitTask(e, async (data, form) => {
      const fields = view.payload ? view.payload(data) : data;
      const saved = await saveWeb(
        { ...fields, action: 'project', operation, id: p.id, version: p.version },
        view.success,
        form,
      );
      if (saved) $('#sd-main')?.focus({ preventScroll: true });
    });
}
function showDeliveryPage(id) {
  if (modal.open) closeModal();
  if (webView.page !== 'projects') resetWebDashboard('projects');
  webView.projectId = id;
  renderOwner();
  $('#sd-main').focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: 'instant' });
}
Object.assign(actionMap, {
  'sp-open': (el) => showDeliveryPage(el.dataset.id),
  'sp-back': () => showDeliveryPage(''),
  'sp-edit': editDelivery,
});
