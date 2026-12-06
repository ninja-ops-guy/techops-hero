'use strict';
const assert = require('node:assert/strict');
const A = require('./safehouse_arms.js');

const player = {budget:80, meta:{oldFlag:true}};
const before = JSON.stringify(player);
const save = () => true;
const fail = () => false;
const ids = items => items.map(item => item.id);
assert.equal(A.valid(player), true);
assert.equal(A.visit(player), null);
assert.deepEqual(A.owned(player), []);
assert.deepEqual(A.offers(player, 'cylinder'), []);
assert.equal(A.equipped(player), null);
assert.equal(JSON.stringify(player), before);
assert.equal(A.beginVisit(player, 'cylinder', fail), false);
assert.equal(JSON.stringify(player), before);
assert.equal(A.beginVisit(player, '__proto__', save), false);

const sites = ['g_fair_haven','moving_safehouse','cylinder','simulacrum'];
let lastShelf = [], firstItem, firstVisit;
const previousAt = new Map(), observed = new Map();
// Reproducible rolls, including long runs of back-to-back visits to the same site.
let rng = 83;
const random = Math.random;
Math.random = () => ((rng = (Math.imul(1664525,rng) + 1013904223) >>> 0) / 4294967296);
try {
  for (let i = 0; i < 240; i++) {
    const site = sites[i % 6 < 3 ? 0 : (i % 6 - 2)];
    assert.equal(A.beginVisit(player,site,save), true);
    const visit = A.visit(player), shelf = A.offers(player,site), keys = ids(shelf);
    assert.deepEqual(visit, {site,number:i+1});
    assert.equal(A.valid(player), true);
    assert.deepEqual(shelf.map(item => item.family), ['pistol','shotgun','smg','hmg','crossbow','bow']);
    assert.equal(new Set(shelf.map(item => item.rarity)).size, 4);
    assert.ok(shelf.some(item => item.price <= 80));
    assert.ok(keys.every((id,f) => id !== lastShelf[f] && id !== previousAt.get(site)?.[f]));
    const clone = JSON.parse(JSON.stringify(player));
    assert.equal(A.beginVisit(clone,site,save), true);
    assert.deepEqual(A.visit(clone),visit);
    assert.deepEqual(A.offers(clone,site),shelf);
    assert.deepEqual(player,clone);
    shelf.forEach(item => observed.set(item.id,item));
    if (i === 0) {
      firstItem = shelf.find(item => item.price <= 80);
      firstVisit = visit;
      assert.equal(A.purchase(player,site,visit.number,'rw01',save), false);
      const record = JSON.stringify(player);
      assert.equal(A.purchase(player,site,visit.number,firstItem.id,fail), false);
      assert.equal(JSON.stringify(player),record);
      assert.equal(A.purchase(player,site,visit.number,firstItem.id,save), true);
      assert.equal(player.budget,80-firstItem.price);
      assert.equal(A.equipped(player).id,firstItem.id);
      assert.equal(A.purchase(player,site,visit.number,firstItem.id,save), false);
      assert.deepEqual(A.offers(player,site),shelf);
    }
    const snap = JSON.stringify(player);
    assert.equal(A.endVisit(player,site,() => {throw new Error('disk full');}),false);
    assert.equal(JSON.stringify(player),snap);
    assert.equal(A.endVisit(player,site,save),true);
    assert.equal(A.visit(player),null);
    assert.deepEqual(A.offers(player,site),[]);
    lastShelf = keys;
    previousAt.set(site,keys);
  }
} finally { Math.random = random; }
assert.equal(observed.size,24);
for (const family of new Set([...observed.values()].map(item => item.family))) {
  const variants = [...observed.values()].filter(item => item.family === family).sort((a,b) => a.price-b.price);
  assert.deepEqual(variants.map(item => item.rarity), ['Common','Uncommon','Rare','Epic']);
  for (let i = 1; i < variants.length; i++) {
    assert.ok(variants[i].damage > variants[i-1].damage);
    assert.ok(variants[i].reach > variants[i-1].reach);
    assert.ok(variants[i].cooldown < variants[i-1].cooldown);
  }
}
const restored = JSON.parse(JSON.stringify(player));
assert.equal(A.valid(restored),true);
assert.deepEqual(A.owned(restored),[firstItem]);
assert.equal(A.beginVisit(restored, firstVisit.site, save),true);
const current = A.visit(restored), nextItem = A.offers(restored,current.site).find(item => item !== firstItem);
restored.budget = 0;
assert.equal(A.purchase(restored,current.site,current.number,nextItem.id,save),false);
restored.budget = 500;
assert.equal(A.purchase(restored,current.site,firstVisit.number,nextItem.id,save),false);
assert.equal(A.purchase(restored,'simulacrum',current.number,nextItem.id,save),false);
assert.equal(A.equip(restored,nextItem.id,save),false);
assert.equal(A.purchase(restored,current.site,current.number,nextItem.id,save),true);
assert.equal(restored.budget,500-nextItem.price);
assert.equal(A.equip(restored,firstItem.id,fail),false);
assert.equal(A.equipped(restored),nextItem);
assert.equal(A.equip(restored,firstItem.id,save),true);
assert.equal(A.equipped(restored),firstItem);
assert.equal(A.equip(restored,null,save),true);
assert.equal(A.equipped(restored),null);
assert.equal(A.owned(restored).length,2);
for (const corrupt of [
  s => { s.owned = ['rw01']; },
  s => { s.equipped = 'g_and_j'; },
  s => { s.shelves[current.site][0] = firstItem.family === 'hmg' ? 'bow_epic' : 'hmg_epic'; },
  s => { s.owned.push(s.owned[0]); },
  s => { s.visitNumber = -3; }
]) {
  const broken = JSON.parse(JSON.stringify(restored));
  corrupt(broken.meta.safehouseArms);
  assert.equal(A.valid(broken),false);
  assert.equal(A.beginVisit(broken,'cylinder',save),false);
}
const invalidShelf=JSON.parse(JSON.stringify(player));
const shop=invalidShelf.meta.safehouseArms;
shop.shelves[shop.lastSite]=['pistol_common','shotgun_common','smg_common','hmg_common','crossbow_common','bow_common'];
assert.equal(A.valid(invalidShelf),false);
assert.equal(A.beginVisit(invalidShelf,'cylinder',save),false);
console.log('Safehouse arms passed: 24 distinct models; four sites over 240 visits; save, rollback, ownership and loadout.');
