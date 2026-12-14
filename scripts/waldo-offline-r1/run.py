#!/usr/bin/env python3
"""Reproduce approved Waldo R1 regressions offline, without editing the checkout."""
from pathlib import Path
import argparse
import datetime
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
DOC = REPO / 'docs/production/waldo-offline-r1'


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def build_demo():
    hooks = (REPO / 'night_hooks.js').read_text()
    step = hooks[hooks.index('function stepNM(dt)'):hooks.index('// ---------- night rendering')]
    scripts = [('offline-globals', 'var S=null,NM=null,keys={},joy={x:0,y:0},cv=null;var NM_W=1800,NM_FLOOR=430,NM_GRAV=.48;var clamp=(v,a,b)=>Math.max(a,Math.min(b,v));')]
    scripts += [(name, (REPO / name).read_text()) for name in [
        'night_waldo_prototype.js', 'night_progression.js', 'night_combat.js',
        'night_combat_lab.js', 'night_combat_input.js', 'night_move_visuals.js']]
    scripts += [('night_hooks.js::stepNM', step), ('offline-demo.js', (HERE / 'source/offline-demo.js').read_text())]
    inline = '\n'.join('<script data-source="' + name + '">\n' + source.replace('</script', '<\\/script') + '\n</script>' for name, source in scripts)
    return (HERE / 'source/offline-template.html').read_text().replace('<!-- INLINE_SCRIPTS -->', inline).encode()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, help='New evidence directory outside the checkout; defaults to a temporary directory')
    args = parser.parse_args()
    out = args.output.expanduser().resolve() if args.output else Path(tempfile.mkdtemp(prefix='waldo-r1-evidence-'))
    if out == REPO or REPO in out.parents:
        raise ValueError('Evidence output must be outside the checkout')
    if args.output:
        out.mkdir(parents=True, exist_ok=False)
    binding = json.loads((HERE / 'source-binding.json').read_text())
    expected = {}
    for key in ['runtime_sha256', 'unchanged_checkout_sha256', 'qualified_support_sha256']:
        expected.update(binding[key])
    expected.update({'scripts/waldo-offline-r1/baseline-pr190/' + name: value
                     for name, value in binding['baseline_services_sha256'].items()})
    for name, value in expected.items():
        actual = sha(REPO / name)
        if actual != value:
            raise ValueError('Source drift: ' + name + '; compare and requalify before proceeding')
    for name in ['scripts/waldo-offline-r1/run.py', 'scripts/waldo-offline-r1/source-binding.json']:
        expected[name] = sha(REPO / name)
    demo = DOC / 'Waldo-Combat-Lab-Offline.html'
    if build_demo() != demo.read_bytes():
        raise ValueError('Embedded HTML differs from the approved runtime/input/physics sources')
    node = os.environ.get('WALDO_NODE', 'node')
    results = []
    syntax = []

    def run(label, command, cwd, env=None):
        completed = subprocess.run(command, cwd=cwd, env=env, capture_output=True, text=True)
        log = out / (label + '.log')
        log.write_text(completed.stdout + completed.stderr)
        results.append({'name': label, 'command': command, 'exit_code': completed.returncode,
                        'log': log.name, 'log_sha256': sha(log)})
        print(('PASS ' if completed.returncode == 0 else 'FAIL ') + label, flush=True)
        if completed.returncode:
            print(completed.stdout + completed.stderr, flush=True)

    with tempfile.TemporaryDirectory(prefix='waldo-r1-tests-') as temporary:
        root = Path(temporary)
        base, candidate, prior = root / 'baseline', root / 'candidate', root / 'prior-w01'
        for directory in [base, candidate, prior]:
            directory.mkdir()
        for name in binding['unchanged_checkout_sha256']:
            for directory in [base, candidate]:
                shutil.copyfile(REPO / name, directory / name)
        for name in binding['baseline_services_sha256']:
            shutil.copyfile(HERE / 'baseline-pr190' / name, base / name)
        for name in binding['runtime_sha256']:
            shutil.copyfile(REPO / name, candidate / name)
        for name in ['test_waldo_prototype.js', 'test_waldo_nonregression.js', 'test_offline_shell.cjs', 'test_browser_offline.cjs']:
            shutil.copyfile(HERE / name, candidate / name)
        shutil.copytree(HERE / 'tests', candidate / 'tests')
        for name in ['waldo-core.cjs', 'test-waldo-core.cjs']:
            shutil.copyfile(HERE / 'prior-w01' / name, prior / name)
        for name in binding['inherited_scripts']:
            for label, directory in [('baseline', base), ('candidate', candidate)]:
                run(label + '-' + Path(name).stem, [node, name], directory)
        env = dict(os.environ, WALDO_BASELINE_DIR=str(base), WALDO_DEMO=str(demo))
        run('waldo-integration', [node, '--test', 'test_waldo_prototype.js'], candidate, env)
        run('four-fighter-differential', [node, 'test_waldo_nonregression.js'], candidate, env)
        run('offline-shell', [node, '--test', 'test_offline_shell.cjs'], candidate, env)
        run('w01-core', [node, '--test', 'test-waldo-core.cjs'], prior)
        for file in sorted(candidate.rglob('*')):
            if file.is_file() and file.suffix in ['.js', '.cjs']:
                checked = subprocess.run([node, '--check', str(file)], capture_output=True, text=True)
                syntax.append({'file': str(file.relative_to(candidate)), 'exit_code': checked.returncode})
                if checked.returncode:
                    print(checked.stderr, flush=True)
    stable = all(sha(REPO / name) == value for name, value in expected.items())
    failed = sum(item['exit_code'] != 0 for item in results)
    receipt = {
        'recorded_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'node': subprocess.check_output([node, '--version'], text=True).strip(),
        'baseline_head': binding['baseline_head'], 'baseline_tree': binding['baseline_tree'],
        'approved_archive_sha256': binding['approved_archive_sha256'],
        'source_sha256': expected, 'results': results, 'syntax_checks': syntax,
        'source_stable': stable, 'embedded_demo_rebuilt_exactly': True,
        'summary': {'executions': len(results), 'failed': failed},
        'browser': 'This command runs the DOM/canvas stub only. The separate real-browser qualification and source binding are recorded in docs/production/waldo-offline-r1/evidence/browser-r1.1/result.json. Physical-device, final art/audio, tuning and combined-release qualification remain open.',
        'release': 'HOLD: draft integration only; no merge, deployment or public enablement approval.'
    }
    (out / 'receipt.json').write_text(json.dumps(receipt, indent=2) + '\n')
    print(json.dumps({'evidence': str(out), **receipt['summary'], 'source_stable': stable, 'embedded_demo_rebuilt_exactly': True}))
    return int(failed > 0 or not stable or any(item['exit_code'] != 0 for item in syntax))


if __name__ == '__main__':
    sys.exit(main())
