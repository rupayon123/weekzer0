import {element as h, icon} from './elements.js';
import {eventRevision,timeLabel,dateLabel,orderedEvents} from './model.js';

const control=(label,run,cls='button outline')=>h('button',{type:'button',class:cls,onclick:run},label);
export function planState(stored,campus) {
  const known=new Set(campus.events.map(item=>item.id));
  return {
    saved:new Set(Array.isArray(stored?.saved)?stored.saved.filter(id=>known.has(id)):[]),
    done:new Set(Array.isArray(stored?.done)?stored.done:[]),
    seen:new Map(Array.isArray(stored?.seen)?stored.seen.filter(entry=>Array.isArray(entry) && known.has(entry[0])):[]),
    own:Array.isArray(stored?.own)?stored.own.filter(validTask).slice(0,150):[],
  };
}
function validTask(item) {
  return item && typeof item.id==='string' && item.id.startsWith('personal:') &&
    ['title','location','date','start','end'].every(k=>typeof item[k]==='string' && item[k].trim()) &&
    /^\d{4}-\d\d-\d\d$/.test(item.date) && Number.isFinite(Date.parse(item.date)) &&
    [item.start,item.end].every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) && item.start<item.end;
}

export function changed(e) { return Boolean(e.previousLocation || e.changeNote); }
export function movement(event) {
  return h('div',{class:'move-facts'},h('strong',{},event.previousLocation?'Venue changed':'Event update'),
    event.previousLocation && h('p',{},h('s',{},event.previousLocation),' → ',h('b',{},event.location)),
    event.changeNote && h('p',{},event.changeNote));
}
export function changes(campus,state,persist,open,onlySaved=false) {
  const items=orderedEvents(campus.events).filter(event=>changed(event) && (!onlySaved || state.saved.has(event.id)) &&
    state.seen.get(event.id)!==eventRevision(event));
  if(!items.length)return null;
  const wrap=h('section',{class:'school-updates','aria-label':'Schedule updates'});
  for (const event of items) {
    const row=h('article',{class:'update-item'},icon('speaker'),
      h('div',{},h('strong',{},event.title+' · '+dateLabel(event.date,{month:'short',day:'numeric'})+' · '+timeLabel(event.start)),movement(event)),
      h('div',{class:'school-tools'},control('Details',e=>open(event,e.currentTarget)),
        control('Got it',()=>{
          state.seen.set(event.id,eventRevision(event)); persist();
          row.remove();
          if(wrap.childElementCount) wrap.querySelector('button')?.focus();
          else {wrap.remove();document.querySelector('main h1')?.focus();}
        })));
    wrap.append(row);
  }
  return wrap;
}

export function taskForm(campus,state,save,edit) {
  const fields={};
  const input=(name,title,type,value='')=>{
    const field=h('input',{type,required:'',maxlength:100,autocomplete:'off'});
    field.value=edit?.[name]??value;
    fields[name]=field;
    return h('label',{},title,field);
  };
  const message=h('p',{role:'status'});
  const form=h('form',{class:'personal-form'},input('title','Class or activity','text'),input('location','Room or meeting point','text'),
    input('date','Day','date',campus.startDate),input('start','Starts','time','09:00'),input('end','Ends','time','10:00'),
    h('button',{type:'submit',class:'button primary'},edit?'Save changes':'Add to plan'),message);
  form.addEventListener('submit',e=>{
    e.preventDefault();
    const task={id:edit?.id??'personal:'+crypto.randomUUID(),category:'Personal',
      ...Object.fromEntries(Object.entries(fields).map(([key,value])=>[key,value.value.trim()]))};
    if(!validTask(task)) {message.textContent='Enter an activity, room and an end time after the start.';return;}
    if(!edit && state.own.length>=150) {message.textContent='Remove an activity before adding more.';return;}
    save(task);
  });
  return form;
}
