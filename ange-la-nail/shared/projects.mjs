import { clean, publicLink, validEmail, validPhone } from './actions.mjs';
import { check } from './calendar.mjs';

// A direct mail link must address one mailbox, with no headers or extra recipients.
export function stewardEmail(value) {
  const email = validEmail(value);
  check(
    !email ||
      /^[a-z0-9_+'-]+(?:\.[a-z0-9_+'-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(email),
    'Enter one email address, like hello@example.com.',
  );
  return email;
}
export function parseWebContact(data, previous = {}) {
  return {
    phone: validPhone(data.phone ?? previous.phone, false),
    email: stewardEmail(data.email ?? previous.email),
    facebook: publicLink(data.facebook ?? previous.facebook, 'facebook'),
  };
}

export const projectTypes = [
  ['booking', 'Booking website', 'Let people choose a service, find a time and book with you.', 'calendar'],
  [
    'business',
    'Business website',
    'Introduce your business and turn visits into calls and enquiries.',
    'store',
  ],
  ['shop', 'Online store', 'Show products, take orders and help shoppers find the right item.', 'bag'],
  ['portfolio', 'Portfolio', 'Show your best work and make it easy for clients to contact you.', 'photo'],
  [
    'custom',
    'Something else',
    'Describe your idea in your own words. We can work out the details together.',
    'spark',
  ],
];
export const projectTiming = [
  'Flexible',
  'As soon as possible',
  'Within a month',
  'In 1–3 months',
  'Later this year',
];
export function parseProject(data) {
  const scope = projectTypes.find(([id]) => id === data.type);
  check(scope, 'Select the kind of website you want.');
  const brief = clean(data.brief, 1200, 'Project description', true);
  check(brief.length >= 5, 'Tell Steward a little more about your idea.');
  const timing = data.timing || 'Flexible';
  check(projectTiming.includes(timing), 'Choose an available timeframe.');
  return {
    name: clean(data.name, 70, 'Your name', true),
    phone: validPhone(data.phone, true),
    business: clean(data.business, 100, 'Business or project name'),
    type: scope[0],
    timing,
    brief,
  };
}
export function projectLabel(id) {
  return projectTypes.find((t) => t[0] === id)?.[1] || 'Website project';
}
export function projectMessage(project) {
  return [
    'Hi Steward, I’m ' + project.name + '. I’d like to discuss a website.',
    project.business && 'Project · ' + project.business,
    'Website · ' + projectLabel(project.type),
    'Timing · ' + project.timing,
    'WhatsApp · ' + project.phone,
    '\n' + project.brief,
  ]
    .filter(Boolean)
    .join('\n');
}
