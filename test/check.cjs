// Проверка уникальности записей, электронных оболочек и привязки снимков.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
global.window = {};
require('../data.js');
require('../context.js');
require('../atom.js');
const { CARDS, CONTEXT, atomMassNumber } = window;
assert.equal(CARDS.length, 118);
const positions = new Set();
const images = new Set();
const symbols = new Set();
const root=path.resolve(__dirname, '..');
for(const [i,raw] of CARDS.entries()) {
  const z = i+1, c = {...raw,...CONTEXT[z]};
  assert.equal(z,c.atomicNumber);
  assert.equal(c.shells.reduce((a,b)=>a+b),z);
  assert.ok(atomMassNumber(c)>=z);
  assert.ok(c.nameRu && c.nameEn && c.fact && c.uses && c.discovery);
  assert.ok(c.imageCaption && c.imagePage.startsWith('https://'));
  assert.ok(/\.(jpg|png|webp)$/i.test(c.image));
  assert.ok(fs.statSync(path.join(root,c.image)).size>500,c.image);
  if(c.meltingPointK && c.boilingPointK) assert.ok(c.meltingPointK < c.boilingPointK);
  assert.ok(c.period>=1 && c.period<=7);
  assert.ok(c.isF || (c.group>=1 && c.group<=18),c.symbol);
  positions.add(c.isF?'f-'+z:c.period+'-'+c.group);
  images.add(c.image);
  symbols.add(c.symbol);
}
for(const set of [positions,images,symbols]) assert.equal(set.size,118);
console.log('Проверено 118 элементов, 118 позиций, 118 изображений.');

