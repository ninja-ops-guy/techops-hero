/* Optional local equipment and warning sounds for the simulacrum. */
(function (root, factory) {
  'use strict';
  const audio = factory();
  if (typeof module === 'object' && module.exports) module.exports = audio;
  if (root) root.TechOpsChorusAudio = audio;
})(typeof globalThis === 'object' ? globalThis : null, function () {
  'use strict';
  function attach(button) {
    if (!button) return { update() {}, dispose() {} };
    const doc = button.ownerDocument;
    const win = doc.defaultView;
    const Context = win.AudioContext || win.webkitAudioContext;
    let context = null, master = null, hum = null, enabled = false, quiet = true;
    let previous = null, lastWarning = -Infinity, disposed = false;
    const playing = new Set();
    function paint() {
      button.setAttribute('aria-pressed', String(enabled));
      button.textContent = enabled ? 'Sound on' : 'Sound off';
    }
    function enterQuiet() {
      quiet = true;
      previous = null;
      if (!context) return;
      master.gain.cancelScheduledValues(context.currentTime);
      master.gain.setValueAtTime(0, context.currentTime);
      for (const tone of playing) tone.stop();
      playing.clear();
    }
    function turnOff() {
      enabled = false;
      enterQuiet();
      if (hum) { hum.stop(); hum.disconnect(); hum = null; }
      if (context) {
        const closed = context.close();
        if (closed && closed.catch) closed.catch(() => {});
        context = null;
        master = null;
      }
      lastWarning = -Infinity;
      paint();
    }
    function toggle() {
      if (disposed) return;
      if (enabled) { turnOff(); return; }
      try {
        context = new Context();
        master = context.createGain();
        master.gain.value = 0;
        master.connect(context.destination);
        hum = context.createOscillator();
        hum.type = 'sine'; hum.frequency.value = 58;
        const humLevel = context.createGain();
        humLevel.gain.value = 0.012;
        hum.connect(humLevel); humLevel.connect(master); hum.start();
        enabled = true; quiet = true; previous = null; paint();
        // Browsers require this resume call inside the button's user gesture.
        const activated = context;
        const resume = context.resume();
        if (resume && resume.catch) resume.catch(() => { if (context === activated) turnOff(); });
      } catch (_) {
        if (context && master) turnOff();
        else { context = null; enabled = false; paint(); }
      }
    }
    function pulse(hz, endHz, duration, amplitude, shape = 'sine', delay = 0) {
      const start = context.currentTime + delay;
      const tone = context.createOscillator(), envelope = context.createGain();
      tone.type = shape;
      tone.frequency.setValueAtTime(hz, start);
      tone.frequency.exponentialRampToValueAtTime(endHz, start + duration);
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(amplitude, start + 0.009);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      tone.connect(envelope); envelope.connect(master);
      tone.onended = () => { tone.disconnect(); envelope.disconnect(); playing.delete(tone); };
      playing.add(tone); tone.start(start); tone.stop(start + duration + 0.01);
    }
    function update(s, paused) {
      if (!enabled || !context || disposed) return;
      if (!s || paused || doc.hidden || (s.phase !== 'safehouse' && s.phase !== 'round')) {
        if (!quiet) enterQuiet();
        return;
      }
      const danger = s.enemies.some(e => e.health > 0 && Math.hypot(e.x - s.player.x, e.y - s.player.y) < 2.5);
      const state = { phase: s.phase, health: s.player.health, danger, pinned: s.ally.state === 'pinned' };
      if (quiet) {
        quiet = false;
        master.gain.setTargetAtTime(0.48, context.currentTime, 0.035);
      }
      if (previous) {
        if (previous.phase !== state.phase) { pulse(430, 285, 0.15, 0.080, 'triangle'); pulse(670, 490, 0.21, 0.055, 'sine', 0.08); }
        if (state.health < previous.health) pulse(96, 42, 0.12, 0.12, 'triangle');
        if (((!previous.danger && danger) || (!previous.pinned && state.pinned)) && context.currentTime - lastWarning > 2) {
          pulse(142, 114, 0.18, 0.075, 'triangle');
          lastWarning = context.currentTime;
        }
      }
      previous = state;
    }
    function onHidden() { if (doc.hidden) enterQuiet(); }
    function dispose() {
      disposed = true;
      button.removeEventListener('click', toggle);
      doc.removeEventListener('visibilitychange', onHidden);
      win.removeEventListener('pagehide', enterQuiet);
      turnOff();
    }
    paint();
    if (!Context) {
      button.disabled = true;
      button.title = 'Audio is unavailable in this browser';
    } else {
      button.addEventListener('click', toggle);
      doc.addEventListener('visibilitychange', onHidden);
      win.addEventListener('pagehide', enterQuiet);
    }
    return { update, dispose };
  }
  return { attach };
});
