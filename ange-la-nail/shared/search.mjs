// Match the name a client uses for a technique, even when a caption uses a different term.
// The salon can extend the vocabulary of any design through its search keywords.
const salonSynonyms = [
  ['manicure', 'manicures', 'mani', 'manis'],
  ['pedicure', 'pedicures', 'pedi', 'pedis', 'feet', 'foot', 'toe', 'toes', 'toenail', 'toenails'],
  ['extension', 'extensions'],
  ['acrylic', 'acrylics'],
  ['tip', 'tips'],
  ['nail', 'nails'],
  ['solid', 'plain'],
  ['colour', 'color', 'colours', 'colors'],
  ['flower', 'flowers', 'floral', 'florals'],
  ['glossy', 'gloss', 'shiny'],
  ['ombre', 'gradient', 'fade'],
  ['swirl', 'swirls'],
  ['cat eye', 'cateye', 'magnetic'],
  ['hand', 'hands', 'fingers', 'finger'],
  ['dot', 'dots'],
  ['decal', 'decals'],
  ['shape', 'shaped'],
  ['polish', 'lacquer'],
];
const termAliases = new Map(salonSynonyms.flatMap((row) => row.map((alias) => [alias, row[0]])));
const shades = {
  bordeaux: 'red',
  burgundy: 'red',
  wine: 'red',
  garnet: 'red',
  scarlet: 'red',
  ruby: 'red',
  crimson: 'red',
  blush: 'pink',
  rose: 'pink',
  fuchsia: 'pink',
  ivory: 'white',
  espresso: 'brown',
  chocolate: 'brown',
  lilac: 'purple',
  lavender: 'purple',
  navy: 'blue',
  teal: 'blue',
  emerald: 'green',
};
const fillerWords = new Set([
  'and',
  'a',
  'the',
  'with',
  'for',
  'of',
  'in',
  'on',
  'my',
  'design',
  'designs',
  'look',
  'looks',
  'style',
  'styles',
]);
function salonWords(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\bcat eye\b/g, 'cateye')
    .split(' ')
    .filter(Boolean);
}
function searchIndex(words) {
  const terms = new Set(words);
  for (const term of words) {
    if (termAliases.has(term)) terms.add(termAliases.get(term));
    if (Object.hasOwn(shades, term)) terms.add(shades[term]);
  }
  return [...terms];
}
export function salonQuery(raw) {
  const inputs = salonWords(raw).filter((x) => !fillerWords.has(x));
  const tokens = inputs.map((x) => termAliases.get(x) || x);
  const specific = tokens.filter((x) => x !== 'nail');
  return specific.length ? specific : tokens;
}
function allWords(tokens, fields) {
  if (!tokens.length) return true;
  const terms = searchIndex(salonWords(fields.filter(Boolean).join(' ')));
  return tokens.every((q) => terms.some((v) => v === q || v.startsWith(q)));
}
export function serviceMatches(service, tokens) {
  return allWords(tokens, [
    service.name,
    service.description,
    service.category,
    'nail',
    service.category === 'Pedicures' ? 'toe' : 'hand',
  ]);
}
export function designMatches(look, service, tokens) {
  const pedicure = service?.category === 'Pedicures';
  return allWords(tokens, [
    look.name,
    look.style,
    look.shape,
    look.description,
    look.tools,
    look.tags,
    service?.category,
    service?.name,
    'nail',
    pedicure ? 'toe' : 'hand',
    service?.category === 'Nail art' ? 'manicure' : '',
  ]);
}

// Only report a short nail-related phrase made from salon vocabulary. Never transmit arbitrary input.
export function searchPhrase(raw, cfg) {
  if (typeof raw !== 'string' || raw.length > 60 || /[@\d/\\:=]/.test(raw)) return '';
  const words = salonWords(raw);
  if (!words.length || words.length > 7) return '';
  const allowed = new Set(
    salonWords(
      [
        ...Object.keys(shades),
        ...Object.values(shades),
        ...salonSynonyms.flat(),
        ...fillerWords,
        ...cfg.gallery.flatMap((g) => [g.name, g.style, g.shape, g.tags]),
        ...cfg.services.map((s) => s.name),
        'orange yellow gold purple green black white red pink blue brown violet peach lemon pastel neon nude natural ' +
          'long short medium xl chrome glitter stiletto square almond oval coffin round ballerina french rhinestone rhinestones ' +
          'crystal gems nailart ombre foil wedding bridal birthday party classic cute sparkly sparkle clean bright soft simple ' +
          'trendy marble silver classy luxury matte press ons price prices cost how much book booking full set gel ' +
          'home studio nail polish salon toe toes repair removal dip powder manicure pedicure transparent clear minimalist ' +
          'jelly cat eye baby milk milky white design flower tips swirls hearts heart butterfly art shape',
      ].join(' '),
    ),
  );
  return words.every((w) => allowed.has(w)) ? words.join(' ') : '';
}
