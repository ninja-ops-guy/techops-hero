import assert from 'node:assert/strict';

export const CLOCK_IN_CUE = 'Ready to clock in. Open COMPANY and choose “CLOCK IN — START DAY SHIFT.”';

// Read-only DOM checks. All state transitions stay with the game controls.
export async function assertClockInHome(page, ready, unlocked = false) {
  const copy = page.locator('.os-welcome .os-copy');
  await copy.waitFor({ state: 'visible' });
  const text = await copy.innerText();
  assert.equal(text.includes(CLOCK_IN_CUE), ready, 'Home shows readiness only after all morning prerequisites');
  assert.equal(text.includes('DAY SHIFT UNLOCKED'), unlocked);
  assert.equal(text.includes('DAY SHIFT LOCKED'), !ready && !unlocked);
  assert.equal(await page.getByRole('button', { name: 'CLOCK IN — START DAY SHIFT', exact: true }).count(), 0, 'Company retains the clock-in action');
  if (!ready) return { ready, unlocked };
  await copy.locator('b').last().scrollIntoViewIfNeeded();
  const layout = await copy.evaluate((el, cue) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode()) && !node.textContent.includes(cue)) {}
    if (!node) throw new Error('Ready cue text node is missing');
    const start = node.textContent.indexOf(cue);
    const range = document.createRange();
    range.setStart(node, start); range.setEnd(node, start + cue.length);
    const r = range.getBoundingClientRect();
    const content = el.closest('.os-content');
    const c = content.getBoundingClientRect();
    return { rect: { left: r.left, right: r.right, top: r.top, bottom: r.bottom },
      content: { left: c.left, right: c.right, top: c.top, bottom: c.bottom },
      width: innerWidth, height: innerHeight, clientWidth: el.clientWidth, scrollWidth: el.scrollWidth };
  }, CLOCK_IN_CUE);
  assert.ok(layout.scrollWidth <= layout.clientWidth + 1, 'Ready cue wraps without horizontal overflow');
  assert.ok(layout.rect.left >= -1 && layout.rect.right <= layout.width + 1, 'Ready cue stays inside viewport width');
  assert.ok(layout.rect.top >= Math.max(0, layout.content.top) - 1 && layout.rect.bottom <= Math.min(layout.height, layout.content.bottom) + 1, 'Complete cue is reachable within the scrollable content');
  return { ready, unlocked, ...layout };
}
