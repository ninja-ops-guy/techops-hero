// Use a kernel-assigned port so a stale development server cannot provide
// passing screenshots for a different checkout.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';

export async function combatTestServer() {
  const server = spawn('python3', ['-B', '-u', '-c', `
from scripts.media_http_server import MediaHandler, RuntimeHTTPServer
with RuntimeHTTPServer(('127.0.0.1', 0), MediaHandler) as server:
    print(server.server_port)
    server.serve_forever()
`], {cwd:fileURLToPath(new URL('..', import.meta.url)), stdio:['ignore','pipe','ignore']});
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
