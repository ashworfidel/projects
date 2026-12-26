const requestStates = {
  new: 'Awaiting studio',
  question: 'Needs your reply',
  quoted: 'Price ready',
  booked: 'Booked',
  closed: 'Closed',
};
function requestBadge(r, owner = false) {
  const title = owner
    ? { new: 'Needs reply', question: 'Waiting for client', quoted: 'Quote sent' }[r.status]
    : null;
  return `<span class="status request-${r.status}">${title || requestStates[r.status]}</span>`;
}
const friendlyDate = (t) =>
  new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', timeZone: site.studio.timeZone }).format(t);
const countyName = (id) => counties[id] || (id === 'outside' ? 'Outside Liberia' : '');
function imagePicker(id = 'reference', existing = '') {
  if (portable) return '';
  return `<div class="reference-upload full">
    <label class="photo-target">
      <span class="reference-thumb">${existing ? `<img src="${esc(existing)}" alt="">` : icon('photo', 25)}</span>
      <span><strong>${existing ? 'Replace photo' : 'Add an inspiration photo'}</strong>
        <small>Optional · Only you and the studio can view this.</small></span>${icon('plus', 18)}
      <input type="file" id="${id}" accept="image/jpeg,image/png,image/webp,image/avif" aria-label="Inspiration photo">
    </label>
    <button type="button" class="link remove remove-upload" ${existing ? '' : 'hidden'}>${icon('trash', 15)} Remove photo</button>
 </div>`;
}
function listenReference(form, state) {
  const input = $('.photo-target input', form);
  if (!input) return;
  const box = input.closest('.reference-upload'),
    clear = $('.remove-upload', box);
  function change(image) {
    state.image = image;
    clear.hidden = !image;
    $('.reference-thumb', box).innerHTML = image
      ? `<img src="${image}" alt="Your inspiration">`
      : icon('photo', 25);
    $('strong', box).textContent = image ? 'Replace photo' : 'Add an inspiration photo';
  }
  clear.onclick = () => {
    input.value = '';
    change('');
  };
  input.onchange = async () => {
    if (!input.files.length) return;
    const submit = $('button[type="submit"]', form);
    submit.disabled = input.disabled = clear.disabled = true;
    $('strong', box).textContent = 'Preparing photo…';
    try {
      const data = await preparePhoto(input.files[0]);
      check(data.length < 3200024, 'Please choose a smaller photo.');
      change(data);
    } catch (err) {
      input.value = '';
      change(state.image || '');
      showError(form, err.message);
    } finally {
      submit.disabled = input.disabled = clear.disabled = false;
    }
  };
}
function preferenceInputs(current = {}) {
  const select = (key, caption, list) =>
    `<label class="field">${caption}<select name="${key}">${options([['', 'Choose if you like'], ...list], current[key])}</select></label>`;
  return `<details class="preference-box full" ${current.reason || current.occasion ? 'open' : ''}><summary>Style preferences (optional) ${icon('chevronDown', 16)}</summary>
   <div class="fields">${select('reason', 'What drew you to this style?', designMotives)}${select('occasion', 'What’s the occasion?', occasions)}</div>
 </details>`;
}
function ideaSummary(item) {
  const g = lookFor(item.lookId);
  if (!g && !item.design && !item.photo && !item.look) return '';
  return `<div class="idea-summary">
  ${item.design ? drawnHand(item.design, true) : g ? `<span class="crop">${pic(g.image, g.name, g.position)}</span>` : ''}
  ${item.photo ? `<button type="button" data-act="open-reference" class="reference-open" data-id="${item.photo}" aria-label="Enlarge inspiration photo"><img src="/api/inspiration/${item.photo}" alt="Private inspiration">${icon('expand', 15)}</button>` : ''}
  <div><strong>${esc(item.look || (item.design ? designName(item.design) : g?.name || 'Inspiration photo'))}</strong>
  ${item.design ? `<small>${tones[item.design.tone]} preview</small>` : ''}</div>
 </div>`;
}
function openPrivatePhoto(id) {
  viewer.innerHTML = `<div class="between"><span>Private inspiration photo</span>${roundButton('shrink', 'x', 'Close full-size view')}</div>
   <div id="viewer-image"><img src="/api/inspiration/${esc(id)}" alt="Private inspiration"></div>`;
  viewer.showModal();
}
function requestLocationInput(studio, current, owner = false) {
  const kinds = ['studio', 'home'].filter((kind) => studio[kind]);
  const choices = kinds.map((kind) => [kind, visitKind(kind)]);
  if (kinds.length > 1) choices.unshift(['', owner ? 'Either location, same price' : 'I’m flexible']);
  return `<label class="field full">${owner ? 'This price covers' : 'Where would you like your visit?'}
    <select name="kind">${options(choices, current)}</select>
    ${owner ? '<small>Include travel in the total for home visits.</small>' : ''}
  </label>`;
}
function ideaForm(seed = {}) {
  if (!member)
    return signIn(
      'login',
      () => ideaForm(seed),
      'Sign in to send your idea privately and get the studio’s reply. You can attach a photo before you send it.',
    );
  const key = randomKey(),
    p = member.profile;
  const chosen = serviceFor(seed.serviceId) || serviceFor('art') || site.services[0];
  const state = { image: '' };
  openModal(
    'compact idea-panel',
    `${closeButton()}<p class="eyebrow">Private request</p>
  <h2 id="modal-title">Tell us your <em>idea</em></h2>
  <p>The studio will reply in My account with a price or a question. Choose your appointment time after you’ve seen the quote.</p>
  ${ideaSummary(seed)}
  <form class="member-form" id="idea-form">
    ${
      seed.design
        ? `<strong>${esc(chosen.name)} · ${price(designEstimate(site, seed.design).total)}</strong>`
        : `<label class="field">Service<select name="serviceId">${options(
            site.services.map((s) => [s.id, s.name]),
            chosen.id,
          )}</select></label>`
    }
    ${requestLocationInput(site.studio, '')}
    ${imagePicker()}
    <label class="field">Your idea<textarea name="note" rows="3" maxlength="900" placeholder="Tell us about the colours, shape, details or budget you have in mind."></textarea></label>
    <div class="fields">
      <label class="field">WhatsApp (optional)<input type="tel" name="phone" placeholder="+231" value="${esc(p.phone)}" maxlength="28" autocomplete="tel"></label>
      ${countyInput(p.county)}
      ${preferenceInputs()}
    </div>
    ${errorArea}
    <button class="btn" type="submit">Send request ${icon('right', 17)}</button>
    <button class="link" type="button" data-act="account-tab" data-id="requests">My requests</button>
  </form>`,
  );
  const form = $('#idea-form');
  listenReference(form, state);
  form.onsubmit = (e) =>
    submitTask(e, async (data) => {
      const result = await memberAction(
        {
          ...data,
          key,
          serviceId: data.serviceId || chosen.id,
          lookId: seed.lookId || '',
          design: seed.design,
          image: state.image,
        },
        '/account/request',
      );
      requestDetail(result.requestId, false);
      toast('Request sent to the studio');
    });
}
function memberRequests() {
  const pending = member.requests.filter((r) => !closedRequest(r)),
    past = member.requests.filter(closedRequest);
  $('#member-space').innerHTML =
    `<div class="account-row"><h3>My requests</h3><button class="btn small" type="button" data-act="new-idea">${icon('plus', 15)} New request</button></div>
   ${
     [...pending, ...past]
       .map(
         (
           r,
         ) => `<button type="button" class="account-card request-line" data-act="request-detail" data-id="${r.id}">
      <div><strong>${esc(r.look || r.service)}</strong><p>${friendlyDate(r.updated)} · ${r.quote ? price(r.quote.amount, r.quote.currency) : esc(r.note || r.service)}</p></div>
      ${requestBadge(r)}${icon('next', 16)}</button>`,
       )
       .join('') ||
     `<div class="empty"><h3>Have a design in mind?</h3><p>Send a photo or describe your idea. The studio’s replies and prices will appear here.</p>
     <button type="button" class="btn ghost small" data-act="new-idea">${icon('photo', 16)} Send an idea</button></div>`
   }`;
}
function threadMarkup(r, owner) {
  return `<div class="thread"><div><small>${owner ? esc(r.name) : 'You'} · ${friendlyDate(r.created)}</small><p>${esc(r.note || r.look || r.service)}</p></div>
    ${r.messages
      .map(
        (
          item,
        ) => `<div class="${item.role === 'studio' ? 'studio-message' : ''}"><small>${item.role === 'studio' ? 'Studio' : owner ? esc(r.name) : 'You'} · ${friendlyDate(item.at)}</small>
      ${item.quote ? `<strong>${esc(item.quote.service)} · ${price(item.quote.amount, item.quote.currency)}${item.quote.kind ? ' · ' + visitKind(item.quote.kind) : ''}</strong>` : ''}
      ${item.action === 'close' ? '<strong>Request closed</strong>' : ''}
      ${item.message ? `<p>${esc(item.message)}</p>` : ''}</div>`,
      )
      .join('')}</div>`;
}
function ownerQuoteForm(r) {
  const cfg = board.config;
  const services = cfg.services.filter((s) => s.active);
  const selectedService = services.find((s) => s.id === (r.quote?.serviceId || r.serviceId)) || services[0];
  const amount =
    r.quote?.currency === cfg.studio.currency
      ? r.quote.amount
      : cfg.studio.currency === r.currency
        ? r.estimate
        : null;
  return `<form class="member-form" id="quote-form">
    <div class="mode-switch"><button type="button" data-act="reply-mode" data-id="quote" aria-pressed="true">Set a price</button><button type="button" data-act="reply-mode" data-id="question" aria-pressed="false">Ask a question</button></div>
    <div id="quote-inputs" class="fields">
      ${requestLocationInput(cfg.studio, r.quote?.kind ?? r.kind ?? '', true)}
      <label class="field">Service<select name="serviceId">${options(
        services.map((s) => [s.id, s.name + ' · ' + duration(s.minutes)]),
        selectedService.id,
      )}</select></label>
      <label class="field">Total price (${cfg.studio.currency})<input type="number" min="0" max="10000000000" inputmode="decimal" name="amount" step="${10 ** -currencyPlaces(cfg.studio.currency)}" required placeholder="Enter total" value="${amount ?? ''}"></label>
    </div>
    <label class="field">Message<textarea name="message" rows="2" maxlength="800" placeholder="What’s included or what would you like to ask?"></textarea></label>
    ${errorArea}
    <button class="btn" type="submit">Send quote ${icon('right', 17)}</button>
    <p class="hint">This reply goes to the client’s account. A new reply replaces any open quote.</p>
 </form>`;
}
function clientReplyForm(r) {
  return `${
    r.quote
      ? `<div class="quote-total"><span>${esc(r.quote.service)} · ${duration(r.quote.minutes)}${r.quote.kind ? ' · ' + visitKind(r.quote.kind) : ''}</span>
    <strong>${price(r.quote.amount, r.quote.currency)}</strong>
    <button class="btn" type="button" data-act="approve-quote" data-id="${r.id}">Accept &amp; choose a time ${icon('right', 16)}</button>
    <small>Your slot is reserved when you confirm the booking.</small></div>`
      : ''
  }
   <form class="member-form" id="request-reply" data-id="${r.id}" data-version="${r.version}"><label class="field">Reply to the studio<textarea name="message" required maxlength="800" rows="2" placeholder="Add a detail or ask for a change"></textarea></label>
     ${r.quote ? '<small>Sending a change request puts this quote on hold until the studio replies.</small>' : ''}
     ${errorArea}<button type="submit" class="btn ghost">Send reply ${icon('right', 17)}</button>
   </form>`;
}
function requestDetail(id, owner) {
  const r = (owner ? board : member)?.requests.find((item) => item.id === id);
  if (!r) return toast('Open your requests to see the latest message.');
  const profile = [
    r.kind ? 'Requested · ' + visitKind(r.kind) : '',
    countyName(r.county),
    r.reason,
    r.occasion,
  ]
    .filter(Boolean)
    .join(' · ');
  openModal(
    'compact idea-panel',
    `${closeButton()}<p class="eyebrow">Request · ${refCode(r)}</p>
  <h2 id="modal-title">${esc(owner ? r.name : r.service)}</h2>
  <div class="account-row"><span>${owner ? esc(r.service) : friendlyDate(r.created)}</span>${requestBadge(r, owner)}</div>
  ${owner ? `<div class="buttons">${r.phone ? external(whatsLink(r.phone, 'Hi ' + r.name + ', please check your request in My account at ' + site.studio.name + '.'), icon('whatsapp', 16) + ' WhatsApp', 'link') : ''}<a class="link" href="mailto:${esc(r.email)}">${icon('mail', 16)} Email</a></div>` : ''}
  ${ideaSummary(r)}${profile ? `<p class="hint">${esc(profile)}</p>` : ''}
  ${threadMarkup(r, owner)}
  ${closedRequest(r) ? '' : owner ? ownerQuoteForm(r) : clientReplyForm(r)}
  ${
    r.status === 'booked'
      ? `<p>Booking · ${esc(r.visitId.slice(0, 8).toUpperCase())}</p>
    <button class="btn small" type="button" data-act="${owner ? 'request-visit' : 'account-tab'}" data-id="${owner ? r.visitId : 'visits'}">View booking</button>`
      : ''
  }
  <div class="member-bottom">
   <button type="button" class="link" data-act="${owner ? 'close' : 'account-tab'}" data-id="requests">${icon('left', 16)} Requests</button>
   ${closedRequest(r) ? '' : `<button type="button" class="link remove" id="end-request">Close request</button>`}
  </div>`,
  );
  if (closedRequest(r)) return;
  const send = async (values) => {
    const payload = { id: r.id, version: r.version, ...values };
    if (owner) {
      applyBoard(await request('/admin/reply', payload));
      renderOwner();
      closeModal();
    } else {
      await memberAction(payload, '/account/reply');
      requestDetail(id, false);
    }
    toast(
      values.action === 'close'
        ? 'Request closed'
        : values.action === 'quote'
          ? 'Quote sent to the client'
          : 'Reply sent',
    );
  };
  const form = $(owner ? '#quote-form' : '#request-reply');
  form.onsubmit = (e) =>
    submitTask(e, (data) => {
      if (!owner) return send({ action: 'message', message: data.message });
      const action = $('#quote-inputs').hidden ? 'question' : 'quote';
      return send({
        action,
        message: data.message,
        kind: data.kind,
        serviceId: data.serviceId,
        amount: Number(data.amount),
      });
    });
  $('#end-request').onclick = async () => {
    if (
      !(await ask(
        'Close this request?',
        'This ends the conversation and withdraws any open quote.',
        'Close request',
        true,
      ))
    )
      return;
    try {
      await send({ action: 'close' });
    } catch (err) {
      showError(form, err.message);
    }
  };
}
async function refreshReplies() {
  if (!member || document.hidden || activeView !== 'visitor') return;
  const panel = modalType,
    reply = $('#request-reply');
  if (modal.open && panel !== 'compact member-panel' && !reply) return;
  if (reply?.getAttribute('aria-busy') === 'true') return;
  const before = member;
  try {
    await syncMember();
    if (panel !== modalType || viewer.open) return;
    if (!member || before.profile.email !== member.profile.email) {
      if (modal.open) closeModal();
      return;
    }
    if (reply?.isConnected) {
      const current = member.requests.find((r) => r.id === reply.dataset.id);
      if (current && String(current.version) !== reply.dataset.version) {
        const draft = reply.elements.message.value;
        requestDetail(current.id, false);
        if (draft && $('#request-reply')) $('#request-reply').elements.message.value = draft;
        toast('New reply from the studio');
      }
      return;
    }
    const requestsChanged = JSON.stringify(before.requests) !== JSON.stringify(member.requests);
    const visitsChanged = JSON.stringify(before.visits) !== JSON.stringify(member.visits);
    if (panel === 'compact member-panel') {
      if (accountPage === 'requests' && requestsChanged) memberRequests();
      if (accountPage === 'visits' && visitsChanged) memberVisits();
      if ($('.reward-card') && JSON.stringify(before.loyalty) !== JSON.stringify(member.loyalty))
        $('.reward-card').outerHTML = rewardCard();
    }
    if (requestsChanged || visitsChanged) toast('You have an update in My account');
  } catch {}
}
Object.assign(actionMap, {
  'new-idea': () => ideaForm(),
  'open-reference': (el) => openPrivatePhoto(el.dataset.id),
  'request-detail': (el) => requestDetail(el.dataset.id, activeView === 'owner'),
  'request-visit': (el) => {
    ownerTab = 'appointments';
    renderOwner();
    openVisit(el.dataset.id);
  },
  'ask-look': (el) => {
    const g = lookFor(el.dataset.id);
    ideaForm({ lookId: g.id, serviceId: g.service, look: g.name });
  },
  'approve-quote': (el) => {
    const r = member.requests.find((item) => item.id === el.dataset.id);
    if (!r?.quote || r.status !== 'quoted') return openAccount('requests');
    const s = serviceFor(r.quote.serviceId);
    if (
      !s ||
      s.minutes !== r.quote.minutes ||
      site.studio.currency !== r.quote.currency ||
      (r.quote.kind && !site.studio[r.quote.kind])
    )
      return toast('Ask the studio for an updated quote.');
    startBooking(s.id, '', { quoteRequest: r });
  },
  'reply-mode': (el) => {
    const question = el.dataset.id === 'question',
      form = $('#quote-form');
    $('#quote-inputs').hidden = question;
    form.elements.amount.disabled = form.elements.kind.disabled = question;
    form.elements.message.required = question;
    $('button[type=submit]', form).innerHTML =
      (question ? 'Send question' : 'Send quote') + ' ' + icon('right', 17);
    for (const b of $$('[data-act="reply-mode"]', form)) b.setAttribute('aria-pressed', String(b === el));
  },
});
