// Steward’s project briefs have a separate contact, inbox and public route.
Object.assign(iconPaths, {
  globe:
    '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.4" ry="9.5"/><path d="M2.5 12h19M4.6 6.5Q12 9 19.4 6.5M4.6 17.5Q12 15 19.4 17.5"/>',
  store:
    '<path d="M4 11v10h16V11M5 3h14l3 6a3.3 3.3 0 0 1-6.6 0 3.4 3.4 0 0 1-6.8 0A3.3 3.3 0 0 1 2 9Z"/><path d="M10 21v-6h4v6"/>',
  bag: '<path d="M4 7h16l1 14H3L4 7Zm4 3V6a4 4 0 0 1 8 0v4"/>',
  monitor: '<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M12 18v3M8 21h8"/>',
});
const stewardHome = () => (portable ? '#steward' : '/steward');
const studioBack = () => (portable ? '#home' : '/');
const stewardMark = () =>
  `<span class="st-mark" aria-hidden="true">${icon('globe', 29)}</span><span>Steward<span class="st-dot">.</span></span>`;
const stewardGreeting = () =>
  'Hi Steward, I saw the ' + site.studio.name + ' website. Could we discuss a website for my project?';
let stewardContact = {},
  receivedProject = null,
  caseNumber = 0;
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
function applyWebContact(profile = stewardContact) {
  stewardContact = profile || {};
  const warning = $('#website-service-status');
  if (warning) warning.hidden = !stewardContact.unavailable;
  const { phone, facebook } = stewardContact;
  const social = contactLinks({ facebook });
  $('[data-web-socials]').innerHTML = social;
  $('[data-web-chat]').innerHTML = social;
  const channels = contactLinks(stewardContact, stewardGreeting(), false, stewardChannels);
  $('[data-web-direct]').innerHTML = channels
    ? `<div class="contact-channels st-contact-direct">${channels}</div>`
    : '';
  const quick = $('#steward-send-wa');
  if (quick) quick.hidden = !phone;
  const followup = $('[data-web-followup]');
  if (followup) {
    followup.innerHTML =
      phone && receivedProject
        ? `${external(whatsLink(phone, receivedProject), icon('whatsapp', 19) + ' Open WhatsApp', 'st-primary')}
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
    <p class="st-note">${icon('lock', 16)}<span>Steward keeps your enquiry for 180 days and uses your number for replies. If you hire Steward, the owner keeps your name, project details and payment records separately.</span></p>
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
    if (!stewardContact.phone || form.getAttribute('aria-busy') === 'true' || !form.reportValidity()) return;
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
      applyWebContact();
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
    applyWebContact();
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

// A client can send a private response without viewing the owner's tracking data.
function showStewardResponse(key) {
  const valid = /^([A-F0-9]{8})\/([a-zA-Z0-9_-]{43})$/.exec(key);
  document.title = 'Reply to Steward';
  $('#steward').innerHTML = `<main id="steward-main" class="sd-response" tabindex="-1">
    <div><a class="st-brand" href="${stewardHome()}">${stewardMark()}</a>
    <div class="sd-answer-card">${valid ? `<p class="st-overline">Website enquiry · ${valid[1]}</p>
    <h1>Reply to <em>Steward.</em></h1>
    <p>What would you like to do next?</p>
    <form class="stack" id="sd-answer">
      <fieldset><legend class="sr">Your response</legend><div class="sd-choices">${answerTypes.map((label) =>
        `<label><input type="radio" required name="choice" value="${esc(label)}"><span>${esc(label)}</span></label>`).join('')}</div></fieldset>
      <label class="field">Your message<textarea required name="text" maxlength="1200" rows="5" placeholder="Tell Steward what would work for you…"></textarea></label>
      <p class="hint">Only the website owner can read this reply. It stays with your original enquiry until it expires. This link works once.</p>
      ${errorArea}<button type="submit" class="st-primary">Send reply ${icon('right',18)}</button>
    </form>` : '<h1>Link incomplete</h1><p>Open the full link from Steward or ask for a new one.</p>'}</div>
    <a href="${stewardHome()}" class="sd-back">${icon('left',17)} Back to Steward</a></div>
  </main>`;
  window.scrollTo({top:0,behavior:'instant'});
  if (!valid) return;
  $('#sd-answer').onsubmit = event => submitTask(event, async data => {
    await request('/website-response', { ...data, reference: valid[1], token: valid[2] });
    if (!$('#sd-answer')) return;
    history.replaceState(null, '', portable ? '#steward' : '/steward');
    $('.sd-answer-card').innerHTML = `<div role="status"><p class="st-overline">${icon('check')} Reply received</p>
      <h1 tabindex="-1">Thank you.</h1><p>${portable ? 'This sample reply was saved in this browser.' : 'Steward will see your reply alongside your website enquiry.'}</p></div>`;
    $('.sd-answer-card h1').focus();
    if (portable) {
      for (const link of $$('.sd-response a')) link.onclick = () => navigate();
    }
  });
}
