'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {mkdtempSync,readFileSync,writeFileSync,rmSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {once}=require('node:events');
const {request}=require('node:https');
const {start}=require('./server.cjs');
const {listener}=require('./private-transport.cjs');
const {RULESET_ID:rulesetId}=require('./advanced-simulation.js');
test('private mode refuses public, wildcard, hostname and missing identity material',()=>{
  for(const address of ['0.0.0.0','::','8.8.8.8','172.32.1.1','10.255.256.1','localhost'])
    assert.throws(()=>listener(address,{}),/private IPv4/);
  for(const address of ['192.168.2.1','10.1.2.3','172.31.0.2'])
    assert.throws(()=>listener(address,{}),/certificate/);
});
test('mutual TLS requires an enrolled device, pins seat to certificate and enforces origin',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'arena-tls-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const read=name=>readFileSync(join(dir,name));
  const ssl=(...args)=>execFileSync('openssl',args,{cwd:dir,stdio:'pipe'});
  ssl('req','-x509','-newkey','ec','-pkeyopt','ec_paramgen_curve:prime256v1','-nodes','-subj','/CN=Test only','-days','1','-keyout','root.key','-out','root.pem');
  function identity(name,usage){
    writeFileSync(join(dir,'ext'),'extendedKeyUsage='+usage+'\n'+(name==='server'?'subjectAltName=IP:127.0.0.1\n':''));
    ssl('req','-new','-newkey','ec','-pkeyopt','ec_paramgen_curve:prime256v1','-nodes','-subj','/CN='+name,'-keyout',name+'.key','-out','req');
    ssl('x509','-req','-in','req','-CA','root.pem','-CAkey','root.key','-CAcreateserial','-extfile','ext','-days','1','-out',name+'.pem');
    return {cert:read(name+'.pem'),key:read(name+'.key')};
  }
  const ca=read('root.pem'),privateTLS={ca,...identity('server','serverAuth')};
  const a=identity('a','clientAuth'),b=identity('b','clientAuth');
  const server=start({port:0,advancedCombat:true,privateTLS});
  t.after(()=>{server.closeAllConnections();server.close();});
  await once(server,'listening');
  const port=server.address().port,origin='https://127.0.0.1:'+port;
  function submit(credentials,data,source=origin){
    return new Promise((resolve,reject)=>{
      const req=request(origin+'/api',{agent:false,ca,...credentials,method:'POST',headers:{Origin:source,'Content-Type':'application/json'}},res=>{
        let result='';res.on('data',chunk=>result+=chunk);
        res.on('end',()=>resolve({status:res.statusCode,...JSON.parse(result)}));
      });
      req.on('error',reject);req.end(JSON.stringify({protocol:2,rulesetId,...data}));
    });
  }
  const create={action:'create',character:'mike'};
  await assert.rejects(submit({},create));
  assert.equal((await submit(a,create,'https://wrong.invalid')).status,403);
  const host=await submit(a,create);assert.equal(host.status,200);
  const joinRoom={action:'join',character:'iona',code:host.code};
  assert.equal((await submit(a,joinRoom)).status,409);
  const guest=await submit(b,joinRoom);assert.equal(guest.status,200);
  assert.equal((await submit(b,{action:'poll',token:host.token})).status,401);
  assert.equal((await submit(b,{action:'resume',code:host.code,token:host.token,slot:0,nonce:'a'.repeat(32)})).status,401);
  for(const [device,seat] of [[a,host],[b,guest]]){
    const view=await submit(device,{action:'poll',token:seat.token});
    assert.equal(view.state.phase,'countdown');assert.equal(view.slot,seat.slot);
  }
});
