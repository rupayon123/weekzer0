import {element as h, icon, link} from './elements.js';
import {validateCampus, publicEdition, dateRange} from './model.js';

const folder='weekzer0:'+new URL('.',location.href).pathname+':library:';
const button=(label,fn)=>h('button',{class:'button outline',type:'button',onclick:fn},label);
const names={personal:'Private host',group:'Group',school:'High school',college:'College',university:'University'};

export async function openLibrary(defaultCampus) {
  let samples=[];
  if(defaultCampus.demo) {
    try {
      const response=await fetch('./editions.json',{cache:'no-cache'});
      const data=await response.json();
      if(Array.isArray(data)) samples=data.filter(item=>!validateCampus(item).length && item.demo && item.id!==defaultCampus.id);
    } catch { /* A build with only one guide can still open. */ }
  }
  const guides=new Map([defaultCampus,...samples].map(item=>['bundled:'+item.id,item]));
  const primary='bundled:'+defaultCampus.id;
  const recent=folder+'chosen:'+defaultCampus.id;
  let selected=primary;
  const mine=folder+'files:';
  try {
    for(const key of Object.keys(localStorage).filter(k=>k.startsWith(mine))) {
      try {
        const item=JSON.parse(localStorage.getItem(key));
        if(!validateCampus(item).length && key===mine+item.id) guides.set('file:'+item.id,item);
      } catch { /* Leave an unreadable file untouched. */ }
    }
    const previous=localStorage.getItem(recent);
    if(guides.has(previous)) selected=previous;
  } catch { /* Session-only selection still works. */ }
  const choose=key=>{
    selected=key;
    try {localStorage.setItem(recent,key);} catch { /* Still open this selection. */ }
    return guides.get(key);
  };
  function add(item) {
    const errors=validateCampus(item);
    if(errors.length) throw Error(errors[0]);
    item=publicEdition(item);
    const key='file:'+item.id;
    const prior=guides.get(key);
    if(prior && prior.school!==item.school) throw Error('Another host uses this ID. Give this guide a unique ID in Guide setup.');
    if(!confirm(prior?'Update '+item.welcome+' on this device? Existing bookmarks with matching event IDs will carry over.':
      'Save '+item.welcome+' to this device? Only use guide files that you trust.')) return;
    try {localStorage.setItem(mine+item.id,JSON.stringify(item));}
    catch { throw Error('Could not save the guide. Allow local storage or reduce the image sizes.'); }
    guides.set(key,item);
    return choose(key);
  }
  function page(open) {
    const list=h('div',{class:'school-list'});
    const status=h('p',{role:'status',tabindex:'-1'});
    for (const [key,item] of guides) {
      const stored=key.startsWith('file:');
      const mark=h('span',{class:'school-seal','aria-hidden':'true'},(item.format ? item.welcome : item.school).slice(0,1));
      mark.style.borderColor=item.accent;
      list.append(h('article',{class:'school-row'},mark,
        h('div',{},h('small',{},[names[item.kind],item.demo?'Sample':null,stored?'On device':null].filter(Boolean).join(' · ')),
          h('h2',{},item.format?item.welcome:item.school),h('p',{},(item.format?item.school+' · ':'')+item.edition+' · '+dateRange(item.startDate,item.endDate))),
        h('div',{class:'school-tools'},button(selected===key?'Current guide':'Open guide',()=>open(choose(key))),
          stored && button('Remove',()=>{
            if(!confirm('Remove '+item.welcome+' and its personal plan from this device? Tickets and editor drafts stay separate.')) return;
            try {
              localStorage.removeItem(mine+item.id);
              localStorage.removeItem('weekzer0:'+new URL('.',location.href).pathname+':file:'+item.id+':progress');
              guides.delete(key);
              open(choose(selected===key?primary:selected));
            } catch {status.textContent='Your browser prevented this change.';}
          }))));
    }
    const upload=h('input',{type:'file',accept:'.json,application/json'});
    upload.addEventListener('change',async()=>{
      const file=upload.files[0];
      if(!file)return;
      upload.disabled=true;
      try {
        if(file.size>5000000) throw Error('Choose a guide file under 5 MB.');
        const data=JSON.parse(await file.text());
        if(!upload.isConnected) return;
        const result=add(data);
        if(result) open(result);
      } catch(err){status.textContent=err instanceof SyntaxError?'Choose a valid guide JSON file.':err.message;status.focus();}
      finally {upload.value='';upload.disabled=false;}
    });
    const setup=link('#setup','Open guide editor',icon('arrow'));
    setup.className='button primary';
    return h('section',{},h('div',{class:'page-heading'},h('h1',{tabindex:'-1'},'Event guides'),
      h('p',{},'Switch between your events and examples. Each guide has its own plan and bookmarks.')),
      h('div',{class:'school-grid'},list,h('aside',{class:'map-panel school-aside'},
        h('h2',{},'Hosting something?'),link('#create','Plan an event',icon('arrow')),
        h('p',{},'For a longer festival, school year or orientation, open the full editor. Add your own colours, logo and photos.'),setup,
        h('label',{},'Open a guide file',upload),status,
        h('p',{class:'quiet'},'Your organizer can send an updated campus.json when a room changes. This copy stays on your device.'),
        link('#make','Create a project',icon('arrow')))));
  }
  return {add,page, samplesIncluded:defaultCampus.demo, get selected(){return guides.get(selected);},get custom(){return selected.startsWith('file:');},
    get examples(){return [...guides.values()];}};
}
