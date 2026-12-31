// Visitors choose whether to share salon usage counts. Booking and quotes work either way.
const measuresKey = 'studio-measures-v2';
let visitorChoice = null,
  browserSession = null,
  pageCounted = false,
  interacted = false,
  searchDelay,
  lastPhrase = '';
function readConsent() {
  try {
    const value = JSON.parse(localStorage.getItem(measuresKey));
    if (value?.until > Date.now() && typeof value.allow === 'boolean') return value;
  } catch {}
  return null;
}
function visitChannel() {
  const siteURL = new URL(location.href),
    source = siteURL.searchParams.get('utm_source')?.toLowerCase();
  let host = '';
  try {
    host = new URL(document.referrer).hostname;
  } catch {}
  if (['ig', 'instagram'].includes(source) || /(^|\.)instagram\.com$/.test(host)) return 'Instagram';
  if (['fb', 'facebook'].includes(source) || /(^|\.)(facebook\.com|fb\.com)$/.test(host)) return 'Facebook';
  if (['wa', 'whatsapp'].includes(source) || /(^|\.)(wa\.me|whatsapp\.com)$/.test(host)) return 'WhatsApp';
  if (['google', 'bing'].includes(source) || /(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com)$/.test(host))
    return 'Search engine';
  return host && host !== location.hostname ? 'Other website' : 'Direct / unknown';
}
function eventCount(action, info = {}) {
  if (portable || activeView !== 'visitor' || !visitorChoice?.allow || visitorChoice.until < Date.now())
    return;
  if (action === 'designer') {
    if (interacted) return;
    interacted = true;
  }
  if (action === 'page') {
    if (pageCounted) return;
    pageCounted = true;
  }
  try {
    const prior = JSON.parse(sessionStorage.getItem('studio-session-count'));
    if (prior?.until > Date.now() && prior.browser === visitorChoice.browser) browserSession = prior;
  } catch {}
  if (!browserSession || browserSession.until <= Date.now())
    browserSession = { browser: visitorChoice.browser, session: randomKey(), channel: visitChannel() };
  browserSession.until = Date.now() + 1800000;
  try {
    sessionStorage.setItem('studio-session-count', JSON.stringify(browserSession));
  } catch {}
  const { browser, session, channel } = browserSession;
  request('/metrics', { consent: true, browser, session, channel, action, ...info }).catch(() => {});
}
function countSearch(value) {
  clearTimeout(searchDelay);
  if (!visitorChoice?.allow || !value.trim()) return;
  const phrase = searchPhrase(value, site);
  searchDelay = setTimeout(() => {
    if (lastPhrase === (phrase || '?')) return;
    lastPhrase = phrase || '?';
    eventCount('search', { value: phrase });
  }, 700);
}
function consentButtons() {
  return `<div class="consent-buttons">
   <button class="btn small" type="button" data-act="consent" data-id="yes">Allow analytics</button>
   <button class="btn small ghost" type="button" data-act="consent" data-id="no">No thanks</button>
   </div>`;
}
function initMetrics() {
  if (portable) return;
  visitorChoice = readConsent();
  const area = $('#privacy-choice');
  if (!visitorChoice && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1') {
    area.innerHTML = `<div class="wrap consent-line"><div><strong>Help us choose new styles</strong>
    <p>May we count visits, approximate areas, popular looks and nail searches? <button data-act="privacy" type="button">Privacy options ${icon('settings', 14)}</button></p></div>
    ${consentButtons()}</div>`;
    area.hidden = false;
  } else area.hidden = true;
  eventCount('page');
}
function privacyScreen() {
  openModal(
    'compact prose',
    `${closeButton()}<h2 id="modal-title">Your <em>privacy</em></h2>
  <p>${portable ? 'This preview keeps sample appointments in this browser. Use fictional details only.' : 'Your booking details, notes, contact information and any address help the studio arrange your visit. Inspiration photos are private. Contact the studio for help correcting or removing your information.'}</p>
  <p>Hearts stay on your device until you choose to import them. When signed in, favourites, requests and new bookings are saved to your account. Your email is your sign-in name. It does not grant access to guest bookings.</p>
  ${portable ? '' : '<p>Guests can request a quote without creating an account. Anyone with your private request link can read the conversation, reply or book the quote. Keep the link private. Only the studio can retrieve your attached photo after you send it as a guest.</p>'}
  ${portable ? '' : '<p>If you choose to remember a guest visit, this browser can find it for reviews for up to 120 days. Choose Leave a review → Forget visits on this device to remove access. Keep your private link somewhere safe.</p>'}
  <p>Only a review you choose to submit for publication can appear with your display name, service and rating. Social buttons open the relevant app. Messages are never sent automatically.</p>
  ${
    portable
      ? ''
      : `<h3>Website enquiries</h3>
    <p>Steward’s dashboard holds website requests, replies, follow-ups and enquiry notes for 180 days from the original enquiry. If you hire Steward, your name, project, progress and payment records are kept separately beyond those 180 days. Only people with owner access can read them. A private reply link lets you send one response. Opening WhatsApp creates a draft. Steward can record details from a chat manually.</p>
    <h3>Optional analytics</h3>
    <p>With permission we count visits using a random browser ID, broad referral source, approximate location from hosting, designs opened or saved and recognised nail searches. We never ask for GPS. These counts are kept for up to 90 days, separate from booking and request records.</p>
    <p>You can change this choice here. Booking, rewards and design requests work either way. Counties and preferences you choose to share with the studio may be counted in the owner’s reports.</p>
    <p><strong>Analytics are ${visitorChoice?.allow ? 'on' : 'off'}.</strong></p>${consentButtons()}`
  }`,
  );
}
actionMap.privacy = privacyScreen;
actionMap.consent = (el) => {
  const allow = el.dataset.id === 'yes';
  visitorChoice = { allow, until: Date.now() + 90 * 86400000, ...(allow ? { browser: randomKey() } : {}) };
  try {
    localStorage.setItem(measuresKey, JSON.stringify(visitorChoice));
    sessionStorage.removeItem('studio-session-count');
  } catch {}
  browserSession = null;
  $('#privacy-choice').hidden = true;
  if (modal.open) closeModal();
  if (allow) eventCount('page');
  toast(allow ? 'Thank you for sharing usage counts' : 'Optional analytics are off');
};
window.addEventListener('storage', (e) => {
  if (e.key === measuresKey) {
    visitorChoice = readConsent();
    browserSession = null;
    $('#privacy-choice').hidden = true;
  }
});
document.addEventListener('input', (e) => {
  if (e.target.matches('#site-search,#gallery-query')) countSearch(e.target.value);
});
document.addEventListener('change', (e) => {
  if (e.target.matches('#gallery-shape,#gallery-style') && e.target.value)
    eventCount('filter', { value: e.target.value });
});
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act="idea"]');
  if (btn) countSearch(btn.dataset.value);
});
