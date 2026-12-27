// Steward’s project briefs have a separate contact, inbox and public route.
Object.assign(iconPaths, {
  globe:
    '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.4" ry="9.5"/><path d="M2.5 12h19M4.6 6.5Q12 9 19.4 6.5M4.6 17.5Q12 15 19.4 17.5"/>',
  store:
    '<path d="M4 11v10h16V11M5 3h14l3 6a3.3 3.3 0 0 1-6.6 0 3.4 3.4 0 0 1-6.8 0A3.3 3.3 0 0 1 2 9Z"/><path d="M10 21v-6h4v6"/>',
  bag: '<path d="M4 7h16l1 14H3L4 7Zm4 3V6a4 4 0 0 1 8 0v4"/>',
  phone:
    '<path d="M7 2H4a2 2 0 0 0-2 2q0 7 5.5 12.5T20 22a2 2 0 0 0 2-2v-3l-5-2-2.5 2.5a20 20 0 0 1-8-8L9 7Z"/>',
  monitor: '<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M12 18v3M8 21h8"/>',
});
const stewardHome = () => (portable ? '#steward' : '/steward');
const studioBack = () => (portable ? '#home' : '/');
const stewardMark = () =>
  `<span class="st-mark" aria-hidden="true">${icon('globe', 29)}</span><span>Steward<span class="st-dot">.</span></span>`;
const stewardGreeting = () =>
  'Hi Steward, I saw the ' + site.studio.name + ' website. Could we discuss a website for my project?';
let stewardNumber = '',
  stewardFacebook = '',
  receivedProject = null,
  caseNumber = 0,
  webSearch = '',
  webFilter = 'all';
const examples = [
  [
    'A welcoming homepage',
    'Show people what you do and give them a clear next step.',
    'Visit the homepage',
    'home',
  ],
  [
    'A searchable gallery',
    'Help clients find a style, see the process and save their favourites.',
    'Explore the gallery',
    'gallery',
  ],
  [
    'Appointment booking',
    'Let clients choose a service, see the price and reserve a time on their phone.',
    'Try the booking form',
    'book',
  ],
];
function miniatureExample(index) {
  const selected = lookFor(site.features[0]) || site.gallery[0];
  const hero = selected?.image || studioCover(site).image;
  const heading = `<div class="screen-nav"><b>${emblem()} ${esc(site.studio.name)}</b><i>Services</i><i>Gallery</i><i>Reviews</i><span>Book now</span></div>`;
  let screen;
  if (index === 1) {
    const looks = site.gallery.length ? site.gallery : site.services;
    screen = `<div class="screen-gallery"><strong>Find your <em>look</em></strong><div>${looks
      .slice(0, 3)
      .map((g) => `<span>${pic(g.image, '', g.position)}<b>${esc(g.name)}</b></span>`)
      .join('')}</div></div>`;
  } else if (index === 2) {
    screen = `<div class="screen-book">${pic(hero, '', selected?.position)}<div><strong>Choose a service</strong>${site.services
      .slice(0, 3)
      .map((s) => `<span>${esc(s.name)} <i>${duration(s.minutes)}</i> ${icon('next', 14)}</span>`)
      .join('')}</div></div>`;
  } else
    screen = `<div class="screen-home">${pic(hero, '', selected?.position)}<div><small>CERTIFIED NAIL TECHNICIAN</small><strong>Nails made<br><em>personal.</em></strong><span>Book appointment ${icon('upRight', 12)}</span></div></div>`;
  return heading + screen;
}
function laptop(index) {
  return `<div class="st-computer" aria-hidden="true">
     <div class="st-lid"><i></i><div class="st-screen">${miniatureExample(index)}</div></div>
     <div class="st-base"></div></div>`;
}
function renderSteward(profile) {
  document.title = 'Steward — Website design & development';
  $('#steward').innerHTML = `<div class="st-mast" id="steward-top">
    <header class="st-wrap st-header">
      <a class="st-brand" href="${stewardHome()}" aria-label="Steward home">${stewardMark()}</a>
      <nav aria-label="Steward"><button type="button" class="st-nav-work" data-act="st-project">View work</button>
      <a class="st-back" href="${studioBack()}">${icon('left', 17)} Back to ${esc(site.studio.name)}</a></nav>
    </header>
    <main id="steward-main" tabindex="-1">
     <section class="st-wrap st-hero" aria-labelledby="st-title">
       <div class="st-copy">
         <p class="st-overline"><span></span> Website design &amp; development</p>
         <h1 id="st-title">Show your<br>idea to the<br><em>world.</em></h1>
         <p class="st-blurb">I’m Steward. I build websites where people can discover your work, book a service or buy what you sell.</p>
         <div class="st-links"><a class="st-primary" href="#steward-brief">Start a project ${icon('down', 19)}</a><span class="contact-channels" data-web-chat></span></div>
       </div>
       <div class="st-showpiece">
         <div class="st-orbit" aria-hidden="true"><i></i><i></i><i></i><b></b></div>
         <div class="st-visual">
           ${laptop(0)}
           <button type="button" class="st-explore" data-act="st-project" aria-label="Explore the ${esc(site.studio.name)} website example"></button>
         </div>
         <div class="st-overview"><div><span>Featured project</span><strong>${esc(site.studio.name)} · Nail studio</strong></div>
          <button type="button" data-act="st-project">Explore site ${icon('expand', 17)}</button></div>
       </div>
     </section>
    </main>
  </div>
  <section id="steward-brief" aria-labelledby="st-form-title"><div class="st-wrap st-contact">
    <div class="st-intro">
      <p class="st-overline"><span></span> Website enquiries</p>
      <h2 id="st-form-title">Tell me about <em>your idea.</em></h2>
      <p>A few sentences are enough. Tell me who the site is for and what you’d like people to do there.</p>
      <div class="st-person"><span>${icon('globe', 26)}</span><div><strong>Steward</strong><small>Web designer &amp; developer</small></div></div>
      <div data-web-direct></div>
    </div>
    <div class="st-message" id="steward-brief-body"></div>
  </div></section>
  <footer class="st-basebar"><div class="st-wrap"><div class="st-brand">${stewardMark()}</div><div class="contact-channels" data-web-socials></div><a class="st-return" href="${studioBack()}">${icon('left', 16)} Return to ${esc(site.studio.name)}</a></div></footer>`;
  projectForm();
  applyWebContact(profile);
}
function applyWebContact(profile) {
  const warning = $('#website-service-status');
  if (warning) warning.hidden = !profile?.unavailable;
  stewardNumber = profile?.phone || '';
  stewardFacebook = profile?.facebook || '';
  const channels = contactLinks({ phone: stewardNumber, facebook: stewardFacebook }, stewardGreeting());
  $('[data-web-socials]').innerHTML = channels;
  $('[data-web-chat]').innerHTML = channels;
  const call = stewardNumber
    ? `<a class="channel-link" href="tel:${esc(stewardNumber)}" aria-label="Call Steward" title="Call Steward">${icon('phone', 20)}</a>`
    : '';
  $('[data-web-direct]').innerHTML = channels
    ? `<div class="contact-channels st-contact-direct">${channels}${call}</div>`
    : '';
  const quick = $('#steward-send-wa');
  if (quick) quick.hidden = !stewardNumber;
  const followup = $('[data-web-followup]');
  if (followup) {
    followup.innerHTML =
      stewardNumber && receivedProject
        ? `${external(whatsLink(stewardNumber, receivedProject), icon('whatsapp', 19) + ' Open WhatsApp', 'st-primary')}
        <p>Your enquiry is saved. To send a copy on WhatsApp, open the draft and tap Send.</p>`
        : '';
  }
}
function projectForm() {
  receivedProject = null;
  const deliveryId = randomKey();
  const body = $('#steward-brief-body');
  body.innerHTML = `<form id="project-enquiry" class="st-form">
    <p class="warning" role="status" id="website-service-status" hidden>Steward’s inbox is temporarily offline. Keep this page open and try sending again in a few minutes.</p>
    ${portable ? '<p class="warning">Browser preview. Only use sample details here.</p>' : ''}
    <fieldset><legend>What would you like to build?</legend><div class="st-options">${projectTypes
      .map(
        ([type, label, , glyph], i) =>
          `<label><input type="radio" name="type" value="${type}" ${i === 0 ? 'checked' : ''}><span>${icon(glyph, 17)} ${label}</span></label>`,
      )
      .join('')}</div>
    <p class="st-type-help" role="status">${projectTypes[0][2]}</p></fieldset>
    <div class="st-field-grid">
      <label class="field">Your name<input name="name" required autocomplete="name" maxlength="70" placeholder="Full name"></label>
      <label class="field">WhatsApp number<input type="tel" name="phone" autocomplete="tel" maxlength="28" required placeholder="+231"></label>
      <label class="field"><span>Business name <small>(optional)</small></span><input name="business" autocomplete="organization" maxlength="100" placeholder="Business or project"></label>
      <label class="field">When do you need it?<select name="timing">${options(
        projectTiming.map((t) => [t, t]),
        'Flexible',
      )}</select></label>
    </div>
    <label class="field">Your idea<textarea rows="4" name="brief" minlength="5" maxlength="1200" required placeholder="I run a small business and I’d like customers to…"></textarea></label>
    <label class="st-honey" aria-hidden="true">Leave blank<input tabindex="-1" name="companyLink" autocomplete="off"></label>
    <p class="st-note">${icon('lock', 16)}<span>Send enquiry saves your brief in Steward’s inbox for 180 days. The site administrator can read it. Your number is for project replies only.</span></p>
    ${errorArea}
    <div class="st-submit"><button class="st-primary" type="submit">Send enquiry ${icon('right', 20)}</button>
     <button id="steward-send-wa" class="st-by-wa" type="button" hidden>${icon('whatsapp', 19)} Preview for WhatsApp</button></div>
  </form>`;
  const form = $('#project-enquiry');
  form.onchange = (e) => {
    if (e.target.name === 'type')
      $('.st-type-help', form).textContent = projectTypes.find((item) => item[0] === e.target.value)[2];
  };
  form.oninput = () => {
    $('.error-area', form).hidden = true;
  };
  $('#steward-send-wa').onclick = () => {
    if (!stewardNumber || form.getAttribute('aria-busy') === 'true' || !form.reportValidity()) return;
    try {
      const project = parseProject(Object.fromEntries(new FormData(form)));
      previewProjectMessage(project);
    } catch (error) {
      showError(form, error.message);
    }
  };
  form.onsubmit = (e) =>
    submitTask(e, async (data) => {
      const project = parseProject(data);
      const response = await request('/website-enquiry', {
        ...project,
        companyLink: data.companyLink,
        key: deliveryId,
      });
      if (!form.isConnected) return;
      receivedProject = projectMessage(project) + '\n\nReference · ' + response.reference;
      body.innerHTML = `<div class="st-thanks" role="status"><span>${icon('check', 34)}</span>
      <h3 tabindex="-1">${portable ? 'Preview saved' : 'Enquiry received'}</h3>
      <p>${portable ? 'This sample stays in your browser.' : 'Your brief is in Steward’s inbox. Look out for a reply on WhatsApp.'}</p><p class="st-receipt">Reference <b>${esc(response.reference)}</b></p>
      <div data-web-followup></div>
      <button class="st-by-wa" type="button" data-act="another-project">Start another enquiry ${icon('right', 17)}</button></div>`;
      applyWebContact({ phone: stewardNumber, facebook: stewardFacebook });
      $('h3', body).focus();
    });
}
function previewProjectMessage(project) {
  const text = projectMessage(project);
  openModal(
    'compact st-compose',
    `${closeButton()}<p class="st-overline">WhatsApp · Steward</p>
   <h2 id="modal-title">Your message</h2>
   <p class="st-readout">${esc(text)}</p><p>Send the enquiry to Steward’s inbox first. You can then open WhatsApp to send a copy with your reference.</p>
   <div class="buttons"><button type="button" class="st-primary" data-act="submit-project">Send enquiry ${icon('right', 18)}</button>
    <button type="button" class="st-by-wa" data-act="close">Edit brief</button></div>`,
  );
}
function showProjectExample() {
  const [heading, summary, action, hash] = examples[caseNumber];
  const content = `<div class="st-showcase"><div class="st-show-visual">${laptop(caseNumber)}</div>
    <div class="st-caption"><div><p class="st-overline">${esc(site.studio.name)}  /  0${caseNumber + 1} of 03</p>
    <h2 id="modal-title">${heading}</h2><p>${summary}</p>
    <a href="${portable ? '' : '/'}#${hash}" class="st-example-link" data-act="st-open-studio">${action} ${icon('upRight', 17)}</a></div>
    <div class="st-controls">${roundButton('st-prev', 'left', 'Previous example')}${roundButton('st-next', 'right', 'Next example')}</div></div></div>`;
  if (modalType === 'compact st-case' && modal.open) {
    const focus = document.activeElement?.dataset.act;
    $('.st-showcase').outerHTML = content;
    if (focus === 'st-prev' || focus === 'st-next')
      $('[data-act="' + focus + '"]', modal).focus({ preventScroll: true });
    $('#st-case-status').textContent = heading;
  } else
    openModal(
      'compact st-case',
      `${closeButton()}${content}<span class="sr" id="st-case-status" role="status"></span>`,
    );
}
function changeExample(change) {
  caseNumber = (caseNumber + examples.length + change) % examples.length;
  showProjectExample();
}
Object.assign(actionMap, {
  'submit-project': () => {
    closeModal();
    $('#project-enquiry')?.requestSubmit();
  },
  'another-project': () => {
    projectForm();
    applyWebContact({ phone: stewardNumber, facebook: stewardFacebook });
    $('#steward-brief').scrollIntoView();
  },
  'st-project': () => {
    caseNumber = 0;
    showProjectExample();
  },
  'st-prev': () => changeExample(-1),
  'st-next': () => changeExample(1),
  'st-open-studio': () => closeModal(),
});
modal.addEventListener('keydown', (e) => {
  if (modalType === 'compact st-case' && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    e.preventDefault();
    changeExample(e.key === 'ArrowRight' ? 1 : -1);
  }
});

const webLabels = { new: 'New', contacted: 'Contacted', archived: 'Archived' };
const stewardDate = (timestamp) =>
  new Intl.DateTimeFormat('en', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: board.config.studio.timeZone,
  }).format(timestamp);
function showWebInbox() {
  const web = board.web || { profile: { phone: '', version: 0 }, messages: [] },
    profile = web.profile;
  if (web.unavailable) {
    $('#owner-view').innerHTML = `<div class="owner-card"><h2>Project inbox offline</h2>
      <p class="owner-sub">We couldn’t connect to Steward’s database. Salon bookings are still available.</p>
      <button type="button" class="btn small" data-act="refresh-owner">Try again ${icon('right', 17)}</button></div>`;
    return;
  }
  $('#owner-view').innerHTML = `<section class="owner-card st-inbox">
    <div class="st-owner-top"><h2>Website enquiries</h2>
      <a href="${stewardHome()}" ${portable ? '' : 'target="_blank" rel="noopener"'} class="link">View page ${icon('upRight', 15)}</a>
    </div>
    <p class="hint">${
      portable
        ? 'Preview messages are visible to anyone using this browser. Use sample details only.'
        : 'Every submitted form stays here for 180 days, even if your number is hidden. Direct chats go to WhatsApp or Facebook. Open a brief to prepare a reply.'
    }</p>
    <label class="search-field">${icon('search', 17)}<input id="web-search" type="search" aria-label="Search website enquiries" maxlength="120" autocomplete="off" placeholder="Name, phone, project or reference" value="${esc(webSearch)}"></label>
    <div id="web-list"></div>
  </section>
  <section class="owner-card st-owner">
    <p class="eyebrow">Steward · Web design</p><h2>Contact icons</h2>
    <p class="owner-sub">These icons open your own WhatsApp chat or Facebook page. Leave a field blank to hide the icon. The salon has separate contact settings.</p>
    <form id="steward-contact">
      <label class="field">Steward’s WhatsApp number<input name="phone" maxlength="28" autocomplete="off" type="tel" value="${esc(profile.phone)}" placeholder="+231"></label>
      <label class="field">Steward’s Facebook page<input name="facebook" type="url" maxlength="250" autocomplete="off" value="${esc(profile.facebook || '')}" placeholder="https://www.facebook.com/…"></label>
      <button type="submit" class="btn small">Save contact ${icon('check', 17)}</button>${errorArea}
      ${contactPreview}
    </form></section>`;
  $('#web-search').oninput = (event) => {
    webSearch = event.target.value;
    renderWebMessages();
  };
  const form = $('#steward-contact');
  previewContacts(form, stewardGreeting());
  form.oninput = (event) => (event.target.dataset.dirty = 'yes');
  form.onsubmit = (e) =>
    submitTask(e, async (data) => {
      const phone = validPhone(data.phone, false);
      const facebook = publicLink(data.facebook, 'facebook');
      if (
        profile.phone &&
        !phone &&
        !(await ask(
          'Hide Steward’s number?',
          'Visitors will still be able to use the website enquiry form.',
          'Hide number',
        ))
      )
        return;
      await updateWeb(
        { action: 'contact', version: profile.version, phone, facebook },
        phone || facebook
          ? 'Steward’s contact saved'
          : profile.phone && !profile.facebook
            ? 'Steward’s number is hidden'
            : 'Steward’s contact links are hidden',
      );
    });
  renderWebMessages();
}
function renderWebMessages() {
  const digits = webSearch.trim().replace(/[\s().+-]/g, '');
  const phoneSearch = /^\d{4,}$/.test(digits) ? digits.replace(/^0(?=[578])/, '231') : '';
  const entries = (board.web?.messages || []).filter(
    (m) =>
      (phoneSearch && m.phone.includes(phoneSearch)) ||
      matchesWords(
        [m.name, m.business, m.phone, m.reference, projectLabel(m.type), m.brief].join(' '),
        webSearch,
      ),
  );
  const list = $('#web-list');
  if (!list) return;
  const subset = (key) =>
    entries.filter((item) => (key === 'all' ? item.status !== 'archived' : item.status === key));
  const chosen = subset(webFilter).sort(
    (a, b) => Number(b.status === 'new') - Number(a.status === 'new') || b.created - a.created,
  );
  list.innerHTML = `<div class="st-filter">${Object.entries({ all: 'Open', ...webLabels })
    .map(
      ([key, label]) =>
        `<button type="button" class="link" data-act="web-filter" data-id="${key}" ${pressed(webFilter === key)}>${label} · ${subset(key).length}</button>`,
    )
    .join('')}</div>
  ${
    chosen
      .map(
        (
          m,
        ) => `<button class="st-enquiry" type="button" data-act="web-message" data-id="${m.id}" data-status="${m.status}"><span><small>${esc(stewardDate(m.created))} · ${projectLabel(m.type)} · ${esc(m.reference)}</small>
    <strong>${esc(m.name)}${m.business ? ' · ' + esc(m.business) : ''}</strong>
    <span>${esc(m.brief)}</span></span><b>${webLabels[m.status]}</b>${icon('next', 16)}</button>`,
      )
      .join('') ||
    `<div class="empty" role="status"><h3>${webSearch.trim() ? 'No matching enquiries' : webFilter === 'all' ? 'No open enquiries' : 'No ' + webLabels[webFilter].toLowerCase() + ' enquiries'}</h3>
    <p>${webSearch.trim() ? 'Try another search or filter.' : 'New website briefs will appear here when visitors select Send enquiry.'}</p></div>`
  }`;
}
async function updateWeb(body, noticeText) {
  const form = $('#steward-contact');
  const next = await request('/admin/website', body);
  if (activeView !== 'owner') return;
  // Keep pending changes to either contact when handling a project in the same view.
  const drafts = body.action === 'status' && form ? $$('input[data-dirty]', form) : [];
  applyBoard(next);
  if (form?.isConnected) {
    if (modal.open) closeModal();
    renderOwner();
    for (const draft of drafts) {
      const input = $('#steward-contact').elements.namedItem(draft.name);
      input.value = draft.value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
  toast(noticeText);
}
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
function openWebMessage(id) {
  const item = board.web.messages.find((m) => m.id === id);
  if (!item) return toast('Refresh to see the latest enquiries.');
  const suggestions = replySuggestions(item);
  const initial = item.status === 'contacted' ? 'Follow up' : 'First reply';
  openModal(
    'compact st-inquiry-card',
    `${closeButton()}<p class="eyebrow">Website enquiry · ${esc(item.reference)}</p>
    <h2 id="modal-title">${esc(item.name)}</h2>
    <div class="visit-tags"><span>${webLabels[item.status]}</span><span>${esc(stewardDate(item.created))}</span></div>
    <dl class="visit-facts"><div><dt>Website</dt><dd>${projectLabel(item.type)}</dd></div>${item.business ? `<div><dt>Business</dt><dd>${esc(item.business)}</dd></div>` : ''}<div><dt>Timing</dt><dd>${esc(item.timing)}</dd></div>
    <div><dt>WhatsApp</dt><dd>${esc(item.phone)}</dd></div></dl>
    <p class="st-readout">${esc(item.brief)}</p>
    <div class="st-reply">
      <div class="between"><strong>${icon('spark', 17)} Reply assistant</strong>
        <select id="web-suggestion" aria-label="Choose a reply">${options(Object.keys(suggestions), initial)}</select>
      </div>
      <label class="field">Your message<textarea rows="4" maxlength="1000" id="web-reply">${esc(suggestions[initial])}</textarea></label>
      <div class="buttons">
        <a class="btn small" id="web-whatsapp" target="_blank" rel="noopener noreferrer">${icon('whatsapp', 18)} Reply on WhatsApp</a>
        <button type="button" class="link" id="copy-web-reply">${icon('copy', 16)} Copy</button>
      </div>
      <p class="hint">Edit the draft, open WhatsApp and tap Send. Make sure you are using Steward’s WhatsApp account.</p>
    </div>
    <div class="buttons">
      ${item.status === 'new' ? `<button type="button" class="link" data-act="web-status" data-id="${item.id}" data-status="contacted">${icon('check', 16)} Mark contacted</button>` : ''}
      <button type="button" class="link" data-act="web-status" data-id="${item.id}" data-status="${item.status === 'archived' ? 'new' : 'archived'}">${item.status === 'archived' ? 'Reopen' : 'Archive'}</button></div>
    ${item.status === 'new' ? '<p class="hint">After you send your reply, choose Mark contacted.</p>' : ''}`,
  );
  const field = $('#web-reply'),
    select = $('#web-suggestion');
  const link = $('#web-whatsapp'),
    copy = $('#copy-web-reply');
  const drafts = { ...suggestions };
  let selectedReply = initial;
  const updateDraft = () => {
    drafts[selectedReply] = field.value;
    const text = field.value.trim();
    copy.disabled = !text;
    if (text) {
      link.href = whatsLink(item.phone, text);
      link.removeAttribute('aria-disabled');
    } else {
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
    }
  };
  field.oninput = updateDraft;
  select.onchange = () => {
    selectedReply = select.value;
    field.value = drafts[selectedReply];
    updateDraft();
  };
  copy.onclick = () => copyText(field.value.trim());
  updateDraft();
}
Object.assign(actionMap, {
  'web-filter': (el) => {
    webFilter = el.dataset.id;
    renderWebMessages();
  },
  'web-message': (el) => openWebMessage(el.dataset.id),
  'web-status': async (el) => {
    const item = board.web.messages.find((m) => m.id === el.dataset.id);
    if (!item) return toast('Refresh to see the latest enquiries.');
    el.disabled = true;
    try {
      await updateWeb(
        { action: 'status', id: item.id, version: item.version, status: el.dataset.status },
        'Enquiry updated',
      );
    } finally {
      el.disabled = false;
    }
  },
});
