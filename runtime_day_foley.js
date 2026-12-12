/* Day field recordings synthesized in mono. No device, timers or game state.
 * make() lends the caller an immutable-by-convention PCM block. Copy to play. */
(function (root) {
  'use strict';
  const seconds = Object.freeze({
    shoe:.220, boot:.245, carpet:.225, key:.115, latch:.205, printer:.855,
    scanner:.255, phone:1.05, hangup:.285, jack:.154, switch:.14, paper:.395,
    ready:.448, linked:.390, error:.320, probe:.94, reverb:.94, faint:.94
  });
  const TAU = 2 * Math.PI, cache = new Map(), limit = 3 * 1024 * 1024;
  let used = 0;

  function make(name, rate, variation = 0) {
    if (typeof name !== 'string' || !Object.prototype.hasOwnProperty.call(seconds,name) ||
        !Number.isFinite(rate) || rate < 8000 || rate > 192000) return null;
    const walking = name === 'shoe' || name === 'boot' || name === 'carpet';
    const v = walking && Number.isSafeInteger(variation) ? ((variation % 3) + 3) % 3 : 0;
    const key = name + '/' + rate + '/' + v;
    if (cache.has(key)) {
      const hit = cache.get(key);
      cache.delete(key);
      cache.set(key,hit);
      return hit;
    }
    const a = new Float32Array(Math.round(seconds[name] * rate));
    const n = a.length, sample = t => Math.round(t * rate);
    // A local stream per sound keeps timbre independent of play order.
    let seed = (v+1)*17611;
    for (let i=0;i<name.length;i++) seed = (Math.imul(seed,33) ^ name.charCodeAt(i)) | 0;
    function noise() {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      return seed / 2147483648;
    }

    // Damped material resonance. Initial pitch bend models the flex at impact.
    function strike(at, hz, amp, decay, bend=0, attack=.0009) {
      if (hz+Math.max(0,bend) > .455*rate) return;
      const start=sample(at), end=Math.min(n,start+sample(7*decay));
      const fade=Math.exp(-1/(rate*decay)), relax=Math.exp(-1/(rate*.006));
      const step=TAU/rate, rise=1/(attack*rate);
      let phase=0;
      for (let i=start;i<end;i++) {
        a[i] += amp*Math.min(1,(i-start)*rise)*Math.sin(phase);
        phase += (hz+bend)*step;
        bend *= relax;
        amp *= fade;
      }
    }
    // Band-limited friction. Two poles at the upper edge tame brittle hiss.
    function rub(at, len, lo, hi, amp, attack=.001, decay=len/4) {
      const start=sample(at), end=Math.min(n,start+sample(len));
      const h=1-Math.exp(-TAU*hi/rate), l=1-Math.exp(-TAU*lo/rate);
      const rise=1/(attack*rate), fall=1/Math.max(1,sample(len*.22));
      const fade=Math.exp(-1/(decay*rate));
      amp *= Math.sqrt(rate / hi);
      let low=0, mid=0, high=0;
      for (let i=start;i<end;i++) {
        high += h*(noise()-high);
        mid += h*(high-mid);
        low += l*(mid-low);
        a[i] += amp*(mid-low)*Math.min(1,(i-start)*rise,(end-i)*fall);
        amp *= fade;
      }
    }
    // An enclosure knocks first. The cap and small retaining spring ring above it.
    function click(t, pitch, power, body=1) {
      rub(t,.013,1200,6200,power*.36,.00025);
      strike(t,pitch,power,.006,90,.00036);
      strike(t+.0007,pitch*2.18,power*.32,.004,0,.00035);
      strike(t+.001,pitch*.285,power*body*.47,.014,30);
    }
    // A tiny speaker with a quiet overtone and soft attack/release.
    function beep(at, hz, len, power, tremolo=0) {
      const start=sample(at), end=Math.min(n,start+sample(len));
      const step=TAU*hz/rate, rise=1/(rate*.006), release=1/(rate*.018);
      const wobble=TAU*tremolo/rate;
      for (let i=start;i<end;i++) {
        const j=i-start, p=step*j;
        const env=Math.min(1,j*rise,(end-i)*release);
        const pulse=tremolo ? .68+.32*Math.cos(j*wobble) : 1;
        a[i] += power*env*pulse*(Math.sin(p)+.084*Math.sin(2*p));
      }
    }
    function step() {
      const boot=name==='boot', soft=name==='carpet';
      const pitch=[1,.933,1.057][v], toe=[.067,.079,.058][v]+(boot ? .009 : 0);
      const grip=soft ? .23 : boot ? .74 : 1;
      peak=soft ? .41 : boot ? .61 : .55;
      // Sole skims the ground, heel compresses, toe rolls down and scuffs.
      rub(0,.033,260,soft?950:2800,.12,.013,.03);
      rub(.014,.076,48,soft?375:740,.54,.003,.017);
      strike(.014,(boot?87:121)*pitch,.42,boot ? .029 : .019,75,.002);
      strike(.015,(boot?175:238)*pitch,grip*.25,.013,55);
      rub(.014,.027,850,4200,grip*.32,.0008);
      rub(toe,.075,120,soft?620:1050,.35,.005,.026);
      rub(toe+.012,.10,590,soft?1280:2850,soft ? .17 : .135,.018,.046);
      strike(toe,(boot?115:154)*pitch,.19,.016,52,.003);
      if (boot) {
        strike(.015,357,.16,.041,4);
        rub(toe+.023,.028,600,2700,.095);
      }
    }
    function printer() {
      click(0,725,.6);
      rub(.034,.492,600,3600,.079,.042,2);
      // Feed rollers accelerate, pause at the perforation and coast to a stop.
      let p=0;
      for (let i=sample(.028);i<sample(.526);i++) {
        const t=i/rate-.028, speed=Math.max(0,Math.min(t/.055,1,(.498-t)/.038));
        p += TAU*(78+speed*108+2.2*Math.sin(36*t))/rate;
        const gear=.67+.33*Math.sin(p*.25);
        a[i] += speed*(.105*Math.sin(p)+gear*(.17*Math.sin(p*3)+.069*Math.sin(p*7)));
      }
      for (let j=0;j<10;j++) rub(.066+j*.043,.013,850,4600,.15);
      click(.523,562,.55);
      // Successive fibres part in a short, uneven burst. Paper snaps back.
      rub(.603,.133,940,5900,.30,.013,.14);
      for (let j=0;j<14;j++) rub(.618+j*.007+noise()*.002,.009,1200,7200,.31);
      rub(.731,.105,190,1640,.30,.003,.029);
      strike(.731,310,.19,.017,580);
    }
    function testSignal() {
      if (name==='probe') {
        beep(.02,523.25,.131,.56);
        beep(.201,783.99,.147,.56);
        return;
      }
      // Use precisely the same stimulus for both listening comparisons.
      const dry=make('probe',rate);
      if (name==='faint') {
        let x=0, y=0;
        const k=1-Math.exp(-TAU*445/rate);
        for (let i=0;i<n;i++) { x+=k*(dry[i]-x); y+=k*(x-y); a[i]=y; }
      } else {
        a.set(dry);
        // A single distinct late return followed by two darker wall reflections.
        for (const [delay,gain,corner] of [[.368,.54,2050],[.483,-.22,1300],[.564,.12,800]]) {
          const off=sample(delay), k=1-Math.exp(-TAU*corner/rate);
          let wet=0;
          for (let i=off;i<n;i++) { wet+=k*(dry[i-off]-wet); a[i]+=wet*gain; }
        }
      }
    }

    let peak=.55;
    switch (name) {
      case 'shoe': case 'boot': case 'carpet': step(); break;
      case 'key':
        click(0,1160,.66);
        strike(.003,267,.17,.018,76);
        click(.054,1750,.32,.66);
        break;
      case 'latch':
        rub(0,.094,540,2500,.18,.017,.052);
        click(.019,1435,.35);
        click(.064,630,.74);
        strike(.065,174,.27,.029,52);
        strike(.067,2156,.11,.021);
        break;
      case 'printer': printer(); break;
      case 'scanner':
        click(0,1470,.44);
        beep(.049,1640,.075,.30);
        strike(.12,1640,.21,.012);
        click(.155,880,.19);
        break;
      case 'phone':
        peak=.43;
        for (const t of [.009,.458]) {
          beep(t,692,.288,.4,17);
          beep(t,875,.288,.26,17);
          strike(t+.268,692,.18,.038);
          strike(t+.268,875,.12,.041);
        }
        break;
      case 'hangup':
        rub(0,.081,390,1540,.15,.024,.074);
        click(.045,597,.65,1.35);
        click(.082,934,.40);
        strike(.048,123,.42,.039,49);
        strike(.089,210,.28,.027,15);
        click(.117,1385,.16);
        break;
      case 'jack':
        rub(0,.065,890,3900,.14,.014,.042);
        click(.049,1810,.48,.58);
        click(.058,1005,.71);
        strike(.059,290,.22,.019,37);
        break;
      case 'switch':
        click(0,850,.39);
        click(.026,1640,.73);
        strike(.028,476,.23,.017,42);
        break;
      case 'paper':
        rub(0,.165,520,3200,.25,.043,.13);
        rub(.073,.158,1100,6550,.16,.044,.14);
        rub(.153,.075,370,1850,.28,.006,.028);
        rub(.214,.167,710,4850,.18,.044,.081);
        for (let j=0;j<16;j++) rub(.067+j*.015+noise()*.01,.019,630,4900,.11);
        break;
      case 'ready':
        strike(0,659,.65,.061,0,.005);
        strike(.081,988,.44,.078,0,.004);
        strike(.085,1318,.13,.066,0,.006);
        break;
      case 'linked':
        peak=.46;
        beep(0,588,.073,.43);
        beep(.091,880,.096,.41);
        strike(.171,880,.16,.032);
        break;
      case 'error':
        strike(0,311,.54,.046,27,.003);
        strike(.089,207.65,.52,.046,21,.003);
        strike(.089,415.3,.16,.03);
        break;
      case 'faint': peak=.12; testSignal(); break;
      case 'probe': case 'reverb': testSignal(); break;
    }
    // Remove rumble, taper the endpoints and leave headroom for the mix.
    // The delayed return already includes the dry probe's high pass and fade.
    const cut=name==='reverb' ? 0 : 1-Math.exp(-TAU*29/rate);
    let dc=0, max=1e-9;
    for (let i=0;i<n;i++) {
      dc+=cut*(a[i]-dc);
      a[i]=(a[i]-dc)*Math.min(1,i/(rate*.0005),(n-1-i)/(rate*.008));
      max=Math.max(max,Math.abs(a[i]));
    }
    const scale=peak/max;
    for (let i=0;i<n;i++) a[i]*=scale;
    while (used+a.byteLength>limit) {
      const oldest=cache.keys().next().value;
      used-=cache.get(oldest).byteLength;
      cache.delete(oldest);
    }
    used+=a.byteLength;
    cache.set(key,a);
    return a;
  }
  const api=Object.freeze({make});
  if (typeof module==='object' && module.exports) module.exports=api;
  root.TechOpsDayFoley=api;
})(typeof globalThis!=='undefined'?globalThis:this);
