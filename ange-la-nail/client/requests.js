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
function requestTimes(r, owner) {
  const last = owner ? lastClientMessage(r) : r.messages?.findLast((item) => item.role === 'studio' && item.action !== 'close');
  return `<span class="message-stamps">${messageStamp(owner ? 'Received' : 'Sent', r.created)}
    ${last ? messageStamp(owner ? 'Client replied' : 'Studio replied', last.at) : ''}</span>`;
}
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
const threadURL = (key) => location.origin + '/#request/' + key;
async function openGuestThread(key, draft = '') {
  try {
    const item = await request('/guest/thread', { key });
    if (activeView !== 'visitor' || location.hash !== '#request/' + key) return;
    requestDetail(item.id, false, { key, item });
    if (draft && $('#request-reply')) $('#request-reply').elements.message.value = draft;
  } catch (error) {
    toast(error.message);
  }
}
function ideaForm(seed = {}, draft = {}) {
  if (portable) return serverOnly();
  if (activeView !== 'visitor') return;
  const key = draft.key || randomKey(),
    account = member,
    p = { ...account?.profile, ...draft.fields };
  const chosen = serviceFor(seed.serviceId) || serviceFor('art') || site.services[0];
  const state = { image: draft.image || '' };
  openModal(
    'compact idea-panel',
    `${closeButton()}<p class="eyebrow">Private request</p>
  <h2 id="modal-title">Tell us your <em>idea</em></h2>
  <p>${account ? 'Find the studio’s reply and price in My account.' : 'No account needed. You’ll get a private link to check replies and choose a time.'}</p>
  ${ideaSummary(seed)}
  <form class="member-form" id="idea-form">
    ${account ? '' : `<label class="field">Your name<input name="name" autocomplete="name" required maxlength="90" value="${esc(p.name)}"></label>`}
    ${
      seed.design
        ? `<strong>${esc(chosen.name)} · ${price(designEstimate(site, seed.design).total)}</strong>`
        : `<label class="field">Service<select name="serviceId">${options(
            site.services.map((s) => [s.id, s.name]),
            chosen.id,
          )}</select></label>`
    }
    ${requestLocationInput(site.studio, '')}
    ${imagePicker('reference', state.image)}
    <label class="field">Your idea<textarea name="note" rows="3" maxlength="900" placeholder="Tell us about the colours, shape, details or budget you have in mind."></textarea></label>
    <div class="fields">
      <label class="field">WhatsApp${account ? ' (optional)' : ''}<input type="tel" name="phone" ${account ? '' : 'required'} placeholder="+231" value="${esc(p.phone)}" maxlength="28" autocomplete="tel"></label>
      ${countyInput(p.county)}
      ${preferenceInputs()}
    </div>
    ${errorArea}
    <button class="btn" type="submit">Send request ${icon('right', 17)}</button>
    ${
      account
        ? '<button class="link" type="button" data-act="account-tab" data-id="requests">My requests</button>'
        : '<button class="link" type="button" id="save-request-account">Sign in to save this in My account</button>'
    }
  </form>`,
  );
  const form = $('#idea-form');
  if (draft.fields) {
    for (const [name, value] of Object.entries(draft.fields)) {
      const field = form.elements.namedItem(name);
      if (field && value) field.value = value;
    }
    if (p.reason || p.occasion) $('.preference-box', form).open = true;
    if (account && !p.phone) form.elements.phone.value = account.profile.phone;
    if (account && !p.county) form.elements.county.value = account.profile.county;
  }
  listenReference(form, state);
  if (!account)
    $('#save-request-account').onclick = () => {
      if (form.hasAttribute('aria-busy') || $('button[type="submit"]', form).disabled) return;
      const fields = Object.fromEntries(new FormData(form));
      const resume = () => ideaForm(seed, { fields, key, image: state.image });
      signIn('login', resume, 'Save this request and the studio’s replies to your account.', {
        name: fields.name,
        back: resume,
      });
    };
  form.onsubmit = (e) =>
    submitTask(e, async (data) => {
      const payload = {
        ...data,
        key,
        serviceId: data.serviceId || chosen.id,
        lookId: seed.lookId || '',
        design: seed.design,
        image: state.image,
      };
      if (account) {
        const result = await memberAction(payload, '/account/request');
        if (form.isConnected) requestDetail(result.requestId, false);
      } else {
        const item = await request('/guest/request', payload);
        if (!form.isConnected) return;
        history.replaceState(null, '', threadURL(key));
        requestDetail(item.id, false, { key, item });
      }
      toast('Request sent to the studio');
    });
}
function memberRequests() {
  const pending = member.requests.filter((r) => !closedRequest(r)),
    past = member.requests.filter(closedRequest);
  $('#member-space').innerHTML =
    `<div class="account-row"><div><h3>My requests</h3>${member.requests.length ? `<span class="request-zone">${icon('time', 14)} ${esc(zoneLabel(site.studio.timeZone))}</span>` : ''}</div><button class="btn small" type="button" data-act="new-idea">${icon('plus', 15)} New request</button></div>
   ${
     [...pending, ...past]
       .map(
         (
           r,
         ) => `<button type="button" class="account-card request-line" data-act="request-detail" data-id="${r.id}">
      <div><strong>${esc(r.look || r.service)}</strong><p>${r.quote ? price(r.quote.amount, r.quote.currency) : esc(r.note || r.service)}</p>${requestTimes(r, false)}</div>
      ${requestBadge(r)}${icon('next', 16)}</button>`,
       )
       .join('') ||
     `<div class="empty"><h3>Have a design in mind?</h3><p>Send a photo or describe your idea. The studio’s replies and prices will appear here.</p>
     <button type="button" class="btn ghost small" data-act="new-idea">${icon('photo', 16)} Send an idea</button></div>`
   }`;
}
function threadMarkup(r, owner) {
  return `<div class="thread"><div class="thread-zone">${icon('time', 14)} ${esc(zoneLabel(site.studio.timeZone))}</div>
    <div><small>${owner ? esc(r.name) : 'You'} · ${messageTime(r.created, true)}</small><p>${esc(r.note || r.look || r.service)}</p></div>
    ${r.messages
      .map(
        (
          item,
        ) => `<div class="${item.role === 'studio' ? 'studio-message' : ''}"><small>${item.role === 'studio' ? 'Studio' : owner ? esc(r.name) : 'You'} · ${messageTime(item.at, true)}</small>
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
    <p class="hint">${r.guest ? 'This reply appears on the guest’s private link. You can also let them know on WhatsApp.' : 'This reply goes to the client’s account.'} A new reply replaces any open quote.</p>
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
function requestDetail(id, owner, guest = null) {
  const r = guest?.item || (owner ? board : member)?.requests.find((item) => item.id === id);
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
  <div class="account-row"><span>${owner ? esc(r.service) : 'Sent ' + messageTime(r.created)}</span>${requestBadge(r, owner)}</div>
  ${owner ? `<div class="buttons">${r.phone ? external(whatsLink(r.phone, 'Hi ' + r.name + ', please check ' + (r.guest ? 'your private request link' : 'My account') + ' for an update from ' + site.studio.name + '.'), icon('whatsapp', 16) + ' WhatsApp', 'link') : ''}${r.email ? `<a class="link" href="mailto:${esc(r.email)}">${icon('mail', 16)} Email</a>` : ''}</div>` : ''}
  ${
    guest
      ? `<div class="account-card">
    <strong>${icon('lock', 16)} Keep your private link</strong>
    <p>Save this link for replies. Anyone with it can read the conversation, reply or book your quote.</p>
    <div class="buttons"><button class="link" type="button" data-act="copy" data-value="${esc(threadURL(guest.key))}">${icon('copy', 15)} Copy private link</button>
      <button class="link" type="button" id="refresh-guest">${icon('refresh', 15)} Check for replies</button></div>
    ${r.hasPhoto ? '<small>Your photo was shared privately with the studio.</small>' : ''}
  </div>`
      : ''
  }
  ${ideaSummary(r)}${profile ? `<p class="hint">${esc(profile)}</p>` : ''}
  ${threadMarkup(r, owner)}
  ${closedRequest(r) ? '' : owner ? ownerQuoteForm(r) : clientReplyForm(r)}
  ${
    r.status === 'booked'
      ? `<p>Booking · ${esc(r.visitId.slice(0, 8).toUpperCase())}</p>
    ${guest ? '<p>Use the confirmation link you received when booking to view your visit.</p>' : `<button class="btn small" type="button" data-act="${owner ? 'request-visit' : 'account-tab'}" data-id="${owner ? r.visitId : 'visits'}">View booking</button>`}`
      : ''
  }
  <div class="member-bottom">
   <button type="button" class="link" data-act="${owner || guest ? 'close' : 'account-tab'}" data-id="requests">${icon('left', 16)} ${guest ? 'Done' : 'Requests'}</button>
   ${closedRequest(r) ? '' : `<button type="button" class="link remove" id="end-request">Close request</button>`}
  </div>`,
  );
  if (guest)
    $('#refresh-guest').onclick = () =>
      openGuestThread(guest.key, $('#request-reply')?.elements.message.value);
  if (closedRequest(r)) return;
  if (!owner && r.quote) {
    $('[data-act="approve-quote"]').onclick = () => {
      const s = serviceFor(r.quote.serviceId);
      if (
        !s ||
        s.minutes !== r.quote.minutes ||
        site.studio.currency !== r.quote.currency ||
        (r.quote.kind && !site.studio[r.quote.kind])
      )
        return toast('Ask the studio for an updated quote.');
      startBooking(s.id, '', { quoteRequest: r, guest });
    };
  }
  const send = async (values) => {
    const payload = { id: r.id, version: r.version, ...values };
    if (owner) {
      applyBoard(await request('/admin/reply', payload));
      renderOwner();
      closeModal();
    } else if (guest) {
      const item = await request('/guest/reply', { ...payload, key: guest.key });
      if (location.hash === '#request/' + guest.key) requestDetail(id, false, { ...guest, item });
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
  if (location.hash.startsWith('#request/') || (modal.open && panel !== 'compact member-panel' && !reply))
    return;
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
