import test from 'node:test';
import assert from 'node:assert/strict';
import { newStudio } from '../shared/defaults.mjs';
import { salonQuery, serviceMatches, designMatches } from '../shared/search.mjs';

const sample = newStudio('UTC');
const designsFor = (query) =>
  sample.gallery
    .filter((g) =>
      designMatches(
        g,
        sample.services.find((s) => s.id === g.service),
        salonQuery(query),
      ),
    )
    .map((g) => g.id);
const servicesFor = (query) =>
  sample.services.filter((s) => serviceMatches(s, salonQuery(query))).map((s) => s.id);

test('Search understands shade families, styles and hands versus toes', () => {
  assert.deepEqual(designsFor('red French tips'), ['bordeaux']);
  assert.deepEqual(designsFor('French tips on my toes'), ['french-pedi']);
  assert.deepEqual(designsFor('red almond nails'), ['bordeaux']);
  assert.deepEqual(designsFor('cat eye'), ['velvet']);
  assert.deepEqual(designsFor('ombre acrylics'), ['blush']);
  assert.deepEqual(designsFor('pink with flowers'), ['flower']);
  assert.deepEqual(designsFor('black French pedicure'), []);
});
test('Service search recognizes shorthand, plural forms and partial input', () => {
  assert.deepEqual(servicesFor('gel pedi'), ['gel-pedi']);
  assert.ok(servicesFor('acrylics').includes('acrylic'));
  assert.ok(servicesFor('gel mani').includes('gel'));
  assert.equal(designsFor('').length, sample.gallery.length);
  assert.deepEqual(designsFor('tortoi'), ['tortoise']);
});
test('Owner keywords are searchable along with the design and materials', () => {
  const design = {
    name: 'Violet Mist',
    style: 'Marbled',
    tags: 'Holiday, lavender, glitter',
    tools: 'Fan brush',
    shape: 'Oval',
  };
  for (const q of ['purple glitter', 'holiday oval', 'fan brush', 'violet marble'])
    assert.ok(designMatches(design, sample.services[0], salonQuery(q)), q);
  assert.equal(designMatches(design, sample.services[0], salonQuery('flower')), false);
});
