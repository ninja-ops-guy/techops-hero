// Use a kernel-assigned port so a stale development server cannot provide
// passing screenshots for a different checkout.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {copyFileSync, mkdirSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {buildManifest, collectReleaseRuntimePaths} from './release_asset_manifest.mjs';

const root=fileURLToPath(new URL('..', import.meta.url));

// Validate the same file inventory used to produce the release receipt. A
// complete checkout would conceal omitted startup scripts and ES modules.
function stageRuntime() {
  const manifest=buildManifest(collectReleaseRuntimePaths(root),{root});
  const directory=mkdtempSync(join(tmpdir(),'combat-runtime-'));
  try {
    for (const {path} of manifest.files) {
      const target=join(directory,path);
      mkdirSync(dirname(target),{recursive:true});
      copyFileSync(join(root,path),target);
    }
    return directory;
  } catch (error) {
    rmSync(directory,{recursive:true,force:true});
    throw error;
  }
}

export async function combatTestServer({manifestOnly=false}={}) {
  const directory=manifestOnly?stageRuntime():root;
  const server = spawn('python3', ['-B', '-u', '-c', `
from scripts.media_http_server import MediaHandler, RuntimeHTTPServer
import os, sys
os.chdir(sys.argv[1])
with RuntimeHTTPServer(('127.0.0.1', 0), MediaHandler) as server:
    print(server.server_port)
    server.serve_forever()
`, directory], {cwd:root, stdio:['ignore','pipe','ignore']});
  if (manifestOnly) server.once('close',()=>rmSync(directory,{recursive:true,force:true}));
  let timeout;
  try {
    const port = await Promise.race([
      once(server.stdout, 'data').then(([data]) => Number(data.toString().trim())),
      once(server, 'exit').then(([code]) => {throw Error('Test server exited before listening (' + code + ')')}),
      new Promise((_, reject) => {timeout=setTimeout(()=>reject(Error('Test server did not bind')),10000)})
    ]);
    if (!Number.isInteger(port) || port<1 || port>65535) throw Error('Invalid test port');
    return {base:'http://127.0.0.1:'+port+'/', server};
  } catch(error) {
    server.kill();
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
