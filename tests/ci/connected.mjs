// Run the real guide and SQLite issuer behind a private HTTPS loopback origin.
// There is no public listener. A temporary certificate is trusted only inside
// these disposable Playwright contexts. Browser keys never go to screenshots.
import { chromium } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:https';
import { request } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import assert from 'node:assert/strict';

const dir = await mkdtemp(join(tmpdir(),'wz-browser-'));
const host='127.0.0.1';
const key=()=>randomBytes(24).toString('hex');
const admin=key(),gate=key();
let relay, browser, issuer;
try {
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost',
    '-keyout','key.pem','-out','cert.pem'],{cwd:dir,stdio:'ignore'});
  const origin='https://127.0.0.1:4443';
  relay=createServer({key:await readFile(join(dir,'key.pem')),cert:await readFile(join(dir,'cert.pem'))},(req,res)=>{
    if(req.url==='/service.js'){
      res.writeHead(200,{'Content-Type':'text/javascript'});
      return res.end('export const apiOrigin="'+origin+'"; export const guideURL="'+origin+'/";');
    }
    const upstream=request({host,port:req.url.startsWith('/api/')?4185:4173,method:req.method,
      path:req.url,headers:req.headers},incoming=>{res.writeHead(incoming.statusCode,incoming.headers);incoming.pipe(res);});
    upstream.on('error',()=>{res.writeHead(502);res.end();});
    req.pipe(upstream);
  });
  relay.listen(4443,host);
  await once(relay,'listening');
  issuer=spawn(process.execPath,['issuer/server.mjs'],{env:{
    WZ_DATABASE:join(dir,'test.sqlite'),WZ_PORT:'4185',WZ_ORIGIN:origin,WZ_API_ORIGIN:origin,
    WZ_ADMIN_TOKEN:admin,WZ_GATE_TOKEN:gate,
  },stdio:['ignore','pipe','ignore']});
  await once(issuer.stdout,'data',{signal:AbortSignal.timeout(12000)});
  browser=await chromium.launch();
  const newPage=async()=>{
    const context=await browser.newContext({ignoreHTTPSErrors:true,serviceWorkers:'block'});
    context.setDefaultTimeout(12000);
    await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    return context.newPage();
  };
  const button=(p,name)=>p.getByRole('button',{name,exact:true});
  const staff=async secret=>{
    const p=await newPage();
    await p.goto(origin+'/#desk');
    await p.locator('input[type=password]').evaluate((input,token)=>{input.value=token;},secret);
    await button(p,'Connect shared desk').click();
    await button(p,'Disconnect shared desk').waitFor();
    return p;
  };
  const hostPage=await staff(admin);
  await hostPage.getByLabel('Event name',{exact:true}).fill('Club demo');
  await hostPage.getByLabel('Meeting point',{exact:true}).fill('Sample hall');
  await hostPage.getByLabel('Number of places').fill('1');
  await button(hostPage,'Create shared event').click();
  await hostPage.locator('summary').filter({hasText:'Share the registration link'}).click();
  const url=await hostPage.getByLabel('Event link',{exact:true}).inputValue();
  assert.ok(url.startsWith(origin+'/#join/'));
  const student=await newPage();
  await student.goto(url);
  await button(student,'Get my ticket').click();
  const code=await student.locator('.admit-one canvas').evaluate(async canvas=>{
    await import('/vendor/jsQR.js');
    const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height);
    const qr=globalThis.jsQR(pixels.data,pixels.width,pixels.height)?.data;
    const printed=document.querySelector('.admit-one code').textContent.replaceAll(' ','');
    return qr==='WZ1:'+printed ? qr : null;
  });
  assert.ok(code && /^WZ1:[a-f0-9]{32}$/.test(code),'QR image does not match the printed code');
  const other=await newPage();
  await other.goto(url);
  await other.getByText('This event is full.',{exact:true}).waitFor();
  const door=await staff(gate);
  assert.equal(await button(door,'Create shared event').count(),0);
  await button(door,'Open check-in').click();
  for(const [page,state] of [[door,'success'],[hostPage,'duplicate']]){
    const input=page.getByLabel('Ticket code',{exact:true});
    await input.evaluate((field,value)=>{field.value=value;},code);
    await input.press('Enter');
    await page.locator('.scan-result[data-state="'+state+'"]').waitFor();
  }
  await button(student,'Refresh ticket').click();
  await student.locator('.admit-one header').getByText('Checked in',{exact:true}).waitFor();
  console.log('Registration, capacity, QR decoding and two staff roles reconciled.');
} finally {
  await browser?.close();
  if(issuer && issuer.exitCode===null)issuer.kill();
  relay?.closeAllConnections();
  relay?.close();
  await rm(dir,{recursive:true,force:true});
}
