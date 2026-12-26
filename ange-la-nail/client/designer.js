// All varnish and tip layers share the same coordinate system as the transparent hand.
const fingerAnchors = [
  [169, 340, -4, 0.8, 0.84],
  [295, 232, 7, 0.98, 0.95],
  [396, 187, 2, 1.04, 1],
  [505, 236, 11, 0.99, 0.99],
  [631, 522, 31, 1.08, 1.18],
];
const skinSamples = {
  cocoa: ['#633a2b', 'brightness(.54) saturate(.83) hue-rotate(-6deg)'],
  amber: ['#915534', 'brightness(.77) saturate(.91) hue-rotate(-4deg)'],
  copper: ['#bc744d', 'none'],
  sand: ['#d99d76', 'saturate(.78) brightness(1.16) contrast(.92)'],
  cream: ['#f5c9ae', 'saturate(.56) brightness(1.31) contrast(.84)'],
};
let manicure,
  designGroup = 'colour',
  drawingNumber = 0;
function tipOutline(shape, h) {
  const top = -h;
  const edge = Math.min(-33, top * 0.54);
  const start = `M0 0 Q-20 0 -21 -13 Q-23 -24 -22 ${edge} `;
  const end = ` Q23 -24 21 -13 Q20 0 0 0Z`;
  switch (shape) {
    case 'square':
      return start + `L-22 ${top + 5}Q-22 ${top} -17 ${top}H17Q22 ${top} 22 ${top + 5}L22 ${edge}` + end;
    case 'coffin':
      return start + `L-15 ${top + 3}Q-14 ${top} -11 ${top}H11Q14 ${top} 15 ${top + 3}L22 ${edge}` + end;
    case 'stiletto':
      return (
        start + `Q-20 ${edge - 10} -2 ${top + 3} Q0 ${top - 1} 2 ${top + 3} Q20 ${edge - 10} 22 ${edge}` + end
      );
    case 'oval':
      return start + `Q-22 ${top} 0 ${top}Q22 ${top} 22 ${edge}` + end;
    default:
      return start + `C-22 ${edge - 13} -11 ${top} 0 ${top} S22 ${edge - 13} 22 ${edge}` + end;
  }
}
function drawnHand(d, small = false) {
  const id = 'polish-' + ++drawingNumber + '-';
  const ref = (n) => 'url(#' + id + n + ')';
  const h = { short: 60, medium: 83, long: 109, xl: 141 }[d.length];
  const outline = tipOutline(d.shape, h);
  const lacquer = palette[d.colour][1];
  const metallic = d.finish === 'chrome',
    matte = d.finish === 'matte';
  const strip = metallic
    ? ['#21060dac', '#fff7', 'transparent', '#12031099', '#fff', '#fffc', '#ffffff45', '#23060e99', '#fff6']
    : ['#27081394', '#2306121a', '#fff3', '#fff1', '#ffffff05', '#26041422', '#2a040b86'];
  const stops = strip
    .map((colour, i) => `<stop offset="${i / (strip.length - 1)}" stop-color="${colour}"/>`)
    .join('');
  const decoration = (idx) => {
    if (d.detail === 'french')
      return `<path d="M-26 ${-h}v35Q0 ${-h - 7} 26 ${-h + 35}v-40Z" fill="#fff8e9"/>`;
    if (d.detail === 'swirl')
      return `<path d="M-26 -8C33 ${-h * 0.25} -34 ${-h * 0.7} 24 ${-h + 1}" stroke="${ref('gold')}" stroke-width="4" fill="none"/>`;
    if (d.detail === 'gems')
      return [
        [0, -9, 4.2],
        [-9, -11, 2.6],
        [9, -11, 2.6],
        ...(idx === 1
          ? [
              [0, -21, 3],
              [0, -30, 2],
            ]
          : []),
      ]
        .map(
          ([x, y, r]) =>
            `<circle cx="${x}" cy="${y}" r="${r + 0.8}" fill="${ref('gold')}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${ref('gem')}"/>`,
        )
        .join('');
    if (d.detail === 'bloom' && (idx === 1 || idx === 2))
      return `<g transform="translate(${idx === 1 ? 2 : -6} ${-h * 0.5}) rotate(${idx * 12})">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-8" rx="4.6" ry="7" fill="#fff9eb" transform="rotate(${a})"/>`).join('')}<circle r="4" fill="${ref('gold')}"/></g>`;
    return '';
  };
  return `<div class="hand-visual ${small ? 'mini-hand' : ''}" role="img" aria-label="${esc(designName(d) + ', ' + tones[d.tone] + ' hand preview')}">
    <img class="hand-skin" src="${photoSrc('hand')}" alt="" draggable="false" style="filter:${skinSamples[d.tone][1]}" loading="lazy">
    <svg aria-hidden="true" viewBox="0 0 810 810"><defs>
    <linearGradient id="${id}light">${stops}</linearGradient>
    <linearGradient id="${id}gold"><stop stop-color="#99611a"/><stop offset=".31" stop-color="#fff6ac"/><stop offset=".73" stop-color="#cd8b2f"/><stop offset="1" stop-color="#fffcc2"/></linearGradient>
    <radialGradient id="${id}gem" cx="30%" cy="25%"><stop stop-color="#fff"/><stop offset=".4" stop-color="#fffffa"/><stop offset=".7" stop-color="#c3c0d9"/><stop offset="1" stop-color="#696276"/></radialGradient>
    <clipPath id="${id}tip"><path d="${outline}"/></clipPath>
    <pattern id="${id}dust" width="13" height="17" patternUnits="userSpaceOnUse">
    <circle cx="1" cy="4" r="1" fill="#ffeda7"/><circle cx="10" cy="2" r="1.7" fill="white"/><circle cx="5" cy="9" r=".8" fill="#ffe3bc"/><path d="M10 9l1 3 2 1-2 1-1 3-1-3-2-1 2-1Z" fill="#fff9e2"/>
    </pattern></defs>
    ${fingerAnchors
      .map(
        ([x, y, deg, sx, sy], i) => `<g transform="translate(${x} ${y}) rotate(${deg}) scale(${sx} ${sy})">
      <path d="${outline}" fill="#490e0f45" transform="translate(.8 1.6)"/>
      <g clip-path="${ref('tip')}">
        <path d="${outline}" fill="${lacquer}"/>
        ${d.finish === 'glitter' ? `<path d="${outline}" fill="${ref('dust')}" opacity=".8"/>` : ''}
        ${decoration(i)}
        <path d="${outline}" fill="${ref('light')}" opacity="${matte ? 0.46 : 1}"/>
        ${
          matte
            ? ''
            : `<path d="M-14 -19 Q-19 ${-h * 0.59} -8 ${-h + 0.22 * h} Q-12 ${-h * 0.53} -11 -23 Q-11 -17 -14 -19" fill="#ffffffb8"/>
          <path d="M-11 -8Q-4 -4 5 -6" stroke="#fff8" stroke-width="1.4" fill="none"/>`
        }
      </g></g>`,
      )
      .join('')}
    </svg></div>`;
}
function loadDesign(raw) {
  manicure = defaultDesign(site, raw);
  renderDesigner();
  if (modal.open) closeModal();
  document.getElementById('designer').scrollIntoView({ behavior: 'instant' });
  eventCount('designer');
}
function designURL(d) {
  return siteBase() + (portable && !site.studio.siteUrl ? '' : '/') + '#design/' + new URLSearchParams(d);
}
function renderDesigner() {
  const section = $('#designer');
  const services = designServices(site);
  section.hidden = !services.length;
  for (const link of $$('a[href="#designer"]')) link.hidden = section.hidden;
  if (section.hidden) return;
  manicure = defaultDesign(site, manicure);
  section.innerHTML = `<div class="wrap">
    <div class="heading design-heading"><div><p class="eyebrow">Virtual try-on</p><h2>Design <em>your nails</em></h2></div>
    <button class="underlink" data-act="new-idea" type="button">${icon('photo', 17)} Send a photo</button></div>
    <div class="design-desk">
      <div class="design-canvas"><div class="preview-caption"><span>Live preview</span><button type="button" data-act="reset-manicure">${icon('refresh', 15)} Reset</button></div>
       <div id="hand-preview"></div>
       <div class="skin-strip"><strong>Skin tone</strong><div role="group" aria-label="Skin tone">
       ${Object.entries(tones)
         .map(
           ([key, name]) =>
             `<button type="button" aria-label="${name}" title="${name}" style="--tone:${skinSamples[key][0]}" data-act="tone" data-id="${key}" ${pressed(manicure.tone === key)}></button>`,
         )
         .join('')}</div></div>
      </div>
      <div class="design-options">
        <label class="field">Choose your service<select id="design-service">${options(
          services.map((s) => [s.id, s.name + ' · ' + duration(s.minutes)]),
          manicure.serviceId,
        )}</select></label>
        <div class="design-tabs" role="group" aria-label="Design choices">${['colour', 'shape', 'length', 'finish', 'detail'].map((key) => `<button type="button" data-act="design-tab" data-id="${key}" ${pressed(key === designGroup)}>${designTitles[key]}</button>`).join('')}</div>
        <div id="design-picks"></div>
        <div id="estimate" aria-live="polite"></div>
        <div class="design-buttons"><button class="btn" data-act="book-set" type="button">Book this set ${icon('upRight', 17)}</button>
        <button class="btn ghost" data-act="quote-set" type="button">Ask for a quote</button></div>
        <div class="design-tools"><button class="link" type="button" data-act="save-set">${icon('heart', 16)} Save design</button>
        <button class="link" type="button" data-act="share-set">${icon('share', 16)} Share</button></div>
        <small class="hint">A guide to your finished set. Shades may look different in person.</small>
      </div>
    </div>
   </div>`;
  $('#design-service').onchange = (e) => {
    manicure.serviceId = e.target.value;
    paintDesign();
  };
  paintDesign();
}
function paintDesign() {
  const d = manicure,
    group = designGroup,
    cost = designEstimate(site, d);
  $('#hand-preview').innerHTML = drawnHand(d);
  for (const button of $$('#designer [data-act="tone"],#designer [data-act="design-tab"]'))
    button.setAttribute(
      'aria-pressed',
      String((button.dataset.act === 'tone' ? d.tone : group) === button.dataset.id),
    );
  const active = site.designer.options[group];
  const choices = Object.entries(designLabels[group]).filter(([id]) => active[id].active);
  $('#design-picks').innerHTML =
    `<div class="picker-title">${designTitles[group]} <strong>${designLabels[group][d[group]]}${active[d[group]].fee ? ' · +' + price(active[d[group]].fee) : ''}</strong></div>
    <div role="group" aria-label="Choose ${designTitles[group].toLowerCase()}" class="${group === 'colour' ? 'swatches' : 'polish-options'}">
    ${choices
      .map(([key, label]) => {
        const fee = active[key].fee;
        const full = label + (fee ? ' +' + price(fee) : '');
        return `<button type="button" data-act="polish" data-id="${key}" aria-label="${esc(full)}" title="${esc(full)}" ${pressed(key === d[group])} ${group === 'colour' ? 'style="--swatch:' + palette[key][1] + '"' : ''}>
        ${group === 'colour' ? '' : `${group === 'shape' || group === 'length' ? `<svg viewBox="-26 -148 52 155" aria-hidden="true"><path fill="currentColor" d="${tipOutline(group === 'shape' ? key : d.shape, group === 'length' ? { short: 61, medium: 86, long: 109, xl: 138 }[key] : 107)}"/></svg>` : ''}<span>${label}${fee ? `<small>+${price(fee)}</small>` : ''}</span>`}</button>`;
      })
      .join('')}</div>`;
  $('#estimate').innerHTML =
    `<p>${esc(designName(d))}</p><div class="between"><span>Estimated total</span><strong>${price(cost.total)}</strong></div>
    ${cost.extra ? `<small>${cost.base == null ? 'Service price to agree' : price(cost.base)} + ${price(cost.extra)} in extras</small>` : ''}`;
}
Object.assign(actionMap, {
  'design-tab': (el) => {
    designGroup = el.dataset.id;
    paintDesign();
    eventCount('designer');
  },
  tone: (el) => {
    manicure.tone = el.dataset.id;
    paintDesign();
    eventCount('designer');
  },
  polish: (el) => {
    manicure[designGroup] = el.dataset.id;
    paintDesign();
    $('#design-picks [aria-pressed="true"]')?.focus({ preventScroll: true });
    eventCount('designer');
  },
  'reset-manicure': () => {
    manicure = defaultDesign(site);
    designGroup = 'colour';
    renderDesigner();
  },
  'save-set': () => saveManicure({ ...manicure }),
  'quote-set': () => ideaForm({ design: { ...manicure }, serviceId: manicure.serviceId }),
  'book-set': () => startBooking(manicure.serviceId, '', { design: { ...manicure } }),
  'share-set': () => {
    const link = designURL(manicure),
      online = link.startsWith('https://');
    const text = 'My set at ' + site.studio.name + ' · ' + designName(manicure) + (online ? '\n' + link : '');
    openModal(
      'compact share-set',
      `${closeButton()}<h2 id="modal-title">Share <em>my set</em></h2>
      ${drawnHand(manicure, true)}<p>${esc(designName(manicure))}</p>
      <div class="buttons">${external(whatsLink('', text), icon('whatsapp', 17) + ' WhatsApp', 'btn small')}
       <button type="button" class="btn ghost small" data-act="copy" data-value="${esc(link)}">${icon('copy', 16)} Copy ${online ? '' : 'local '}link</button></div>
       ${online ? '' : '<p class="hint">Local links open on this computer. WhatsApp shares the design description until the site is online.</p>'}`,
    );
  },
});
