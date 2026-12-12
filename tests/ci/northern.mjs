import {chromium, webkit} from 'playwright';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {validateCampus,admissionFor} from '../../public/model.js';
import qrcode from '../../public/vendor/qrcode.js';

const site='http://127.0.0.1:4173/';
if (process.env.RUNNER_ENVIRONMENT!=='github-hosted') throw Error('Use the hosted suite.');
// Only the public fixture is captured. No ticket issuer or personal details on this page.
function evidence(label,bytes){
  const parts=bytes.toString('base64').match(/.{1,3600}/g);
  parts.forEach((line,i)=>console.log('RR_'+label+' '+i+' '+line));
}
for(const engine of [webkit,chromium]){
  const browser=await engine.launch();
  try{
    const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(12000);
    await context.route('**/*',r=>new URL(r.request().url()).origin===new URL(site).origin?r.continue():r.abort());
    await page.goto(site+'northern.html');
    const click=async name=>page.getByRole('button',{name,exact:true}).tap();
    const read=id=>page.locator('#'+id).innerText();
    assert.deepEqual(errors,[]);
    assert.match(await read('day'),/June 10, 2027/);
    const calendarReady=page.waitForEvent('download');
    await click('Save June 10 to calendar');
    const calendar=await readFile(await (await calendarReady).path(),'utf8');
    assert.match(calendar,/DTSTART;VALUE=DATE:20270610\r\nDTEND;VALUE=DATE:20270611/);
    assert.ok(!calendar.includes('LOCATION:'));
    await page.evaluate(()=>window.scrollTo(0,0));
    for(const width of [320,430,390]){
      await page.setViewportSize({width,height:844});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Cover width '+width);
    }
    if(engine===webkit)evidence('COVER',await page.screenshot({type:'jpeg',quality:83}));
    await context.setOffline(true);
    await click('Plan my night');
    await click('Save Cover shoot');
    assert.match(await read('saved'),/1 of 5/);
    await page.locator('#tasks input').first().check();
    await click('See sample pass');
    assert.equal(await page.locator('#matrix svg').count(),1);
    await click('Try check-in');
    const first=await read('gate-status');
    assert.ok(first.includes('1 admitted'));
    await click('Try duplicate');
    assert.equal(await read('gate-status'),first.replace('Practice check-in','Already admitted'));
    await click('Reset demo');
    assert.match(await read('gate-status'),/^0 admitted/);
    await click('Customize');
    await page.locator('#date').fill('2027-06-11');
    await page.locator('#place').fill('Fictional ballroom');
    await page.locator('#colour').selectOption('plum');
    await page.locator('#start').fill('17:30');
    await click('Preview cover');
    assert.equal(await read('venue'),'Fictional ballroom');
    assert.match(await read('hours'),/5:30/);
    await click('My night');
    assert.equal(await page.locator('#tasks input').first().isChecked(),true);
    assert.match(await read('saved'),/1 of 5/);
    await click('Customize');
    await page.locator('summary').tap();
    const downloading=page.waitForEvent('download');
    await click('Save sample guide');
    const file=await downloading;
    const guide=JSON.parse(await readFile(await file.path(),'utf8'));
    assert.deepEqual(validateCampus(guide),[]);
    assert.equal(guide.demo,true);
    assert.equal(guide.startDate,'2027-06-11');
    assert.equal(admissionFor(guide).start,'17:30');
    assert.equal(admissionFor(guide).location,'Fictional ballroom');
    assert.deepEqual(errors,[]);
    console.log(engine.name()+' phone layout, offline interactions, admission rehearsal and export passed.');
    await context.setOffline(false);
    await click('Cover');
    await page.locator('#reuse').tap();
    await page.waitForURL(site+'studio.html#vogue');
    await page.locator('.rr-proof.rr-fashion').waitFor();
    await context.setOffline(true);
    for(const width of [320,430,390]){
      await page.setViewportSize({width,height:844});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Studio width '+width);
    }
    assert.equal(await page.locator('.rr-formats button').count(),9);
    assert.equal(await page.getByRole('button',{name:'Vogue',exact:true}).getAttribute('aria-pressed'),'true');
    await click('Show all occasion options');
    await click('Custom');
    await click('Show less occasion options');
    await click('Edit details');
    await page.getByLabel('Event name',{exact:true}).fill('Student art show');
    await page.getByLabel('Host or group').fill('Studio Club');
    await page.getByLabel('Venue',{exact:true}).fill('Gallery');
    await page.getByLabel('Invitation message').fill('An evening of art. Bring a friend.');
    await page.getByLabel('Your activities').fill('Setup\nArt show\nCleanup');
    await click('Preview invitation');
    assert.equal(await page.locator('.rr-run li').count(),3);
    assert.equal(await page.locator('.rr-proof h2').textContent(),'Student art show');
    await page.locator('.rr-proof-art').evaluate(e=>e.decode());
    await page.evaluate(()=>window.scrollTo(0,0));
    if(engine===webkit)evidence('STUDIO',await page.screenshot({type:'jpeg',quality:82}));
    // Never invoke a system share sheet or transfer details outside the test context.
    await page.evaluate(()=>{
      Object.defineProperty(navigator,'share',{value:async item=>{window.mockShare=item.text;}});
    });
    await page.getByRole('button',{name:/^(Share|Copy) details$/}).tap();
    assert.match(await page.evaluate(()=>window.mockShare),/Studio Club[\s\S]*Art show[\s\S]*Cleanup/);
    await page.locator('.rr-art summary').tap();
    const logo=join(process.env.RUNNER_TEMP,'studio-'+engine.name()+'.png');
    await page.locator('header svg').screenshot({path:logo});
    // WebKit's network emulation can interrupt local file reads. During file
    // selection keep the browser's file backend available but reject every
    // network request. Use an actual file in the disposable runner directory.
    const blocked=[];
    const blockHTTP=route=>{blocked.push(route.request().resourceType());return route.abort('internetdisconnected');};
    const allHTTP=/^https?:/;
    await context.route(allHTTP,blockHTTP);
    if(engine===webkit)await context.setOffline(false);
    const invalid=join(process.env.RUNNER_TEMP,'bad-image.png');
    await writeFile(invalid,'not an image');
    const logoControl=page.getByLabel('Event logo');
    await logoControl.setInputFiles(invalid);
    await page.waitForFunction(()=>{const status=document.querySelector('.rr-upload [role=status]');return status.textContent.length>0&&!document.querySelector('.rr-upload input').disabled;});
    assert.equal(await page.locator('.rr-upload [role=status]').first().textContent(),'Choose a PNG, JPEG or WebP image.');
    await logoControl.setInputFiles(logo);
    await page.waitForFunction(()=>document.querySelector('.rr-upload [role=status]').textContent.length>0&&!document.querySelector('.rr-upload input').disabled);
    assert.equal(await page.locator('.rr-upload [role=status]').first().textContent(),'Image added on this device.');
    await page.locator('.rr-logotype').waitFor();
    await page.getByLabel('Cover photo').setInputFiles(logo);
    await page.locator('.rr-photo').waitFor();
    assert.deepEqual(blocked,[]);
    await context.setOffline(true);
    await context.unroute(allHTTP,blockHTTP);
    await click('Remove cover photo');
    await page.locator('.rr-photo').waitFor({state:'detached'});
    const savingGuide=page.waitForEvent('download');
    await click('Save guide file');
    const own=JSON.parse(await readFile(await (await savingGuide).path(),'utf8'));
    assert.deepEqual(validateCampus(own),[]);
    assert.equal(own.themeIdea,'Vogue');
    assert.equal(own.school,'Studio Club');
    assert.equal(own.format,'custom');
    assert.match(own.logo,/^data:image\//);
    assert.ok(!own.cover);
    assert.deepEqual(own.events.map(e=>e.title),['Setup','Art show','Cleanup']);
    const savingInvite=page.waitForEvent('download');
    await click('Save invitation');
    const invite=await readFile(await (await savingInvite).path(),'utf8');
    assert.match(invite,/Student art show/);
    assert.match(invite,/data:image\/svg\+xml/);
    assert.ok(invite.includes(own.logo));
    assert.doesNotMatch(invite,/<script|Northern Secondary/);
    await click('Show all theme options');
    await click('Deep sea');
    assert.equal(await page.locator('.rr-fashion').count(),0);
    await click('Show all occasion options');
    await click('Sports');
    await click('Custom');
    assert.equal(await page.locator('.rr-proof h2').textContent(),'Student art show');
    assert.deepEqual(errors,[]);
    console.log(engine.name()+' reusable theme, custom schedule, local artwork, offline exports and simulated share passed.');
    if(engine===chromium){
      await context.setOffline(false);
      await page.goto(site);
      await page.locator('.setup-link').click();
      const row=page.locator('.school-row').filter({hasText:'Northern Secondary School'});
      await row.getByRole('button',{name:'Open guide'}).click();
      await page.locator('.rr-concept a').waitFor();
      assert.equal(await page.locator('.hero h1').textContent(),'Vogue');
      await page.evaluate(async()=>{await navigator.serviceWorker.ready});
      await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
      await context.unroute('**/*');
      await context.setOffline(true);
      await page.locator('.rr-concept a').click();
      await page.waitForURL(site+'northern.html#from-guide');
      await click('My night');
      await page.locator('#slots li').first().waitFor();
      assert.equal(await page.locator('#slots li').count(),5);
      const response=await page.reload();
      assert.ok(response.fromServiceWorker(),'Offline Northern page must come from the installed worker');
      await page.locator('#return-guide a').click();
      await page.locator('.hero h1').waitFor();
      assert.equal(await page.locator('.hero h1').textContent(),'Vogue');
      assert.deepEqual(errors,[]);
      console.log('Installed guide opens Northern and reloads the standalone page offline.');
      // Public, commit-specific URL only. Encode and read back the QR locally.
      const url='https://raw.githack.com/'+process.env.GITHUB_REPOSITORY+'/'+process.env.GITHUB_SHA+'/public/northern.html';
      const matrix=qrcode(0,'M');matrix.addData(url);matrix.make();
      const count=matrix.getModuleCount();
      const dots=Array.from({length:count},(_,y)=>Array.from({length:count},(_,x)=>matrix.isDark(y,x)));
      await context.setOffline(false);
      await page.goto(site);
      const decoded=await page.evaluate(async dots=>{
        await import('/vendor/jsQR.js');
        const canvas=document.createElement('canvas');
        const n=(dots.length+8)*6;
        canvas.width=canvas.height=n;
        const ctx=canvas.getContext('2d');
        ctx.fillStyle='#fff';ctx.fillRect(0,0,n,n);ctx.fillStyle='#111';
        dots.forEach((row,y)=>row.forEach((on,x)=>{if(on)ctx.fillRect(24+6*x,24+6*y,6,6)}));
        canvas.id='preview-link';
        canvas.style='display:block;margin:auto';
        document.body.replaceChildren(canvas);
        return globalThis.jsQR(ctx.getImageData(0,0,n,n).data,n,n)?.data;
      },dots);
      assert.equal(decoded,url);
      evidence('LINK',await page.locator('#preview-link').screenshot());
      console.log('Preview QR round trip passed for '+url);
    }
  }finally{await browser.close();}
}
