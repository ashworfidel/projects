// Browser and server share the same scheduling rules. The downloadable HTML adds a local preview adapter.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { newStudio, studioCover } from './shared/defaults.mjs';
import { publicData } from './shared/actions.mjs';
const path = (file) => fileURLToPath(new URL(file, import.meta.url));
const read = (file) => readFileSync(path(file), 'utf8');
const jsData = (data) =>
  JSON.stringify(data)
    .replaceAll('<', '\\u003c')
    .replaceAll('\u2028', '\\u2028')
    .replaceAll('\u2029', '\\u2029');
const attr = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
const dataURL = (file, type) =>
  'data:' + type + ';base64,' + readFileSync(path('public/' + file)).toString('base64');
export function renderSite(portable = false) {
  const imageFiles = readdirSync(path('public/images')).filter((name) => name.endsWith('.webp'));
  const pictures = Object.fromEntries(
    imageFiles.map((file) => [
      file.slice(0, -5),
      portable ? dataURL('images/' + file, 'image/webp') : '/images/' + file,
    ]),
  );
  const scripts = [
    'shared/designs.mjs',
    'shared/defaults.mjs',
    'shared/calendar.mjs',
    'shared/message-time.mjs',
    'shared/actions.mjs',
    'shared/search.mjs',
    'shared/projects.mjs',
    'shared/tracking.mjs',
    'shared/delivery.mjs',
    ...(portable ? ['client/preview.js'] : []),
    'client/ui.js',
    'client/site.js',
    'client/sharing.js',
    'client/booking.js',
    'client/admin.js',
    'client/designer.js',
    'client/accounts.js',
    'client/requests.js',
    'client/analytics.js',
    'client/management.js',
    'client/steward.js',
    'client/steward-dashboard.js',
    'client/steward-projects.js',
    'client/main.js',
  ];
  const code = scripts
    .map(
      (file) =>
        '\n// ' +
        file +
        '\n' +
        read(file)
          .replace(/^import\s+\{[^}]*\}\s+from\s+['"][^'"]+['"];?/gm, '')
          .replace(/^export /gm, ''),
    )
    .join('\n');
  let css = ['base', 'site', 'booking', 'admin', 'designer', 'members', 'management', 'steward', 'steward-dashboard', 'steward-projects']
    .map((name) => read('client/' + name + '.css'))
    .join('\n');
  if (portable)
    css = css.replaceAll(/\/fonts\/([a-z]+\.woff2)/g, (_, filename) =>
      dataURL('fonts/' + filename, 'font/woff2'),
    );
  const icon = portable ? dataURL('favicon.svg', 'image/svg+xml') : '/favicon.svg';
  const template = read('client/page.html');
  return ({ data, nonce = '', origin = '', look = null, admin = false, steward = false }) => {
    const title = steward
      ? 'Steward — Website design & development'
      : (look ? look.name + ' · ' : admin ? 'Studio dashboard · ' : '') + data.studio.name + (/\bnail studio$/i.test(data.studio.name) ? '' : ' — Nail Studio');
    const desc = steward
      ? 'Show your idea to the world. Explore a working website and tell Steward about your business, booking platform, portfolio or shop.'
      : look
        ? look.description
        : 'Explore manicures, pedicures, nail extensions and custom nail art. Choose a look and book your appointment with a certified nail technician.';
    const cover =
      data.gallery.find((g) => g.id === data.features[0])?.image ||
      data.gallery[0]?.image ||
      studioCover(data).image;
    const image = look?.image || cover;
    const coverURL = cover.startsWith('upload-') ? '/media/' + cover : '/images/' + cover + '.webp';
    const socialImg =
      origin + (image.startsWith('upload-') ? '/media/' + image : '/images/' + image + '.webp');
    const meta = portable
      ? ''
      : `<meta property="og:type" content="website">
    <meta property="og:site_name" content="${steward ? 'Steward' : attr(data.studio.name)}">
    <meta property="og:title" content="${attr(title)}">
    <meta property="og:description" content="${attr(desc)}">
    <meta property="og:url" content="${attr(origin + (steward ? '/steward' : look ? '/look/' + look.id : '/'))}">
    <meta property="og:image" content="${attr(socialImg)}">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="preload" href="/fonts/display.woff2" as="font" type="font/woff2" crossorigin>
    ${admin ? '<meta name="robots" content="noindex,nofollow">' : '<link rel="preload" href="' + attr(coverURL) + '" as="image" fetchpriority="high">'}`;
    const vars = {
      title: attr(title),
      theme: steward ? '#0c372f' : '#fffaf5',
      stage: steward ? ' class="steward-page"' : '',
      description: attr(desc),
      meta,
      icon,
      style: css,
      nonce,
      script: `(function(){'use strict';\nconst portable=${portable},initialData=${jsData(data)},pictureMap=${jsData(pictures)};\n${code}\n})();`,
    };
    return template.replace(/\{\{(\w+)\}\}/g, (_, name) => vars[name]);
  };
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const html = renderSite(true)({ data: publicData(newStudio(), []) });
  writeFileSync(path('index.html'), html);
  console.log('Self-contained preview created (no private bookings or owner password).');
}
