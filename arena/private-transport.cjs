'use strict';
// Deliberately independent of the legacy HTTP LAN option. Only a private
// interface, a single pinned authority, and mutually authenticated TLS.
const { isIPv4 } = require('node:net');
const https = require('node:https');
function privateAddress(address) {
  return isIPv4(address) && /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(address);
}
function listener(host, config) {
  if (!privateAddress(host)) throw Error('Arena requires an explicit private IPv4 interface');
  const {cert, key, ca} = config;
  if (![cert,key,ca].every(data=>Buffer.isBuffer(data)&&data.length)) throw Error('Private Arena requires a certificate, key and dedicated client CA');
  return handler => https.createServer({
    cert,key,ca,requestCert:true,rejectUnauthorized:true,minVersion:'TLSv1.3',
    handshakeTimeout:5000,maxHeaderSize:8192
  },handler);
}
function peer(req,host,port) {
  const origin=new URL('https://'+host+':'+port);
  if (!privateAddress(req.socket.remoteAddress)||!req.socket.authorized||req.headers.host!==origin.host) return null;
  if (req.method==='POST' && (req.headers.origin!==origin.origin ||
    !/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))) return null;
  return req.socket.getPeerCertificate()?.fingerprint256||null;
}
module.exports={listener,peer};
