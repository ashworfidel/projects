// This adapter exists only in the portable HTML preview. It never submits data to the real studio.
const previewKey = 'nail-preview-v2';
let previewMemory = { config: newStudio(), visits: [], images: {} };
let demoSession = false;
function readPreview() {
  try {
    return JSON.parse(localStorage.getItem(previewKey)) || previewMemory;
  } catch {
    return previewMemory;
  }
}
function demoRequest(endpoint, input = {}) {
  const demo = readPreview();
  const { config, visits, images } = demo;
  const [route, qs] = endpoint.split('?');
  const query = Object.fromEntries(new URLSearchParams(qs));
  const id = randomKey().slice(0, 18);
  const target = visits.find((v) => v.id === input.id);
  const invite = visits.find((v) => v.reviewKey && v.reviewKey === input.key);
  const persist = () => {
    try {
      localStorage.setItem(previewKey, JSON.stringify(demo));
    } catch {
      check(false, 'Preview storage is full or disabled. Run the studio server to save changes.');
    }
    previewMemory = demo;
  };
  const web = (demo.web ||= { profile: { phone: '', version: 0 }, messages: [] });
  web.messages = web.messages.filter((m) => m.created + enquiryLifetime > Date.now());
  web.projects ||= [];
  const addDelivery = (m) => {
    if (isWonEnquiry(m) && !web.projects.some(p => p.id === m.id))
      web.projects.unshift(newDelivery(m, m.tracking?.events?.at(-1)?.at || m.created));
  };
  web.messages.forEach(addDelivery);
  const board = () => ({ ...calendarBounds(demo.config), config: demo.config, visits, web });
  if (route.startsWith('/admin/')) check(demoSession, 'Open the preview dashboard.', 401);
  switch (route) {
    case '/website-enquiry': {
      const previous = web.messages.find((m) => m.key === input.key);
      if (previous) return { received: true, reference: previous.reference };
      const item = {
        ...parseProject(input),
        id,
        key: input.key,
        created: Date.now(),
        version: 1,
        reference: id.slice(0, 8).toUpperCase(),
        status: 'new',
      };
      web.messages.unshift(item);
      persist();
      return { received: true, reference: item.reference };
    }
    case '/website-response': {
      const entry = web.messages.find((m) => m.reference === input.reference);
      const updated = acceptWebsiteResponse(entry, input, input.token, Date.now());
      Object.assign(entry, updated);
      persist();
      return { received: true };
    }
    case '/admin/website': {
      let result = {};
      if (input.action === 'contact')
        web.profile = {
          ...parseWebContact(input, web.profile),
          version: web.profile.version + 1,
        };
      else if (input.action === 'project') {
        const index = web.projects.findIndex(p => p.id === input.id);
        const next = changeDelivery(web.projects[index], input, Date.now(), clockAt(config.studio.timeZone).day);
        web.projects.splice(index, 1);
        web.projects.unshift(next);
      } else if (input.action === 'add') {
        let entry = web.messages.find((m) => m.key === input.key);
        if (!entry) {
          entry = { ...parseProject(input), tracking: { source: manualSource(input.source) },
            id, key: input.key, created: Date.now(), version: 1, reference: id.slice(0, 8).toUpperCase(), status: 'new' };
          web.messages.unshift(entry);
        }
        result = { reference: entry.reference };
      } else {
        const item = web.messages.find((m) => m.id === input.id);
        check(item, 'This message is no longer available.');
        if (input.action === 'invite') result.replyToken = randomKey() + randomKey().slice(0, 11);
        Object.assign(item, changeProject(item, input, Date.now(), result.replyToken));
        addDelivery(item);
      }
      persist();
      return { ...board(), ...result };
    }
    case '/site':
      return publicData(config, visits);
    case '/session':
      return { signedIn: demoSession };
    case '/login':
      demoSession = true;
      return { signedIn: true };
    case '/logout':
      demoSession = false;
      return { signedIn: false };
    case '/admin/dashboard':
      return board();
    case '/admin/config':
      demo.config = editConfiguration(config, input, visits, id, (k) => !!(images[k] || pictureMap[k]));
      persist();
      return board();
    case '/admin/upload':
      images['upload-' + id] = input.image;
      persist();
      return { key: 'upload-' + id };
    case '/admin/visit':
      check(target, 'Visit not found.');
      if (input.action === 'moderate') {
        target.review.visible = !!input.visible;
        target.version++;
      } else
        Object.assign(
          target,
          changeVisit(config, visits, target, input, randomKey() + randomKey().slice(0, 11)),
        );
      persist();
      return board();
    case '/confirmation': {
      const found = visits.find((v) => v.key === input.key);
      check(found, 'Booking not found in this preview.', 404);
      return { ...found, reviewed: !!found.review, reviewKey: found.review ? '' : found.reviewKey };
    }
    case '/book': {
      const prior = visits.find((v) => v.key === input.key);
      if (prior) return prior;
      const visit = makeVisit(config, visits, input, id);
      visits.push({ ...visit, key: input.key });
      persist();
      return visit;
    }
    case '/review/info':
      check(invite, 'This link is unavailable in this browser.');
      return { service: invite.service, used: !!invite.review };
    case '/review':
      Object.assign(invite, createReview(invite, input));
      persist();
      return { received: true };
    case '/admin/slots':
    case '/slots':
      if (route === '/admin/slots') query.editing = visits.find((v) => v.id === query.id);
      return getAvailability(config, visits, query);
    default:
      check(false, 'Unavailable in this preview.');
  }
}
