// A fixed-size admission benchmark against this job's ephemeral loopback stack.
// No external target, guest data, paid service, or provider signing.
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { appendFile, readFile } from 'node:fs/promises';
import { Agent, request } from 'node:http';
import { connect } from 'node:net';
import { parseEnv } from 'node:util';
import { setTimeout as wait } from 'node:timers/promises';

if (process.env.GITHUB_ACTIONS !== 'true' || process.env.RUNNER_ENVIRONMENT !== 'github-hosted')
  throw Error('This suite is reserved for an isolated GitHub-hosted runner.');
const database = new URL(process.env.WZ_TEST_POSTGRES);
if (database.hostname !== '127.0.0.1' || database.pathname !== '/wz_ci')
  throw Error('A disposable local PostgreSQL service is required.');
const USERS = 3000;
const random = () => randomBytes(16).toString('hex');
const admin = random(), gate = random();
const targets = [];
const clients = [];
const metrics = [];
const config = parseEnv(await readFile('ops/crowd.env.example','utf8'));
const loopback = '127.0.0.1';
const limit = 15_000;
const summary = process.env.GITHUB_STEP_SUMMARY;
const ensure = (ok, text) => { if (!ok) throw Error(text); };
const child = (command, args, env) => {
  const proc = spawn(command, args, {env,stdio:['ignore','ignore','inherit']});
  proc.on('error', () => { proc.failed=true; });
  targets.push(proc);
  return proc;
};

function post(agent, action, body, auth, port=4190, method='POST', onSent) {
  return new Promise((resolve,reject)=>{
    const data = method==='POST' ? JSON.stringify(body) : '';
    const headers = {'Content-Type':'application/json', 'Content-Length':Buffer.byteLength(data),
      Origin:'https://guide.example.invalid'};
    if (auth) headers.Authorization='Bearer '+auth;
    const req = request({agent,host:loopback,port,method,path:'/api/'+action,headers}, res=>{
      let raw = '';
      res.setEncoding('utf8');
      res.on('data',chunk=>{raw+=chunk;});
      res.on('error',reject);
      res.on('end',()=>{
        clearTimeout(timer);
        let json;
        try { json=raw?JSON.parse(raw):{}; } catch {json={};}
        resolve({status:res.statusCode,json});
      });
    });
    const timer=setTimeout(()=>req.destroy(Error('deadline')),limit);
    req.on('error',err=>{clearTimeout(timer);reject(err);});
    if (onSent) req.once('finish', onSent);
    req.end(data);
  });
}

async function ready(port) {
  for(let i=0;i<120;i++) {
    ensure(!targets.some(p=>p.failed || p.exitCode!==null || p.signalCode),'A local service stopped before readiness');
    try {
      const r=await post(false,'event',{},null,port,'OPTIONS');
      if (r.status===204) return;
    } catch { /* starting */ }
    await wait(125);
  }
  throw Error('Local service failed readiness on port '+port);
}

async function stats() {
  const socket=connect('/tmp/weekzer0-proxy.sock');
  let text='';
  socket.setEncoding('utf8');
  socket.setTimeout(2000,()=>socket.destroy(Error('Missing proxy statistics')));
  socket.on('data',chunk=>{text+=chunk;});
  socket.write('show stat\n');
  await once(socket,'end');
  const [first,...rows]=text.trim().split(/\r?\n/);
  const keys=first.replace(/^# /,'').split(',');
  return rows.map(line=>{
    const values=line.split(',');
    return Object.fromEntries(keys.map((key,i)=>[key,values[i]]));
  });
}

// Warm each connection separately so the timing starts after the TCP handshake.
// Count distinct open client sockets before sending a wave.
async function fill() {
  for(let i=0;i<USERS;i+=100) {
    const batch=Array.from({length:100},()=>new Agent({keepAlive:true,maxSockets:1,maxFreeSockets:1}));
    clients.push(...batch);
    const outcome=await Promise.all(batch.map(c=>post(c,'event',{},null,4190,'OPTIONS')));
    ensure(outcome.every(r=>r.status===204),'Connection warm-up failed');
  }
}

async function wave(name,action,bodies,token,valid) {
  const n=bodies.length;
  await wait(0); // allow HTTP agents to return the last completed socket
  const sockets=clients.flatMap(c=>Object.values(c.freeSockets).flat());
  const open=new Set(sockets.filter(s=>s.readyState==='open' && s.remotePort===4190)
    .map(s=>s.localPort)).size;
  ensure(open===USERS,'Expected 3,000 distinct, open HTTP clients before '+name);
  const codes={};
  let complete=0, bad=0, peak=0, sent=0;
  const times=[];
  const start=performance.now();
  const replies=await Promise.all(bodies.map(async(body,index)=>{
    const r=await post(clients[index],action,body,token,4190,'POST',()=>{
      sent++;
      peak=Math.max(peak,sent-complete);
    }).catch(()=>({status:'transport',json:{}}));
    times.push(performance.now()-start);
    complete++;
    codes[r.status]=(codes[r.status]||0)+1;
    if(!valid(r,index))bad++;
    return r.json;
  }));
  const elapsed=performance.now()-start;
  times.sort((a,b)=>a-b);
  const pct=p=>Math.ceil(times[Math.ceil(times.length*p)-1]);
  const record={name,n,open,peak,bad,p50:pct(.5),p95:pct(.95),p99:pct(.99),max:pct(1),
    perSecond:Math.round(n*1000/elapsed),codes};
  metrics.push(record);
  console.log('WZ_METRIC '+JSON.stringify(record));
  ensure(bad===0 && sent===n && (n<USERS || peak===USERS) && record.p95<=10000 && record.p99<=12000 && record.max<limit,
    name+' missed the correctness or latency target. See WZ_METRIC.');
  return replies;
}

try {
  for (const port of [4180,4181]) {
    child(process.execPath,['issuer/server.mjs'],{...config,PATH:process.env.PATH,
      WZ_ADMIN_TOKEN:admin,WZ_GATE_TOKEN:gate,WZ_PORT:String(port),WZ_POSTGRES_URL:database.href,
      WZ_ORIGIN:'https://guide.example.invalid',WZ_API_ORIGIN:'https://tickets.example.invalid'});
    await ready(port);
  }
  child('haproxy',['-db','-f','ops/queue.cfg'],{PATH:process.env.PATH});
  await ready(4190);
  const event=await post(false,'create',{school:'Example school',title:'Synthetic welcome',location:'Room A',
    date:'2030-09-06',timeZone:'America/Toronto',start:'09:00',end:'10:30',capacity:USERS,requestId:random()},admin);
  ensure(event.status===201 && event.json.event?.id,'Could not create the synthetic event');
  const id=event.json.event.id;
  const requests=Array.from({length:USERS},()=>({id,requestId:random()}));
  await fill();
  await wave('Event reads','event',requests.map(()=>({id})),null,r=>r.status===200 && r.json.event?.id===id && r.json.issued===0);
  const passes=await wave('Ticket claims','claim',requests,null,r=>r.status===201 && r.json.event?.id===id && /^[0-9a-f]{32}$/.test(r.json.code));
  ensure(new Set(passes.map(t=>t.code)).size===USERS,'Duplicate ticket numbers');
  const entries=passes.map(({code})=>({id,code}));
  await wave('Ticket retrieval','lookup',entries,null,(r,i)=>r.status===200 && r.json.code===entries[i].code && r.json.checkedAt===null);
  await wave('Lost response retries','claim',requests.slice(0,100),null,(r,i)=>r.status===201 && r.json.code===entries[i].code);
  await wave('Over capacity','claim',Array.from({length:100},()=>({id,requestId:random()})),null,r=>r.status===409 && /capacity/i.test(r.json.error));
  const admissions=await wave('Gate scans','checkin',entries,gate,r=>r.status===200 && r.json.already===false && Boolean(r.json.checkedAt) && r.json.event?.id===id);
  await wave('Repeat scans','checkin',entries.slice(0,100),gate,(r,i)=>r.status===200 && r.json.already===true && r.json.checkedAt===admissions[i].checkedAt);
  for (const port of [4180,4181]) {
    const result=await post(false,'event',{id},null,port);
    ensure(result.status===200 && result.json.issued===USERS && result.json.checked===USERS,'Ledger totals differ from admissions');
  }
  const replicas=(await stats()).filter(row=>row.pxname==='ticket_issuers' && ['first','second'].includes(row.svname));
  ensure(replicas.length===2 && replicas.every(s=>Number(s.hrsp_2xx)>1000),'Both issuer processes must serve the run');
  console.log('WZ_LEDGER '+JSON.stringify({issued:passes.length,checked:admissions.filter(a=>a.checkedAt && !a.already).length,unique:new Set(passes.map(t=>t.code)).size,replicas:replicas.length}));
} finally {
  for(const c of clients)c.destroy();
  for(const proc of targets.reverse())proc.kill('SIGTERM');
  if(summary)await appendFile(summary,[
    '### RallyRibbon · Admission benchmark',
    'One hosted Linux runner, two issuers, shared PostgreSQL and HAProxy. Warm local sockets, no live users or external traffic.',
    '| Wave | Requests | Open sockets | Peak outstanding | Errors | p50 ms | p95 ms | p99 ms | Slowest ms | Requests/s |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
    ...metrics.map(m=>'| '+[m.name,m.n,m.open,m.peak,m.bad,m.p50,m.p95,m.p99,m.max,m.perSecond].join(' | ')+' |'),
    'Expected 409 responses for excess claims count as successful rejections. Latency is measured from the release of the whole wave.',
    'This measures the ticket API. Internet, TLS, third-party Wallet delivery and physical device rendering are outside this benchmark.',''
  ].join('\n'));
}
