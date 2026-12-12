/* Doors media player. Native workstation options alone own campaign progress.
   Each view owns one timer and relinquishes its audio mix on release. */
(function(root) {
  'use strict';
  if (root.TechOpsDayFilm) return;
  const aircraft = 'assets/campaign/workstation.corporate_aircraft_panel.png';
  const violin = 'assets/campaign/workstation.felicia.video_frame.png';
  const reels = {
    profile: [
      ['FIELD SYSTEMS', 'Every flight begins with people on the ground.', aircraft, 'wide'],
      ['FELICIA / SECURITY RESEARCH', 'Aircraft systems. Antenna racks. A violin case beside the work.', aircraft, 'pan'],
      ['PEOPLE BEHIND THE FLIGHT', 'Felicia Cruz · Violin', violin, 'portrait'],
      ['SIGNAL INTERRUPTION', 'ORPHEUS', aircraft, 'signal'],
      ['PROFILE ENDS', 'Felicia Cruz · Systems Integrations', violin, 'portrait']
    ],
    music: [
      ['RED IN THE MIRROR', 'Now playing', aircraft, 'wide']
    ],
    opening: [
      ['09:00 / NEW HAVEN', 'Outbound cartons are waiting on customs labels.', 'assets/campaign/shipping.dock_background.png', 'wide'],
      ['DAY SHIFT', 'Plating is holding the next job.', 'assets/campaign/plating.line_background.png', 'pan']
    ]
  };
  let current = null;
  function release() {
    const player = current;
    current = null;
    if (player) player.dispose();
  }

  function start(name, box, actions, valid) {
    const doc = root.document;
    const content = box.querySelector('.os-content');
    if (!content || !valid()) return false;
    release();
    const kind = name === 'PEOPLE BEHIND THE FLIGHT' ? 'profile' :
      name === 'MORNING LISTENING' ? 'music' : 'opening';
    const shots = reels[kind];
    // A single title card has no timer. The soundtrack has its own controls.
    const timed = shots.length > 1;
    const original = doc.activeElement;
    const native = Array.from(actions.querySelectorAll('button'));
    const finish = native.find(b => b.textContent === 'Finish video');
    const audio = kind === 'profile' && root.TechOpsDayAudio;
    const now = () => root.performance.now();
    let index = 0, paused = timed && !!doc.hidden, deadline = 0, remaining = 0;
    let timer = null, generation = 0, cued = false;
    function cue(...args) {
      try { root.TechOpsDaySound?.film?.(...args); } catch (_) {}
    }
    function cancel() {
      generation++;
      if (timer !== null) root.clearTimeout(timer);
      timer = null;
    }
    function live() {
      if (current !== player) return false;
      if (valid() && content.isConnected !== false) return true;
      release();
      return false;
    }
    function control(label, id, handler) {
      const b = doc.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.dataset.film = id;
      b.onclick = handler;
      return b;
    }
    const pause = control('Pause', 'pause', toggle);
    const next = control('Next shot', 'next', advance);
    const last = () => index === shots.length - 1;
    function schedule() {
      if (paused) return;
      if (!cued) { cue(kind, index); cued = true; }
      if (last()) return;
      const token = generation;
      deadline = now() + remaining;
      timer = root.setTimeout(() => {
        if (token === generation && live()) advance();
      }, remaining);
    }
    function updateControls() {
      content.dataset.filmPaused = String(paused);
      if (!timed) return;
      if (finish) finish.disabled = !last();
      next.textContent = last() ? 'Replay scene' : 'Next shot';
      pause.textContent = paused ? 'Resume' : 'Pause';
      if (last() && doc.activeElement === pause) (finish || next).focus();
      pause.disabled = last();
    }
    function show() {
      const [heading, text, image, mode] = shots[index];
      remaining = mode === 'signal' ? 650 : 4200;
      cued = false;
      const numbers = timed ? (index + 1) + ' / ' + shots.length : '';
      const marks = timed ? shots.map((_, i) =>
        '<i class="' + (i < index || last() ? 'seen' : i === index ? 'playing' : '') + '"></i>').join('') : '';
      // All strings come from the authored reel above.
      content.innerHTML = '<div class="day-film-shot ' + mode + '" style="--shot-duration:' + remaining + 'ms">' +
        '<div class="day-film-picture"><img src="' + image + '" alt=""><div class="day-film-shade"></div></div>' +
        '<div class="day-film-caption"><small>' + heading + '</small>' +
        '<h2>' + text + '</h2><span>' + numbers + '</span></div>' +
        '<div class="day-film-progress" aria-hidden="true">' + marks + '</div></div>';
      const art = content.querySelector('img');
      art.onerror = function() {
        if (!live() || art !== content.querySelector('img')) return;
        art.hidden = true;
        content.querySelector('.day-film-picture').textContent = 'Picture unavailable · Captions continue';
      };
      updateControls();
      schedule();
    }
    function advance() {
      if (!live() || doc.hidden || !timed) return;
      cancel();
      index = last() ? 0 : index + 1;
      if (last()) paused = false;
      show();
    }
    function hold() {
      if (!live() || paused || last()) return;
      remaining = Math.max(0, deadline - now());
      paused = true;
      cancel();
      cue('pause');
      updateControls();
    }
    function toggle() {
      if (!live() || doc.hidden || last()) return;
      if (!paused) return hold();
      paused = false;
      updateControls();
      schedule();
    }
    function visibility() {
      if (doc.hidden) hold();
    }
    function keydown(event) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented ||
          !live() || !box.contains(event.target)) return;
      const key = event.key.toLowerCase();
      if (key !== 'p' && key !== 'arrowright') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) (key === 'p' ? toggle : advance)();
    }
    function dispose() {
      cancel();
      if (timed) {
        doc.removeEventListener('visibilitychange', visibility);
        doc.removeEventListener('keydown', keydown, true);
        root.removeEventListener('pagehide', hold);
        if ((doc.activeElement === pause || doc.activeElement === next) && original?.isConnected && !original.disabled) original.focus();
        pause.remove();
        next.remove();
      }
      delete content.dataset.filmPaused;
      content.removeAttribute('role');
      content.removeAttribute('aria-atomic');
      cue('pause');
      if (audio) audio.resume?.('opening-film');
    }
    const player = current = { dispose };
    if (timed) {
      pause.setAttribute('aria-keyshortcuts', 'P');
      next.setAttribute('aria-keyshortcuts', 'ArrowRight');
      actions.prepend(pause, next);
      doc.addEventListener('visibilitychange', visibility);
      doc.addEventListener('keydown', keydown, true);
      root.addEventListener('pagehide', hold);
    }
    if (audio) audio.duck?.('opening-film', .22);
    // Keep the live region mounted while each caption is replaced.
    content.setAttribute('role', 'status');
    content.setAttribute('aria-atomic', 'true');
    show();
    // Let established focus survive late loading. Never auto-focus Skip on play.
    if (timed && (original === doc.body || original?.textContent === 'Skip video')) pause.focus();
    return true;
  }

  root.TechOpsDayFilm = { start, release };
})(globalThis);
