// Shared Night Walker safehouse catalogue. Model IDs and rarity order are save-file keys.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TechOpsSafehouseArms = api;
})(globalThis, function () {
  'use strict';
  const rarities = ['Common', 'Uncommon', 'Rare', 'Epic'];
  // Each model row records its name, shop price, damage, recovery (ms), and game-world reach.
  const families = [
    ['pistol', 'Pistols', [
      ['Quay Pistol',45,11,400,220], ['Blue Line Pistol',70,13,380,230],
      ['Switchyard Pistol',105,15,360,240], ['Signal Nine Pistol',155,17,340,250]]],
    ['shotgun', 'Shotguns', [
      ['Bell Street Shotgun',70,28,980,142], ['Floodgate Shotgun',105,33,950,152],
      ['Night Ferry Shotgun',150,38,920,162], ['Long Wharf Shotgun',205,43,890,172]]],
    ['smg', 'Submachine Guns', [
      ['Spool SMG',65,6,220,164], ['Relay SMG',100,7,205,174],
      ['Tin Roof SMG',145,8,190,184], ['Afterhours SMG',205,9,175,194]]],
    ['hmg', 'Heavy Machine Guns', [
      ['Loading Bay HMG',80,10,260,225], ['Freight Line HMG',125,12,250,235],
      ['Foundry HMG',180,14,240,245], ['Gantry HMG',245,16,230,255]]],
    ['crossbow', 'Crossbows', [
      ['Rivet Crossbow',60,30,1100,320], ['Lockstep Crossbow',95,34,1065,330],
      ['Harbor Hook Crossbow',145,38,1030,340], ['Watchtower Crossbow',200,42,995,350]]],
    ['bow', 'Bows', [
      ['Ashwood Bow',40,15,620,280], ['Willow Bow',65,18,600,290],
      ['Elm Street Bow',100,21,580,300], ['Night Heron Bow',145,24,560,310]]]
  ];
  const byId = new Map();
  const models = families.map(([family, familyLabel, rows]) => rows.map((row, tier) => {
    const [name, price, damage, cooldown, reach] = row;
    const rarity = rarities[tier], id = family + '_' + rarity.toLowerCase();
    const model = Object.freeze({id, family, familyLabel, rarity, name, price, damage, cooldown, reach});
    byId.set(id, model);
    return model;
  }));

  // Store the actual six IDs. Opening a menu or restoring a checkpoint never rolls stock.
  // Keep the last shelf at each site so a return also differs after visiting other shops.
  function rollShelf(previous, local) {
    const allowed = models.map((variants, i) =>
      variants.filter(item => item.id !== previous?.[i] && item.id !== local?.[i]));
    const selection = [];
    const counts = new Map();
    function fill(family) {
      if (family === allowed.length) return counts.size === rarities.length;
      const candidates = allowed[family].slice();
      while (candidates.length) {
        const index = Math.floor(Math.random() * candidates.length);
        const [item] = candidates.splice(index, 1);
        const count = counts.get(item.rarity) || 0;
        if (count === 2) continue;
        counts.set(item.rarity, count + 1);
        selection.push(item.id);
        if (fill(family + 1)) return true;
        selection.pop();
        if (count) counts.set(item.rarity, count);
        else counts.delete(item.rarity);
      }
      return false;
    }
    if (!fill(0)) throw new Error('Could not select safehouse stock.');
    return selection;
  }
  const validSite = site => typeof site === 'string' && /^[a-z][a-z0-9_-]{0,79}$/.test(site) && !Object.hasOwn(Object.prototype,site);
  const state = player => player?.meta?.safehouseArms;
  function valid(player) {
    const s = state(player);
    if (s === undefined) return true;
    if (!s || !Number.isSafeInteger(s.visitNumber) || s.visitNumber < 1 ||
        !validSite(s.lastSite) || (s.site !== null && s.site !== s.lastSite) ||
        !s.shelves || typeof s.shelves !== 'object' || Array.isArray(s.shelves) ||
        !Object.hasOwn(s.shelves,s.lastSite) || Object.keys(s.shelves).length > s.visitNumber ||
        !Array.isArray(s.owned) || s.owned.length > byId.size ||
        new Set(s.owned).size !== s.owned.length || !s.owned.every(id => byId.has(id)) ||
        (s.equipped !== null && !s.owned.includes(s.equipped))) return false;
    return Object.entries(s.shelves).every(([site, ids]) => {
      if (!validSite(site) || !Array.isArray(ids) || ids.length !== families.length ||
          !models.every((variants,i) => variants.some(item => item.id === ids[i]))) return false;
      const tiers = ids.map(id => byId.get(id).rarity);
      return rarities.every(tier => {
        const count = tiers.filter(value => value === tier).length;
        return count >= 1 && count <= 2;
      });
    });
  }
  function visit(player) {
    const s = state(player);
    return s?.site ? {site:s.site, number:s.visitNumber} : null;
  }
  function offers(player, site) {
    const s = state(player);
    if (!s || !validSite(site) || s.site !== site) return [];
    return (s.shelves?.[site] || []).map(id => byId.get(id)).filter(Boolean);
  }
  function owned(player) {
    return (state(player)?.owned || []).map(id => byId.get(id)).filter(Boolean);
  }
  function equipped(player) {
    const s = state(player);
    return s?.equipped && s.owned?.includes(s.equipped) ? byId.get(s.equipped) || null : null;
  }
  function persistSafely(persist) {
    try { return persist() === true; }
    catch { return false; }
  }
  function update(player, next, persist, price = 0) {
    const previous = state(player), budget = player.budget;
    player.meta.safehouseArms = next;
    if (price) player.budget -= price;
    if (persistSafely(persist)) return true;
    if (previous === undefined) delete player.meta.safehouseArms;
    else player.meta.safehouseArms = previous;
    if (price) player.budget = budget;
    return false;
  }
  function beginVisit(player, site, persist) {
    if (!player?.meta || !validSite(site) || !valid(player)) return false;
    const s = state(player) || {visitNumber:0, site:null, lastSite:null, shelves:{}, owned:[], equipped:null};
    if (site === s.site) return persistSafely(persist);
    const visitNumber = s.visitNumber + 1;
    if (!Number.isSafeInteger(visitNumber)) return false;
    const shelf = rollShelf(s.shelves[s.lastSite], s.shelves[site]);
    return update(player, {...s, visitNumber, site, lastSite:site, shelves:{...s.shelves,[site]:shelf}}, persist);
  }
  function endVisit(player, site, persist) {
    const s = state(player);
    if (!validSite(site) || !valid(player)) return false;
    if (s?.site !== site) return persistSafely(persist);
    return update(player, {...s, site:null}, persist);
  }
  function purchase(player, site, number, id, persist) {
    const s = state(player), item = byId.get(id);
    if (!s || !item || !validSite(site) || !valid(player) || s.site !== site || s.visitNumber !== number ||
        !s.shelves[site].includes(id) || s.owned.includes(id) ||
        !Number.isSafeInteger(player.budget) || player.budget < item.price) return false;
    return update(player, {...s, owned:[...s.owned,id], equipped:id}, persist, item.price);
  }
  function equip(player, id, persist) {
    const s = state(player);
    if (!s || !valid(player) || (id !== null && (!byId.has(id) || !s.owned.includes(id)))) return false;
    if (s.equipped === id) return persistSafely(persist);
    return update(player, {...s,equipped:id}, persist);
  }
  return Object.freeze({valid, beginVisit, endVisit, visit, offers, owned, equipped, purchase, equip});
});
