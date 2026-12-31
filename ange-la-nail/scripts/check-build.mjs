// This build validates the live page only. It never connects to or changes the salon's database.
import { renderSite } from '../build.mjs';
import { newStudio } from '../shared/defaults.mjs';
import { publicData } from '../shared/actions.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Script } from 'node:vm';
const studio = newStudio('UTC');
const render = renderSite();
const page = render({ data: publicData(studio, []), nonce: 'build', origin: 'https://example.test' });
const steward = render({
  data: publicData(studio, []),
  nonce: 'build',
  origin: 'https://example.test',
  steward: true,
});
assert.ok(page.includes('<title>Ange La'));
assert.ok(page.includes('id="steward-link"'));
assert.ok(steward.includes('<title>Steward'));
assert.ok(steward.includes('content="https://example.test/steward"'));
assert.ok(steward.includes('id="project-enquiry"'));
assert.ok(page.includes('id="my-account"') && page.includes('id="designer"'));
for (const name of [
  'verifyScreen',
  'showInbox',
  'showInsights',
  'accountScreen',
  'renderDesigner',
  'openReviewCenter',
  'renderSteward',
  'showWebInbox',
  'messageMoment',
  'messageTime',
  'requestTimes',
  'showWebOverview',
  'showWebList',
  'showWebInsights',
  'showWebFollowUps',
  'showWebProjects',
  'changeDelivery',
  'showStewardResponse',
])
  assert.ok(page.includes('function ' + name + '('));
assert.ok(!page.includes('AUTHENTICATOR.key') && !page.includes('STUDIO_MFA_KEY'));
assert.ok(!page.includes('function demoRequest('));
const code = page.match(/<script nonce="build">([\s\S]+?)<\/script>/)?.[1];
assert.ok(code);
new Script(code);
// Finder creates .DS_Store during ordinary browsing. It is excluded from Git and Vercel.
const folderItems = (path) => readdirSync(new URL(path, import.meta.url)).filter((name) => name !== '.DS_Store');
const assets = new Set(folderItems('../public/images/'));
for (const id of [
  'hand',
  studio.studio.artistPhoto,
  ...studio.services.map((s) => s.image),
  ...studio.gallery.flatMap((g) => [g.image, ...g.stages]),
])
  assert.ok(assets.has(id + '.webp'), 'Missing image ' + id);
for (const name of ['body', 'display', 'italic'])
  assert.ok(readFileSync(new URL('../public/fonts/' + name + '.woff2', import.meta.url)).length > 4000);
const allowed = new Set(['images', 'fonts', 'favicon.svg']);
for (const item of folderItems('../public/'))
  assert.ok(allowed.has(item), 'Unexpected public path ' + item);
console.log('Live page, studio script, fonts and ' + assets.size + ' images verified.');
