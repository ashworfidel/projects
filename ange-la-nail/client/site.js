// The featured edit is a four-look campaign. Changing a look updates the image, caption and rolling counter together.
let featureIndex = 0,
  menuExpanded = false,
  menuCategory = '',
  galleryCategory = '',
  savedOnly = false,
  showAllLooks = false;
let savedLooks = new Set();
try {
  savedLooks = new Set(JSON.parse(localStorage.getItem('studio-saved') || '[]'));
} catch {}
let activeLook = null,
  stageIndex = 3;
const featured = () =>
  site.features.length ? site.features.map(lookFor).filter(Boolean) : site.gallery.slice(0, 1);
function heroImage(look, index) {
  const wide = ['bordeaux', 'pearl', 'velvet', 'aura'].includes(look.image);
  return `<div class="hero-pic ${index === featureIndex ? 'current' : ''} ${wide ? '' : 'portrait'}" data-index="${index}" aria-hidden="${index !== featureIndex}">${pic(look.image, look.description, look.position, index === 0 ? 'fetchpriority="high"' : 'fetchpriority="low"')}</div>`;
}
function saveButton(look, classes = '') {
  const saved = savedLooks.has(look.id);
  return `<button type="button" class="round save ${classes}" data-act="save-look" data-id="${look.id}" ${pressed(saved)} aria-label="${saved ? 'Unsave' : 'Save'} ${esc(look.name)}">${icon('heart', 21, saved)}</button>`;
}
function paintFeature(delta = 0) {
  const looks = featured();
  $('.carousel').hidden = looks.length < 2;
  $('#look-label').hidden = !looks.length;
  $('.total').textContent = pad(looks.length);
  if (!looks.length) {
    featureIndex = 0;
    $('#hero-images').innerHTML = heroImage(studioCover(site), 0);
    return;
  }
  if (looks.length < 2 && delta) return;
  const old = featureIndex;
  featureIndex = (featureIndex + delta + looks.length) % looks.length;
  const look = looks[featureIndex];
  const stage = $('#hero-images');
  if (!delta) stage.innerHTML = looks.map(heroImage).join('');
  else {
    const prior = stage.children[old],
      next = stage.children[featureIndex];
    stage.style.setProperty('--dir', Math.sign(delta));
    prior.classList.remove('current');
    prior.setAttribute('aria-hidden', 'true');
    next.classList.add('current');
    next.setAttribute('aria-hidden', 'false');
  }
  $('.hero').dataset.look = look.id;
  $('#active-index').innerHTML = `<span>${pad(featureIndex + 1)}</span>`;
  $('.count i').style.transform = 'scaleX(' + (featureIndex + 1) / looks.length + ')';
  $('#look-label').innerHTML =
    `<button class="featured-caption" type="button" data-act="look" data-id="${look.id}"><span class="eyebrow">Featured look</span><span class="featured-name">${esc(look.name)} ${icon('upRight', 17)}</span></button>${saveButton(look)}`;
}
function headerBrand(name) {
  const short = name.replace(/\s+nail\s+studio$/i, '').trim();
  const size = short.length > 20 ? 'extended' : short.length > 11 ? 'wide' : '';
  return `${emblem()}<span class="salon-name ${size}"><span>${esc(short)}</span><small>Nail Studio</small></span>`;
}
function renderHeader() {
  const s = site.studio;
  document.title = /\bnail studio$/i.test(s.name) ? s.name : s.name + ' — Nail Studio';
  for (const a of $$('[data-brand]')) {
    a.innerHTML = a.closest('#topbar') ? headerBrand(s.name) : brand(s.name);
    a.setAttribute('aria-label', s.name + ' home');
  }
  $('.nav-socials').innerHTML = contactLinks(s, '', false, ['instagram']);
  $('#hero-sub').textContent =
    'Custom nail art, manicures and pedicures, ' +
    (s.home && s.studio
      ? 'in the studio or in the comfort of your home.'
      : s.home
        ? 'in the comfort of your home.'
        : 'in a private studio, by appointment.');
  paintFeature();
}
function filterSet(active, values, act, first) {
  return ['', ...values]
    .map(
      (k) =>
        `<button type="button" class="pill" ${pressed(active === k)} data-act="${act}" data-value="${esc(k)}">${esc(k || first)}</button>`,
    )
    .join('');
}
function renderServices() {
  const full = site.services.length > 4;
  const toggle = $('#menu-toggle');
  toggle.hidden = !full;
  toggle.setAttribute('aria-expanded', String(menuExpanded));
  toggle.innerHTML = menuExpanded
    ? 'Show less ' + icon('minus', 18)
    : 'View all services ' + icon('upRight', 17);
  const categories = $('#menu-categories');
  categories.hidden = !menuExpanded && full;
  categories.innerHTML = filterSet(
    menuCategory,
    categoryNames.filter((name) => site.services.some((s) => s.category === name)),
    'menu-filter',
    'All services',
  );
  let items =
    menuExpanded || !full
      ? site.services.filter((s) => !menuCategory || s.category === menuCategory)
      : site.services.slice(0, 4);
  $('#menu-list').innerHTML = items
    .map(
      (s) => `<article class="service">
    <button type="button" data-act="book" data-id="${s.id}" class="service-target" aria-label="Book ${esc(s.name)}">
      <span class="service-image crop">${pic(s.image, '', 50, 'loading="lazy"')}<span class="service-go">${icon('upRight', 19)}</span></span>
      <span class="service-title">${esc(s.name)}</span>
    </button>
    <p>${esc(s.description)}</p>
    <div class="svc-meta"><span>${icon('time', 15)} ${duration(s.minutes)}</span><strong>${price(s.price)}</strong></div>
  </article>`,
    )
    .join('');
}
function galleryCategories() {
  for (const field of ['style', 'shape']) {
    const select = $('#gallery-' + field);
    const values = [...new Set(site.gallery.map((g) => g[field]).filter(Boolean))].sort();
    select.innerHTML = options([['', 'All ' + field + 's'], ...values], select.value);
    select.parentElement.hidden = !values.length;
  }
  const cats = categoryNames.filter((c) => site.gallery.some((g) => serviceFor(g.service)?.category === c));
  if (!cats.includes(galleryCategory)) galleryCategory = '';
  $('#gallery-categories').innerHTML = filterSet(galleryCategory, cats, 'gallery-filter', 'All looks');
}
function searchLook(look, tokens) {
  return designMatches(look, serviceFor(look.service), tokens);
}
function renderGallery() {
  const empty = !site.gallery.length;
  for (const el of $$('#gallery .search-field,#gallery .filter-row,#gallery .gallery-foot'))
    el.hidden = empty;
  if (empty) {
    $('#gallery-list').innerHTML =
      `<div class="empty full"><h3>New designs are coming soon.</h3><p>Have a look in mind? Tell me about it when you book.</p><button type="button" class="btn" data-act="book">Book an appointment ${icon('upRight', 17)}</button></div>`;
    return;
  }
  const q = salonQuery($('#gallery-query').value),
    style = $('#gallery-style').value,
    shape = $('#gallery-shape').value;
  const looks = site.gallery.filter(
    (g) =>
      (!galleryCategory || serviceFor(g.service)?.category === galleryCategory) &&
      (!style || g.style === style) &&
      (!shape || g.shape === shape) &&
      (!savedOnly || savedLooks.has(g.id)) &&
      searchLook(g, q),
  );
  const btn = $('[data-act="saved-only"]');
  btn.setAttribute('aria-pressed', String(savedOnly));
  const count = site.gallery.filter((g) => savedLooks.has(g.id)).length;
  $('#saved-label').textContent = 'Saved' + (count ? ' (' + count + ')' : '');
  $('#gallery-count').textContent = looks.length + ' matching ' + (looks.length === 1 ? 'design' : 'designs');
  $('#gallery-list').innerHTML =
    looks
      .slice(0, showAllLooks ? looks.length : 8)
      .map(
        (g) => `<article class="look-card">
    <button type="button" data-act="look" data-id="${g.id}">
      <span class="look-image crop">${pic(g.image, g.description, g.position, 'loading="lazy"')}<span class="view-look" aria-hidden="true">View look ${icon('upRight', 16)}</span></span>
      <span class="look-title">${esc(g.name)}</span><span class="look-meta">${esc([g.style, g.shape].filter(Boolean).join(' · '))}</span>
    </button>${saveButton(g)}</article>`,
      )
      .join('') ||
    `<div class="empty full"><h3>${savedOnly ? 'No saved looks here' : 'No matching looks'}</h3><p>${savedOnly ? 'Use the heart on a design to save it on this device.' : 'Try a different colour, style or service.'}</p><button class="underlink" type="button" data-act="gallery-reset">Show all looks ${icon('right', 16)}</button></div>`;
  const more = $('#more-looks');
  more.hidden = looks.length <= 8;
  more.innerHTML = showAllLooks
    ? 'Show fewer looks ' + icon('minus', 16)
    : 'View all ' + looks.length + ' looks ' + icon('plus', 16);
  $('#gallery-note').textContent = looks.some((g) => g.sample)
    ? 'Inspiration includes AI-generated examples. Open a look to see each stage.'
    : 'Open a design to explore the finished set.';
}
function resetGallery(query = '') {
  galleryCategory = '';
  savedOnly = false;
  showAllLooks = false;
  $('#gallery-style').value = '';
  $('#gallery-shape').value = '';
  $('#gallery-query').value = query;
  galleryCategories();
  renderGallery();
}
async function toggleSave(el) {
  const id = el.dataset.id,
    wasSaved = savedLooks.has(id);
  if (member && activeView === 'visitor') {
    await memberAction({ action: 'heart', id, save: !wasSaved });
    if (!wasSaved) eventCount('save', { id });
    toast(wasSaved ? 'Removed from saved looks' : 'Saved to My account');
    return;
  }
  if (!wasSaved) eventCount('save', { id });
  if (wasSaved) savedLooks.delete(id);
  else savedLooks.add(id);
  try {
    localStorage.setItem('studio-saved', JSON.stringify([...savedLooks]));
  } catch {}
  const g = lookFor(id);
  for (const button of $$('.save[data-id="' + id + '"]')) {
    button.setAttribute('aria-pressed', String(!wasSaved));
    button.setAttribute('aria-label', (wasSaved ? 'Save ' : 'Unsave ') + g.name);
    button.innerHTML = icon('heart', 21, !wasSaved);
  }
  if (savedOnly && wasSaved) renderGallery();
  const count = site.gallery.filter((g) => savedLooks.has(g.id)).length;
  $('#saved-label').textContent = 'Saved' + (count ? ' (' + count + ')' : '');
  toast(wasSaved ? 'Removed from saved looks' : 'Saved to your gallery');
}
function showLook(id, fromLink = false) {
  const g = lookFor(id);
  if (!g) {
    toast('That design is no longer listed.');
    return;
  }
  activeLook = g;
  eventCount('view', { id: g.id });
  const s = serviceFor(g.service);
  stageIndex = 3;
  const labels = ['Before', 'Process', 'Full set', 'Detail'];
  const media = [...g.stages, g.image];
  const stageButtons = media
    .map((key, i) =>
      !key
        ? ''
        : `<button type="button" data-act="stage" data-stage="${i}" ${pressed(i === 3)}><span class="crop">${pic(key, '', i === 3 ? g.position : 50)}</span>${labels[i]}</button>`,
    )
    .join('');
  openModal(
    'look-panel',
    `${closeButton()}<div class="look-layout">
    <div class="look-media">
      <div class="stage-photo" id="stage-photo" aria-live="polite"></div>
      <div class="stages" aria-label="Design stages">${stageButtons}</div>
    </div>
    <div class="look-copy">
      <p class="eyebrow">${esc(s?.category || 'Nail design')} · ${esc(g.style)}</p>
      <h2 id="modal-title">${esc(g.name)}</h2>
      <p>${esc(g.description)}</p>
      ${g.tools ? `<p class="tools"><strong>Tools &amp; materials</strong>${esc(g.tools)}</p>` : ''}
      ${g.sample ? '<p class="sample-note">AI-generated design inspiration</p>' : ''}
      ${s ? `<div class="look-price"><strong>${esc(s.name)}</strong><span>${duration(s.minutes)} · ${price(s.price)}</span></div>` : ''}
      <div class="buttons"><button type="button" class="btn" data-act="book" data-id="${s?.id || ''}" data-look="${g.id}">Book this look ${icon('upRight', 18)}</button>${saveButton(g)}${roundButton('share', 'share', 'Share this design', 'data-id="' + g.id + '"')}</div>
      ${!portable && activeView === 'visitor' ? `<button class="link idea-look" data-act="ask-look" data-id="${g.id}" type="button">${icon('inbox', 16)} Request a custom version</button>` : ''}
    </div>
  </div>`,
  );
  switchStage(3);
  onSwipe($('#stage-photo'), (delta) => advanceStage(delta));
  if (!fromLink) modal.dataset.look = id;
}
function switchStage(i) {
  const g = activeLook;
  const media = [...g.stages, g.image];
  if (!media[i]) return;
  stageIndex = i;
  const names = ['Before the service', 'In progress', 'The full finished set', 'Close-up'];
  $('#stage-photo').classList.toggle('whole-photo', i < 3 || !pictureMap[media[i]]);
  $('#stage-photo').innerHTML =
    pic(media[i], names[i] + ' · ' + g.name, i === 3 ? g.position : 50) +
    roundButton('enlarge', 'expand', 'Enlarge photo');
  for (const b of $$('.stages button')) b.setAttribute('aria-pressed', String(+b.dataset.stage === i));
}
function advanceStage(delta) {
  const list = $$('.stages button').map((el) => +el.dataset.stage);
  switchStage(list[(list.indexOf(stageIndex) + delta + list.length) % list.length]);
}
function singleLookResult(g) {
  const service = serviceFor(g.service);
  const labels = ['Before', 'Process', 'Full set'];
  const photos = g.stages
    .map((key, i) =>
      key
        ? `<button type="button" data-act="result-stage" data-id="${g.id}" data-stage="${i}">
    <span class="crop">${pic(key)}</span>${labels[i]}</button>`
        : '',
    )
    .join('');
  return `<div class="single-result">
    <button type="button" class="result-look" data-act="look" data-id="${g.id}">
      <span class="crop">${pic(g.image, '', g.position)}</span>
      <span class="result-caption">
        <strong>${esc(g.name)} ${icon('upRight', 19)}</strong>
        <small>${esc([service?.category, g.style, g.shape].filter(Boolean).join(' · '))}</small>
        ${g.sample ? '<small>AI-generated inspiration</small>' : ''}
      </span>
    </button>
    ${photos ? `<div class="result-process">${photos}</div>` : ''}
    ${
      service
        ? `<div class="result-book"><span>${esc(service.name)}<small>${duration(service.minutes)} · ${price(service.price)}</small></span>
       <button type="button" class="btn small" data-act="book" data-id="${service.id}" data-look="${g.id}">Book this look ${icon('upRight', 16)}</button></div>`
        : ''
    }
  </div>`;
}
actionMap['result-stage'] = (el) => {
  showLook(el.dataset.id);
  switchStage(Number(el.dataset.stage));
};
function searchSite() {
  openModal(
    'compact search-panel',
    `${closeButton()}<h2 id="modal-title">Search the <em>studio</em></h2>
    <label class="search-field">${icon('search')}<input aria-label="Search" id="site-search" autocomplete="off" type="search" maxlength="120" enterkeyhint="search" placeholder="Try red French tips or gel pedi" autofocus></label>
    <div id="results" aria-live="polite"></div>`,
  );
  const field = $('#site-search'),
    results = $('#results');
  const suggestions = [...new Set(site.gallery.map((g) => g.style))].slice(0, 5);
  function update() {
    const q = field.value.trim(),
      tokens = salonQuery(q);
    const services = site.services.filter((s) => serviceMatches(s, tokens));
    const looks = site.gallery.filter((g) => searchLook(g, tokens));
    const ideas =
      suggestions.length && (!q || (!looks.length && !services.length))
        ? `<div class="search-ideas">${suggestions.map((word) => `<button type="button" class="pill" data-act="idea" data-value="${esc(word)}">${esc(word)}</button>`).join('')}</div>`
        : '';
    const gallery = looks.length
      ? `<div class="search-heading"><p class="eyebrow">${looks.length === 1 ? '1 design' : 'Designs · ' + looks.length}</p>
      <button type="button" class="link" data-act="search-gallery">View in gallery ${icon('upRight', 15)}</button></div>
      ${
        looks.length === 1
          ? singleLookResult(looks[0])
          : `<div class="result-grid ${looks.length === 2 ? 'two-designs' : ''}">${looks
              .slice(0, q ? 6 : innerWidth < 540 ? 4 : 3)
              .map(
                (g) => `<button type="button" class="result-look" data-act="look" data-id="${g.id}">
        <span class="crop">${pic(g.image, '', g.position)}</span>
        <strong>${esc(g.name)}</strong><small>${esc([g.style, g.shape].filter(Boolean).join(' · '))}</small></button>`,
              )
              .join('')}</div>`
      }`
      : '';
    const menu = services.length
      ? `<p class="eyebrow">Services</p>${services
          .slice(0, q ? services.length : 4)
          .map(
            (s) =>
              `<button class="result" type="button" data-act="book" data-id="${s.id}">${pic(s.image)}<span>${esc(s.name)}<small>${duration(s.minutes)} · ${price(s.price)}</small></span>${icon('upRight', 17)}</button>`,
          )
          .join('')}`
      : '';
    results.innerHTML =
      ideas + (gallery + menu || '<p class="muted">No matches. Try another service, shape or colour.</p>');
    results.scrollTop = 0;
  }
  field.oninput = update;
  field.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const go = $('[data-act="search-gallery"]', results) || $('.result', results);
      if (go) go.click();
    }
  };
  update();
}
actionMap.idea = (button) => {
  const input = $('#site-search');
  input.value = button.dataset.value;
  input.dispatchEvent(new Event('input'));
  input.focus({ preventScroll: true });
};
actionMap['search-gallery'] = () => {
  const q = $('#site-search').value;
  closeModal();
  resetGallery(q);
  if (location.hash !== '#gallery') location.hash = 'gallery';
  else $('#gallery').scrollIntoView();
};
let reviewsExpanded = false;
actionMap['all-reviews'] = () => {
  reviewsExpanded = !reviewsExpanded;
  renderReviews();
  if (!reviewsExpanded) $('#reviews').scrollIntoView();
};
function renderReviews() {
  const all = site.reviews;
  const summary = $('#rating-summary');
  $('#reviews').classList.toggle('no-reviews', all.length === 0);
  $('#review-actions').hidden = !all.length;
  const toggle = $('[data-act="all-reviews"]');
  toggle.hidden = all.length <= 3;
  toggle.setAttribute('aria-expanded', String(reviewsExpanded));
  toggle.innerHTML = reviewsExpanded
    ? 'Show fewer ' + icon('minus', 16)
    : 'View all reviews ' + icon('plus', 16);
  if (!all.length) {
    summary.innerHTML = '';
    $('#review-list').innerHTML =
      `<div class="first-review"><p>After your appointment, select your visit here to rate it. Guest bookings can also use a private booking link.</p><button type="button" class="underlink" data-act="review-help">Leave a review ${icon('upRight', 16)}</button></div>`;
    return;
  }
  const avg = all.reduce((n, r) => n + r.rating, 0) / all.length;
  summary.innerHTML = `${stars(Math.round(avg))}<strong>${avg.toFixed(1)} / 5</strong> · ${all.length} verified ${all.length === 1 ? 'review' : 'reviews'}`;
  $('#review-list').innerHTML = all
    .slice(0, reviewsExpanded ? all.length : 3)
    .map(
      (r) =>
        `<figure class="review">${stars(r.rating)}<blockquote>“${esc(r.text)}”</blockquote><figcaption><strong>${esc(r.name)}</strong><span>${esc(r.service)}</span></figcaption></figure>`,
    )
    .join('');
}
function renderInfo() {
  const s = site.studio;
  $('#artist-photo').src = photoSrc(s.artistPhoto || 'artist');
  $('#artist-photo').alt = s.artistPhoto?.startsWith('upload-')
    ? 'The artist behind ' + s.name
    : 'A nail technician adding deep red polish with a fine brush';
  $('#founder-title').innerHTML = s.artist
    ? 'Meet <em>' + esc(s.artist) + '</em>'
    : 'Meet your <em>nail artist</em>';
  $('#bio').innerHTML = s.bio
    .split(/\n+/)
    .filter(Boolean)
    .map((line) => '<p>' + esc(line) + '</p>')
    .join('');
  const items = [
    [
      'How do I choose a service?',
      'For colour on your natural nails, choose a manicure. For more length, explore extensions. If you have a design in mind, open it in the gallery and choose “Book this look”.',
    ],
    [
      'Where will my appointment take place?',
      [
        s.studio
          ? s.location
            ? 'Studio visits take place at ' + s.location + '.'
            : 'For studio bookings, I’ll share the exact location privately before your appointment.'
          : '',
        s.home
          ? 'For a home visit, include your address when booking.' +
            (s.area ? ' I travel to ' + s.area + '.' : ' I’ll check your area with you on WhatsApp.')
          : '',
      ]
        .filter(Boolean)
        .join(' '),
    ],
    [
      'Can I bring a reference photo?',
      'Attach a photo when booking or requesting a quote. Guests can follow their quote through a private link. An account is optional.',
    ],
    [
      'What happens after I book?',
      'You’ll see an on-screen confirmation with a booking reference and an option to save the appointment to your calendar. Keep your reference for any changes.' +
        (site.services.some((s) => s.price === null)
          ? ' For a service marked “Price on request”, I’ll agree the price with you before your visit.'
          : ''),
    ],
    [
      'How can I change my appointment?',
      s.phone
        ? 'Send a WhatsApp message with your booking reference and preferred new time.'
        : 'Contact the studio with your booking reference and preferred new time.',
    ],
  ];
  $('#faq-items').innerHTML = items
    .map(
      ([title, body], i) =>
        `<details><summary>${esc(title)}${icon('plus')}</summary><p>${esc(body)} ${i === items.length - 1 && s.phone ? external(whatsLink(s.phone), 'Message on WhatsApp', 'inline-link') : ''}</p></details>`,
    )
    .join('');
  $('#socials').innerHTML = contactLinks(s);
  $('#footer-email').innerHTML = s.email
    ? `<a href="mailto:${esc(s.email)}">${icon('mail', 17)} ${esc(s.email)}</a>`
    : '';
  const visitLink = (kind, shape, title, detail) =>
    s[kind]
      ? `<a class="visit-link" href="#book/${kind}" data-kind="${kind}" data-act="visit-book">
        ${icon(shape, 19)}<span>${title}${detail ? `<small>${esc(detail)}</small>` : ''}</span>${icon('next', 16)}
      </a>`
      : '';
  $('#contact').innerHTML = `<span class="eyebrow">Plan a visit</span>
    ${visitLink('studio', 'pin', 'Studio by appointment', s.location)}
    ${visitLink('home', 'home', 'Home visits available', s.area)}
    <button type="button" class="footer-share" data-act="share">${icon('share', 16)} Share the studio</button>`;
  $('#copyright').textContent = '© ' + site.today.slice(0, 4) + ' ' + s.name;
}
function openMenu() {
  openModal(
    'mobile-menu',
    `<div class="menu-intro"><h2 id="modal-title" class="brand">${brand(site.studio.name)}</h2>${closeButton()}</div>
    <div class="buttons mobile-account"><button class="btn small ghost" data-act="account" type="button">${icon('user', 17)} My account</button><button type="button" class="btn small ghost" data-act="search">${icon('search', 17)} Search</button></div><nav aria-label="Mobile navigation">${$$(
      '.nav-links a:not([hidden])',
    )
      .map((a) => `<a href="${a.hash}" data-act="nav-link">${a.textContent} ${icon('upRight')}</a>`)
      .join('')}</nav>
    <div class="buttons"><button type="button" class="btn" data-act="book">${icon('calendar')} Book now</button></div>
    <div class="contact-channels">${contactLinks(site.studio, '', false, ['instagram'])}</div>`,
  );
}
function renderSiteContent() {
  renderHeader();
  renderServices();
  galleryCategories();
  renderGallery();
  renderInfo();
  renderDesigner();
  renderReviews();
}
Object.assign(actionMap, {
  menu: openMenu,
  'nav-link': closeModal,
  search: searchSite,
  'next-look': () => paintFeature(1),
  'prev-look': () => paintFeature(-1),
  'save-look': toggleSave,
  look: (el) => showLook(el.dataset.id),
  stage: (el) => switchStage(Number(el.dataset.stage)),
  share: (el) => shareStudio(el.dataset.id),
  'native-share': async (el) => {
    try {
      await navigator.share({ title: site.studio.name, url: el.dataset.value });
    } catch (e) {
      if (e.name !== 'AbortError') await copyText(el.dataset.value);
    }
  },
  'menu-more': () => {
    menuExpanded = !menuExpanded;
    menuCategory = '';
    renderServices();
  },
  'menu-filter': (el) => {
    menuCategory = el.dataset.value;
    renderServices();
    $('[data-act="menu-filter"][aria-pressed=true]')?.focus({ preventScroll: true });
  },
  'gallery-filter': (el) => {
    galleryCategory = el.dataset.value;
    showAllLooks = false;
    galleryCategories();
    renderGallery();
    $('[data-act="gallery-filter"][aria-pressed=true]')?.focus({ preventScroll: true });
  },
  'saved-only': () => {
    savedOnly = !savedOnly;
    renderGallery();
  },
  'gallery-reset': () => resetGallery(),
  'more-looks': () => {
    showAllLooks = !showAllLooks;
    renderGallery();
    if (!showAllLooks) $('#gallery').scrollIntoView();
  },
});
function paintPhotoViewer() {
  const g = activeLook,
    media = [...g.stages, g.image],
    names = ['Before', 'Process', 'Full set', 'Detail'];
  const multi = media.filter(Boolean).length > 1;
  viewer.innerHTML = `<div class="between"><span>${esc(g.name)} · ${names[stageIndex]}</span>${roundButton('shrink', 'x', 'Close full-size view')}</div>
    <div id="viewer-image">${pic(media[stageIndex], g.description)}</div>
    ${multi ? `<div class="buttons">${roundButton('viewer-back', 'left', 'Previous stage')}${roundButton('viewer-next', 'right', 'Next stage')}</div>` : ''}`;
  if (!viewer.open) viewer.showModal();
  if (multi)
    onSwipe($('#viewer-image'), (delta) => {
      advanceStage(delta);
      paintPhotoViewer();
    });
}
viewer.addEventListener('keydown', (e) => {
  if (!$('#full-photo [data-act="viewer-next"]')) return;
  if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
    e.preventDefault();
    advanceStage(e.key === 'ArrowRight' ? 1 : -1);
    paintPhotoViewer();
  }
});
Object.assign(actionMap, {
  enlarge: paintPhotoViewer,
  shrink: () => viewer.close(),
  'viewer-back': () => {
    advanceStage(-1);
    paintPhotoViewer();
  },
  'viewer-next': () => {
    advanceStage(1);
    paintPhotoViewer();
  },
});
