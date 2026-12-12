import { element as h, icon, link } from './elements.js';
import { timeLabel, dateLabel, matchesAdmission } from './model.js';
import { checkInPanel } from './scan.js';
import qrcode from './vendor/qrcode.js';
import {
  connected, request, pendingClaim, claimSeat, requestKey, localList, localCreate, localCheck, deskLog, issueLocal, deleteDesk,
  myPasses, storePass, forgetPass, eventFields, shareURL, walletURL, encodeStub, decodeStub,
} from './desk.js';

const stamp = event => dateLabel(event.date,{ weekday:'short', month:'short', day:'numeric', year:'numeric' }) +
  ' · ' + timeLabel(event.start) + ' – ' + timeLabel(event.end) + ' · ' + event.timeZone;
function qr(value, label) {
  const matrix = qrcode(0,'M');
  matrix.addData(value);
  matrix.make();
  const width = matrix.getModuleCount();
  const scale = 8;
  const canvas = h('canvas',{width:(width+8)*scale,height:(width+8)*scale,role:'img','aria-label':label});
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle = '#000';
  for (let row=0; row<width; row++) for (let col=0; col<width; col++) {
    if (matrix.isDark(row,col)) ctx.fillRect((col+4)*scale,(row+4)*scale,scale,scale);
  }
  return canvas;
}

export function ticketView({campus,native,seed,addToPlan,clash,draftListing}) {
  const root = h('section',{class:'box-office'});
  const content = h('div',{class:'pass-content'});
  const notice = h('p',{role:'status',tabindex:'-1',class:'pass-notice'});
  const nav = h('div',{class:'pass-tabs','aria-label':'Ticket tools',role:'group'});
  const heading = h('h1',{tabindex:'-1'},'Tickets');
  const toolbar = h('div',{class:'pass-heading'},heading,nav);
  root.append(toolbar,notice,content);
  let token = '';
  let published = false;
  let canCreate = true;
  let availablePlaces=2000;
  let formSignature, formKey;
  const conflictNotice = event => {
    const issue = clash(event);
    return issue && h('div',{class:'clash-note'},h('strong',{},'Plan reminder'),h('p',{},issue),link('#saved','View My plan'));
  };
  let scanner;
  let generation = 0;
  let pending = false;
  const show = (title,...children) => {
    generation++;
    scanner?.dispose();
    scanner = null;
    heading.textContent = title;
    notice.textContent = '';
    content.replaceChildren(...children.filter(Boolean));
    if (root.isConnected) { heading.focus({preventScroll:true}); window.scrollTo(0,0); }
  };
  const message = text => { notice.textContent = text; notice.focus(); };
  const run = async fn => {
    if (pending) return;
    pending = true;
    root.setAttribute('aria-busy','true');
    const active = generation;
    try { await fn(); } catch (err) { if (active === generation) message(err.message || 'Could not finish this action.'); }
    finally { pending = false; root.removeAttribute('aria-busy'); }
  };
  const button = (title,fn,primary=false) => h('button',{type:'button',class:'button '+(primary?'primary':'outline'),onclick:()=>run(fn)},title);
  const actions = (...items) => h('div',{class:'pass-actions'},...items);
  const area = (...items) => h('section',{class:'pass-area'},...items);
  const small = text => h('p',{class:'quiet'},text);
  const copy = (value,label='Copy link') => button(label,async () => {
    if (!navigator.clipboard?.writeText) return message('Select the text and copy it manually.');
    await navigator.clipboard.writeText(value);
    message('Copied. Share a ticket only with its intended holder.');
  });
  const info = e => h('div',{class:'event-summary'},h('small',{},e.school),h('h2',{},e.title),
    h('p',{},icon('calendar'),stamp(e)),h('p',{},icon('pin'),e.location));
  const counts = ({event,issued,checked}) => h('div',{class:'door-count'},
    h('strong',{},checked+' admitted'),h('span',{},issued+' issued · '+event.capacity+' places'),
    h('progress',{value:checked,max:event.capacity,'aria-label':'Places checked in'}));

  function showPass(pass, mode='holder') {
    const {event,code,local,checkedAt} = pass;
    const forDesk = mode==='desk';
    const uri = forDesk ? (shareURL('stub/'+encodeStub(pass)) || '#stub/'+encodeStub(pass)) : '';
    const card = h('article',{class:'admit-one'},h('header',{},h('span',{},local?'Device ticket':'Event ticket'),
      h('span',{},checkedAt?'Checked in':'Admit one')),info(event),
      h('div',{class:'perforation'},qr('WZ1:'+code,'Entry QR code. The same ticket number is printed below.'),
        h('code',{},code.replace(/.{4}(?=.)/g,' ')),h('small',{},'Show at the entrance · One use')));
    const extras = area(h('h2',{},forDesk?'Give this pass to one person':'Keep your ticket'),!forDesk && conflictNotice(event),
      small(forDesk?'Send the private link or save a picture of the ticket. Only the first scan admits the holder.':
        'A copy or screenshot works at the door. Keep the number private. The desk confirms admission.'),
      actions(forDesk ? button('Back to desk',()=>openDesk(event.id,true),true)
        : button('Save on this device',async()=>{await storePass(pass);message('Saved in My tickets on this device.');},true),
        !forDesk && button(matchesAdmission(campus,event)?'Save full schedule':'Add to My plan',()=>{addToPlan(event); message('Added to My plan in '+campus.school+'.');}),
        !native && button('Print pass',()=>window.print()),copy(code,'Copy number')));
    if (forDesk && uri) extras.append(h('label',{},uri.startsWith('#')?'Private pass to paste in My tickets':'Private ticket link',h('input',{type:'text',readonly:'',value:uri,onfocus:e=>e.target.select()})),copy(uri,'Copy private pass'));
    if (local) extras.append(small('This ticket is verified by its original device desk. Wallet passes require a connected issuer.'));
    else {
      extras.append(button('Refresh ticket',async()=>{const fresh=await request('lookup',{code});await storePass(fresh);showPass(fresh);}));
      const delivery = h('div',{class:'wallet-delivery','aria-live':'polite'});
      const wallet = (platform,title) => button(title, async()=>{
        const {url} = await request('wallet',{code,platform});
        const anchor=link(walletURL(url,platform),title,icon('arrow-up'));
        anchor.className='button primary';
        delivery.replaceChildren(small('Your signed pass is ready. Open it on the phone that will use it.'),anchor);
        anchor.focus();
      });
      if (!pass.apple && !pass.google) extras.append(small('Your organizer has not enabled Wallet for this pass. The QR code is ready to use.'));
      extras.append(actions(pass.apple && wallet('apple','Add to Apple Wallet'),pass.google && wallet('google','Add to Google Wallet')),delivery);
    }
    if (!forDesk) extras.append(button('Remove saved copy',async()=>{
      if (!confirm('Remove this copy from My tickets? Keep the ticket number if you need it again.')) return;
      await forgetPass(code); await personal();
    }));
    show('Your pass',h('div',{class:'pass-pair'},card,extras));
  }

  async function personal() {
    const passes = await myPasses();
    const list = area(h('h2',{},'On this device'),small('Only store tickets here if this is your personal device.'));
    if (!passes.length) list.append(small('No tickets saved yet. Open a private pass link or get a ticket from your organizer.'));
    for (const pass of passes) list.append(h('div',{class:'pass-row'},info(pass.event),
      button('View • '+pass.code.slice(-4),()=>showPass(pass))));
    const code = h('input',{type:'text',autocomplete:'off',spellcheck:'false',maxlength:5200});
    const load = async()=>{
      const value=code.value.trim();
      if(value.includes('#')) {
        const fragment=value.slice(value.indexOf('#')+1);
        if(/^stub\/[a-zA-Z0-9_-]{1,5000}$/.test(fragment)) return showPass(decodeStub(fragment.slice(5)));
        if(/^join\/[0-9a-f]{32}$/.test(fragment)) return invite(fragment.slice(5));
        if(/^pass\/[0-9a-f]{32}$/.test(fragment)) return showPass(await request('lookup',{code:fragment.slice(5)}));
        throw Error('Enter the full link from your organizer.');
      }
      if(!connected) throw Error('Paste a private device ticket link. Number lookup requires a connected issuer.');
      const number=value.toLowerCase().replace(/^wz1:/,'').replace(/[\s-]/g,'');
      if (!/^[a-f0-9]{32}$/.test(number)) throw Error('Enter an invitation link or all 32 characters of your ticket number.');
      showPass(await request('lookup',{code:number}));
    };
    const find = area(h('h2',{},'Have an invite?'),
      small('Open the event link from your organizer to get a pass. A check-in QR code is for the door.'),
      h('label',{},connected?'Invitation, private pass link or ticket number':'Private pass link',code),
      button('Open ticket or invite',load),button('Create an event',()=>organizer(),true));
    show('My tickets',h('div',{class:'pass-pair'},list,find));
  }

  async function invite(id) {
    const entry = await request('event',{id});
    const {event,issued} = entry;
    const prior = (await myPasses().catch(()=>[])).find(p=>!p.local && p.event.id===id);
    const unfinished=await pendingClaim(id).catch(()=>null);
    show('Event invitation',area(info(event),conflictNotice(event),small((event.capacity-issued)+' places left. Only request one ticket. Your code will be saved on this device.'),
      prior ? button('Open my ticket',()=>showPass(prior),true) : unfinished || issued < event.capacity ?
      button(unfinished?'Recover my ticket':'Get my ticket',async()=>{
        const {pass,saved}=await claimSeat(id);
        showPass(pass);
        if(!saved) message('Storage unavailable. Save a picture of this ticket before leaving.');
      },true) : h('strong',{},'This event is full.')));
  }

  function createForm(events) {
    const form = h('form',{class:'pass-area'});
    const controls = {};
    const add = (key,title,type,value,limits={}) => {
      const field=h('input',{type,required:'',...limits});
      field.value=value;
      controls[key]=field;
      return h('label',{},title,field);
    };
    const event = seed || {};
    const maximum=availablePlaces;
    form.append(h('h2',{},seed && matchesAdmission(campus,{...seed,school:campus.school,timeZone:campus.timeZone})?'Whole-event admission':'Create an event'),
      small('Use public event details. Leave guest names, IDs and contact information out.'),
      add('school','Host or group','text',campus.school,{maxlength:80}),
      add('title','Event name','text',event.title||'',{maxlength:100}),
      add('location','Meeting point','text',event.location||'',{maxlength:100}),
      h('div',{class:'event-fields'},add('date','Date','date',event.date||campus.startDate),
        add('start','Start','time',event.start||'09:00'),add('end','End','time',event.end||'10:00')),
      add('timeZone','Local time zone','text',campus.timeZone,{maxlength:80}),
      add('capacity','Number of places','number','50',{min:1,max:maximum,step:1}),
      small('Limit for this desk · '+maximum.toLocaleString()+' tickets'),
      small('The pass keeps this date and venue. If plans change, tell attendees directly.'),
      h('button',{type:'submit',class:'button primary'},published?'Create shared event':'Create device event'));
    form.addEventListener('submit',e=>{
      e.preventDefault();
      run(async()=>{
        const values=Object.fromEntries(Object.entries(controls).map(([k,v])=>[k,v.value.trim()]));
        const input=eventFields({...values,capacity:Number(values.capacity)},maximum);
        const normalize=value=>value.toLowerCase().replace(/\s+/g,' ').trim();
        const conflict=events.map(item=>item.event).find(other=>other.date===input.date &&
          other.timeZone===input.timeZone && normalize(other.location)===normalize(input.location) &&
          other.start<input.end && input.start<other.end);
        if(conflict && !confirm('This room overlaps with '+conflict.title+' at '+timeLabel(conflict.start)+'. Create another desk here?'))return;
        const signature=JSON.stringify(input);
        if(formSignature!==signature) {formSignature=signature;formKey=requestKey();}
        const result=published?await request('create',{...input,requestId:formKey},token):await localCreate(input);
        formSignature=undefined;
        seed=null;
        await openDesk(result.event.id,!published);
      });
    });
    return form;
  }

  async function organizer(loaded) {
    const response=published?(loaded ?? await request('list',{},token)):null;
    canCreate=!published || (response.canCreate!==false && response.role!=='gate');
    availablePlaces=published ? (response.maxCapacity || 50000) : 2000;
    const events=published?response.events:await localList();
    const desks=area(h('h2',{},published?'Shared desks':'This device'),
      small(published?'All connected staff see the same admissions. The staff key stays in memory until you leave Tickets.':
        'This device holds the guest list. Issue and check tickets here, even offline. Anyone with this device profile can access its desks.'));
    if (published) desks.append(button('Disconnect shared desk',()=>{token='';published=false;return organizer();}));
    else if (connected) {
      const access=h('input',{type:'password',autocomplete:'off',maxlength:512});
      desks.append(h('label',{},'Organizer or door key',access),button('Connect shared desk',async()=>{
        const key=access.value.trim();
        if (!key) throw Error('Enter the key from your organizer.');
        access.value='';
        const response=await request('list',{},key);
        if(!root.isConnected) return;
        token=key;published=true;return organizer(response);
      }));
    } else desks.append(small('Shared check-in and Wallet signing require a connected issuer.'));
    if (!events.length) desks.append(small(canCreate?'Create an event to open your first desk.':'Your organizer has not created any events yet.'));
    for (const record of events) desks.append(h('section',{class:'desk-row'},info(record.event),counts(record),
      button('Open check-in',()=>openDesk(record.event.id,!published),true)));
    show('Event desk',canCreate?h('div',{class:'pass-pair'},createForm(events),desks):desks);
  }

  async function openDesk(id,local) {
    const entry=local?(await localList()).find(r=>r.event.id===id):await request('event',{id});
    if (!entry) throw Error('This desk is unavailable.');
    const {event}=entry;
    const capacity=counts(entry);
    const countBox=h('div',{},capacity);
    const distribution=area(info(event),countBox);
    const inviteURL=local?'':shareURL('join/'+id);
    if (local) {
      distribution.append(small('Issue a separate pass for each guest. Check them all on this device.'),
        actions(entry.issued<event.capacity && button('Issue one ticket',async()=>showPass(await issueLocal(id),'desk'),true),
          button('Issued tickets',async()=>{
            const log=await deskLog(id);
            const list=area(button('Return to check-in',()=>openDesk(id,true)),small('Keep these numbers private. Reopen a ticket to hand it to its original holder.'));
            for (const pass of log) list.append(h('div',{class:'pass-row'},h('code',{},'•••• '+pass.code.slice(-6)),
              pass.checkedAt?h('span',{},'Admitted '+new Date(pass.checkedAt).toLocaleString()): button('View pass',()=>showPass(pass,'desk'))));
            show('Issued tickets',list);
          })));
    } else if (inviteURL) {
      distribution.append(h('details',{},h('summary',{},'Share the registration link'),
        small('Anyone with this link can request tickets until the event fills.'),
        qr(inviteURL,'Registration link for this event'),h('input',{'aria-label':'Event link',value:inviteURL,readonly:'',onfocus:e=>e.target.select()}),copy(inviteURL)));
    } else distribution.append(small('Set the public website address before sharing invites from the app.'));
    if(canCreate && (!campus.format || !local && matchesAdmission(campus,event))) distribution.append(button('Add to guide draft',()=>draftListing(event,
      !local && inviteURL.startsWith('https://') ? inviteURL : undefined)));
    distribution.append(actions(button('Refresh totals',()=>openDesk(id,local)),button('All desks',organizer)));
    if (local) distribution.append(button('Delete local desk',async()=>{
      if (!confirm('Permanently delete this event and its admission records? All of its tickets will stop working.')) return;
      await deleteDesk(id);return organizer();
    }));
    if(!root.isConnected)return;
    const panel=checkInPanel({onCode:async code=>{
      const result=local?await localCheck(id,code):await request('checkin',{id,code},token);
      countBox.replaceChildren(counts(result));
      return result;
    }});
    show('Check-in',h('div',{class:'pass-pair'},distribution,area(panel.node)));
    scanner=panel;
  }
  nav.append(button('My tickets',()=>{token='';published=false;return personal();}),button('Event desk',organizer));
  const clearKey=()=>{
    if(!token)return;
    token='';published=false;scanner?.dispose();scanner=null;
    show('Event desk',area(small('Shared desk disconnected. Reconnect with a staff key to continue.'),button('Open desks',()=>organizer())));
  };
  window.addEventListener('pagehide',clearKey);
  const [route,value] = location.hash.slice(1).split('/');
  if (['stub','pass'].includes(route)) history.replaceState(null,'','#tickets');
  const start = async()=>{
    if (route==='stub') {try{return showPass(decodeStub(value));}catch{throw Error('This pass link is incomplete. Ask the organizer for another copy.');}}
    if (route==='pass' && /^[0-9a-f]{32}$/.test(value)) return showPass(await request('lookup',{code:value}));
    if (route==='join' && /^[0-9a-f]{32}$/.test(value)) return invite(value);
    return seed || route==='desk'?organizer():personal();
  };
  content.append(small('Opening tickets…'));
  queueMicrotask(()=>run(async()=>{ try { await start(); } catch (err) {content.replaceChildren();throw err;} }));
  return {node:root,dispose:()=>{generation++;token='';window.removeEventListener('pagehide',clearKey);scanner?.dispose();}};
}
