'use strict';
const fs=require('node:fs');
const {start}=require('./server.cjs');
const lan=process.argv.includes('--lan');
const host=lan?process.env.ARENA_PRIVATE_IP:'127.0.0.1';
const port=Number(process.env.PORT||4260);
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid Arena port');
function read(name) {
  if(!process.env[name])throw Error('Private LAN requires '+name);
  return fs.readFileSync(process.env[name]);
}
if(lan&&!host)throw Error('Private LAN requires ARENA_PRIVATE_IP');
const privateTLS=lan?{cert:read('ARENA_CERT'),key:read('ARENA_KEY'),ca:read('ARENA_CLIENT_CA')}:null;
const server=start({host,port,advancedCombat:true,privateTLS});
server.once('listening',()=>console.log('Night Walker • Private 1v1 • '+(lan?'https':'http')+'://'+host+':'+port));
function stop(){server.close();server.closeAllConnections();}
process.once('SIGTERM',stop);
process.once('SIGINT',stop);
