const http = require('http');
const key = 'x3JJHMbDL1EzLkh9GBhXDw==';
const req = http.request({ host: 'rusthaven-royale.onrender.com', path: '/', method: 'GET', headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Key': key, 'Sec-WebSocket-Version': '13' }, timeout: 25000 }, (res) => { console.log('HTTP-RESPONSE:', res.statusCode); console.log(JSON.stringify(res.headers).slice(0,200)); process.exit(0); });
req.on('upgrade', (res, socket, head) => { console.log('UPGRADE 101 OK'); process.exit(0); });
req.on('error', (e) => console.log('ERR:', e.message));
req.on('timeout', () => { console.log('TIMEOUT'); req.destroy(); });
req.end();
setTimeout(() => process.exit(2), 30000);
