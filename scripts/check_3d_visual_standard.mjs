import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const standardPath = 'docs/GAME_3D_VISUAL_STANDARD.md';
const registerPath = 'docs/approved-game-visual-references.md';
const standard = fs.readFileSync(standardPath, 'utf8');
const register = fs.readFileSync(registerPath, 'utf8');
for (const phrase of ['every other video and GIF the creator approved', 'entire approved video/GIF reference set', 'A missing review packet', 'creator approval as **APPROVED**']) {
  if (!standard.toLowerCase().includes(phrase.toLowerCase())) throw new Error('Visual standard is missing required rule: ' + phrase);
}
for (const phrase of ['Sector 4 crash replacement video', 'Volume II video', 'Other previously approved game videos and GIFs']) {
  if (!register.includes(phrase)) throw new Error('Approved reference register is missing: ' + phrase);
}
const eventPath = process.env.GITHUB_EVENT_PATH;
if (!eventPath || !fs.existsSync(eventPath)) { console.log('3D visual standard and approved-reference register: PASS (no GitHub PR event)'); process.exit(0); }
const event = JSON.parse(fs.readFileSync(eventPath, 'utf8'));
const pr = event.pull_request;
if (!pr) { console.log('3D visual standard and approved-reference register: PASS (not a pull request)'); process.exit(0); }
const base = pr.base && pr.base.ref;
if (!base) throw new Error('Cannot determine pull request base branch for visual review gate');
const changed = execFileSync('git', ['diff', '--name-only', 'origin/' + base + '...HEAD'], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
const affects3D = changed.some(file => (file.startsWith('assets/good-dogs-3d/') || file.startsWith('assets/cinematic/') || /(^|\/)([^/]*(3d|cinematic|visual|render|shader)[^/]*)\.(js|mjs|glsl|vert|frag|blend|glb|gltf)$/i.test(file)) && file !== 'scripts/check_3d_visual_standard.mjs');
if (!affects3D) { console.log('3D visual review packet not required for this change set'); process.exit(0); }
const packetPath = 'docs/3d-visual-reviews/PR-' + pr.number + '.md';
if (!changed.includes(packetPath) || !fs.existsSync(packetPath)) throw new Error('3D visual change blocked: add ' + packetPath + ' using the review template');
const packet = fs.readFileSync(packetPath, 'utf8');
const requirements = [
  ['creator approval', /Creator approval:\s*APPROVED/i],
  ['all approved video/GIF references checked', /Approved video\/GIF references checked:\s*YES/i],
  ['reference register', /Reference register checked:\s*docs\/approved-game-visual-references\.md/i],
  ['evidence captures', /Evidence captures or comparison sheet:\s*\S+/i]
];
for (const [label, pattern] of requirements) if (!pattern.test(packet)) throw new Error('3D visual change blocked: review packet lacks ' + label);
const unchecked = (packet.match(/- \[ \]/g) || []).length;
if (unchecked) throw new Error('3D visual change blocked: ' + unchecked + ' review checks remain unchecked');
console.log('3D visual change review packet: PASS');
