import { studioOptions } from './designs.mjs';
// Personalize from Studio settings. All times are wall-clock times in the studio's zone.
// Service fees stay unset until the owner enters them.
export const designLibrary = [
  [
    'bordeaux',
    'Bordeaux French',
    'Glossy almond nails with deep wine French tips and a sheer rose base.',
    'art',
    75,
  ],
  ['pearl', 'Pearl Glaze', 'An iridescent pearl finish over soft pink gel.', 'gel', 90],
  ['velvet', 'Velvet Rouge', 'A luminous cat-eye finish in deep garnet red.', 'gel', 80],
  ['aura', 'Liquid Gold', 'Fine gold swirls and tiny metallic dots on sheer almond nails.', 'art', 78],
  ['flower', 'Daisy Chain', 'White hand-painted daisies with gold centres on a blush base.', 'art', 50],
  ['tortoise', 'Amber Tortoise', 'Honey and espresso tortoiseshell over softly rounded nails.', 'art', 50],
  ['blush', 'Blush Ombré', 'Long square acrylics with a soft fade from blush to milky pink.', 'acrylic', 50],
  ['cherry', 'Black Cherry', 'Short, softly squared nails in a glossy black cherry shade.', 'classic', 50],
  ['pedi', 'Petal Pink', 'A soft blush pedicure on short, naturally shaped toenails.', 'pedicure', 50],
  ['french-pedi', 'Ivory Tips', 'A sheer pink pedicure with fine white French tips.', 'gel-pedi', 50],
].map(([id, name, description, service, position], i) => ({
  id,
  name,
  description,
  service,
  position,
  image: id,
  sample: true,
  style: [
    'French',
    'Chrome',
    'Cat-eye',
    'Chrome',
    'Floral',
    'Pattern',
    'Ombré',
    'Solid colour',
    'Solid colour',
    'French',
  ][i],
  shape: ['Almond', 'Almond', 'Oval', 'Almond', 'Almond', 'Oval', 'Square', 'Squoval', 'Natural', 'Square'][
    i
  ],
  tags: [
    'Red wine, burgundy, classic French, almond, fine tips',
    'White pearl, soft pink, shimmer, glazed, chrome',
    'Dark red, ruby, velvet, magnetic shimmer',
    'Gold chrome, line art, metallic, nude',
    'Flowers, daisies, white petals, spring, pink',
    'Tortoiseshell, amber, honey, brown, animal print',
    'Pink, milky white, soft fade, long acrylic extensions',
    'Deep red, burgundy, dark cherry, short',
    'Pale pink, natural, glossy, short',
    'Pink, white, classic French, short',
  ][i],
  tools: [
    'Fine liner brush, rose base and burgundy gel',
    'Pearl powder, applicator and gloss top coat',
    'Magnetic gel, nail magnet and top coat',
    'Detail brush, sculpting gel and gold chrome',
    'Dotting tool, fine brush and ivory gel',
    'Detail brush, amber and espresso gel',
    'Acrylic brush, pink powder and shaping file',
    'Shaping file, red lacquer and top coat',
    'Foot file, buffer and soft pink polish',
    'Fine tip brush, sheer base and white gel',
  ][i],
  stages: [id + '-before', id + '-process', id + '-finish'],
}));

export const categoryNames = ['Manicures', 'Pedicures', 'Extensions', 'Nail art'];
export const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function newStudio(zone = 'Africa/Monrovia') {
  const services = [
    [
      'gel',
      'Gel manicure',
      0,
      60,
      'Nail shaping, cuticle care and a glossy layer of gel polish in your chosen shade.',
      'gel',
    ],
    [
      'acrylic',
      'Acrylic full set',
      2,
      120,
      'Sculpted acrylic extensions, shaped to your preferred length and finished with colour.',
      'extensions',
    ],
    [
      'pedicure',
      'Classic pedicure',
      1,
      60,
      'A relaxing soak, nail and cuticle care, a gentle buff and your choice of polish.',
      'pedi',
    ],
    [
      'art',
      'Custom nail art',
      3,
      105,
      'A gel manicure with a design made for you, from delicate linework to painted florals.',
      'art',
    ],
    [
      'classic',
      'Classic manicure',
      0,
      45,
      'A tidy shape, cuticle care and a buff or traditional polish on your natural nails.',
      'cherry',
    ],
    [
      'polish',
      'Gel polish',
      0,
      30,
      'A single gel colour on clean, bare nails with a high-shine top coat.',
      'flower',
    ],
    [
      'gel-pedi',
      'Gel pedicure',
      1,
      75,
      'A full pedicure with gel colour and a smooth, glossy finish.',
      'french-pedi',
    ],
    [
      'gel-tips',
      'Gel extensions',
      2,
      105,
      'Full-cover gel tips for extra length, shaped, refined and finished in your chosen colour.',
      'blush',
    ],
  ].map(([id, name, group, minutes, description, image]) => ({
    id,
    name,
    category: categoryNames[group],
    minutes,
    description,
    image,
    price: null,
    active: true,
  }));
  return {
    revision: 1,
    designer: studioOptions(),
    showSamples: true,
    features: ['flower', 'bordeaux', 'blush', 'pearl'],
    studio: {
      name: 'Ange La',
      country: 'Liberia',
      currency: 'LRD',
      timeZone: zone,
      phone: '',
      location: '',
      area: '',
      travel: 30,
      instagram: '',
      facebook: '',
      email: '',
      artist: '',
      siteUrl: '',
      artistPhoto: 'artist',
      bio: 'I’m a newly certified nail technician and the founder of this independent studio. I started it to give every client time to talk through the details, from the shape of a tip to the exact shade of red.\n\nBring a photo, a colour or just an idea. We’ll work together on a set that fits your hands and your day.',
      home: true,
      studio: true,
    },
    services,
    gallery: [
      'flower',
      'bordeaux',
      'blush',
      'tortoise',
      'pearl',
      'pedi',
      'aura',
      'velvet',
      'french-pedi',
      'cherry',
    ].map((id) => ({ ...designLibrary.find((x) => x.id === id) })),
    weekly: [
      [],
      [['09:00', '18:00']],
      [['09:00', '18:00']],
      [['09:00', '18:00']],
      [['09:00', '18:00']],
      [['09:00', '18:00']],
      [['09:00', '16:00']],
    ],
    overrides: {},
  };
}

// An empty portfolio can still have a salon cover. Prefer an active treatment photo supplied by the owner.
export function studioCover(data) {
  const treatment = data.services.find((service) => service.active && service.image?.startsWith('upload-'));
  const artist = data.studio.artistPhoto?.startsWith('upload-') ? data.studio.artistPhoto : '';
  const image = treatment?.image || artist || 'bordeaux';
  return {
    image,
    name: 'Nail studio',
    position: image === 'bordeaux' ? 75 : 50,
    studioCover: true,
    description: treatment?.name || data.studio.name + ' nail studio',
    sample: !image.startsWith('upload-'),
  };
}
