import { check } from './calendar.mjs';

export const counties = {
  BM: 'Bomi',
  BG: 'Bong',
  GP: 'Gbarpolu',
  GB: 'Grand Bassa',
  CM: 'Grand Cape Mount',
  GG: 'Grand Gedeh',
  GK: 'Grand Kru',
  LO: 'Lofa',
  MG: 'Margibi',
  MY: 'Maryland',
  MO: 'Montserrado',
  NI: 'Nimba',
  RI: 'River Cess',
  RG: 'River Gee',
  SI: 'Sinoe',
};
export const occasions = [
  'Everyday wear',
  'Special occasion',
  'Wedding',
  'Holiday',
  'Birthday',
  'Work or school',
];
export const designMotives = [
  'Colour',
  'Shape or length',
  'Nail art',
  'Price',
  'A photo I saw',
  'Recommendation',
  'Something else',
];
export const tones = {
  cocoa: 'Deep brown',
  amber: 'Warm brown',
  copper: 'Golden brown',
  sand: 'Tan',
  cream: 'Light',
};
export const palette = {
  garnet: ['Garnet', '#78132a'],
  scarlet: ['Scarlet', '#d73037'],
  berry: ['Mulberry', '#64224d'],
  cherry: ['Black cherry', '#3d1126'],
  rose: ['Rosewater', '#edb9b6'],
  bare: ['Bare pink', '#dfa38c'],
  spice: ['Cinnamon', '#a15c45'],
  fudge: ['Cacao', '#532e27'],
  ivory: ['Pearl', '#fff3de'],
  gold: ['Honey gold', '#dca550'],
  coral: ['Coral', '#ec745b'],
  pink: ['Orchid', '#da3686'],
  lilac: ['Lilac', '#b79cda'],
  sky: ['Bluebell', '#81abdc'],
  indigo: ['Midnight', '#1a295a'],
  sage: ['Sage', '#92a992'],
  jade: ['Jade', '#14594b'],
  onyx: ['Onyx', '#211a21'],
};
export const designLabels = {
  shape: { almond: 'Almond', square: 'Square', coffin: 'Coffin', oval: 'Oval', stiletto: 'Stiletto' },
  length: { short: 'Short', medium: 'Medium', long: 'Long', xl: 'Extra long' },
  colour: Object.fromEntries(Object.entries(palette).map(([key, [name]]) => [key, name])),
  finish: { gloss: 'Glossy', matte: 'Matte', chrome: 'Chrome', glitter: 'Glitter' },
  detail: { plain: 'None', french: 'French tips', gems: 'Crystals', bloom: 'Flowers', swirl: 'Gold swirls' },
};
export const designTitles = {
  shape: 'Shape',
  length: 'Length',
  colour: 'Colour',
  finish: 'Finish',
  detail: 'Nail art',
};
export const designGroups = Object.keys(designLabels);
export function studioOptions() {
  const options = {};
  for (const group of designGroups) {
    options[group] = Object.fromEntries(
      Object.keys(designLabels[group]).map((key) => [key, { active: true, fee: 0 }]),
    );
  }
  return { options, loyalty: { enabled: false, goal: 5, percent: 10 } };
}
export function validateAmount(amount, currency) {
  const scale =
    10 **
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;
  check(
    Number.isFinite(amount) &&
      amount >= 0 &&
      amount <= 1e10 &&
      Math.abs(amount * scale - Math.round(amount * scale)) < 0.0001,
    'Enter a valid amount in ' + currency + '.',
  );
  return amount;
}
export function rounded(amount, currency) {
  const scale =
    10 **
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;
  return Math.round((amount + Number.EPSILON) * scale) / scale;
}
export function updatedDesigner(raw, currency) {
  const out = studioOptions(),
    reward = raw.loyalty;
  check(
    reward && Number.isInteger(reward.goal) && reward.goal > 0 && reward.goal <= 50,
    'Choose 1 to 50 completed visits.',
  );
  check(
    Number.isInteger(reward.percent) && reward.percent >= 1 && reward.percent <= 100,
    'Choose a reward of 1 to 100 percent.',
  );
  out.loyalty = { enabled: reward.enabled === true, goal: reward.goal, percent: reward.percent };
  for (const group of designGroups) {
    for (const key of Object.keys(designLabels[group])) {
      const option = raw.options?.[group]?.[key];
      check(typeof option?.active === 'boolean', 'Check the options for ' + designTitles[group] + '.');
      out.options[group][key] = { active: option.active, fee: validateAmount(option.fee, currency) };
    }
    check(
      Object.values(out.options[group]).some((v) => v.active),
      'Keep at least one option under ' + designTitles[group] + '.',
    );
  }
  return out;
}
export function hasExtraPrices(cfg) {
  return Object.values(cfg.designer.options).some((group) => Object.values(group).some((o) => o.fee > 0));
}
export function designServices(cfg) {
  return cfg.services.filter((s) => s.active && s.category !== 'Pedicures');
}
export function defaultDesign(cfg, raw = {}) {
  const services = designServices(cfg);
  const result = {
    tone: Object.hasOwn(tones, raw.tone) ? raw.tone : 'copper',
    serviceId:
      services.find((s) => s.id === raw.serviceId)?.id ||
      services.find((s) => s.id === 'art')?.id ||
      services[0]?.id ||
      '',
  };
  for (const group of designGroups) {
    const options = cfg.designer.options[group];
    const wanted = raw[group] || (group === 'length' ? 'medium' : null);
    result[group] =
      Object.hasOwn(options, wanted) && options[wanted].active
        ? wanted
        : Object.keys(options).find((k) => options[k].active);
  }
  return result;
}
export function checkedDesign(cfg, raw) {
  const design = defaultDesign(cfg, raw || {});
  check(
    design.serviceId && raw && Object.entries(design).every(([key, v]) => raw[key] === v),
    'A design option is no longer available. Open the designer to update this look.',
    409,
  );
  return design;
}
export function designName(d) {
  return [
    designLabels.colour[d.colour],
    designLabels.length[d.length],
    designLabels.shape[d.shape],
    designLabels.finish[d.finish],
    d.detail === 'plain' ? '' : designLabels.detail[d.detail],
  ]
    .filter(Boolean)
    .join(' · ');
}
export function designEstimate(cfg, d) {
  const service = designServices(cfg).find((s) => s.id === d.serviceId);
  const extra = rounded(
    designGroups.reduce((sum, group) => sum + cfg.designer.options[group][d[group]].fee, 0),
    cfg.studio.currency,
  );
  return {
    base: service?.price ?? null,
    extra,
    total: service?.price == null ? null : rounded(service.price + extra, cfg.studio.currency),
  };
}
export function validCounty(value) {
  check(
    !value || (typeof value === 'string' && (Object.hasOwn(counties, value) || value === 'outside')),
    'Choose a county from the list.',
  );
  return value || '';
}
export function choiceFrom(list, value) {
  check(!value || list.includes(value), 'Choose a listed preference.');
  return value || '';
}
export function rewardStatus(cfg, visits) {
  const rules = cfg.designer.loyalty;
  const completed = visits.filter((v) => v.status === 'completed').length;
  const spent = visits.reduce((n, v) => n + (v.status === 'cancelled' ? 0 : v.reward?.cost || 0), 0);
  const stamps = Math.max(0, completed - spent);
  return { ...rules, completed, stamps, available: rules.enabled && stamps >= rules.goal };
}
export function discounted(amount, percent, currency) {
  return rounded((amount * (100 - percent)) / 100, currency);
}
