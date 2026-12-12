// The local desk is for one check-in device. Shared desks always talk to the
// same issuer, even if this device also has an offline guest list.
import { apiOrigin, guideURL } from './service.js';

const hex = /^[0-9a-f]{32}$/;
const random = () => [...crypto.getRandomValues(new Uint8Array(16))].map(n => n.toString(16).padStart(2, '0')).join('');
const root = new URL('.', location.href);
const secure = url => {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw Error('Use a trusted HTTPS address.');
  return parsed;
};
export const connected = Boolean(apiOrigin);
export function shareURL(fragment) {
  const url = guideURL ? secure(guideURL) : new URL(root);
  if (!guideURL && window.Capacitor?.isNativePlatform()) return '';
  if (!['https:', 'http:'].includes(url.protocol)) return '';
  url.hash = fragment;
  return url.href;
}
export function walletURL(target, platform) {
  const url = secure(target);
  if (platform === 'apple' ? url.origin !== secure(apiOrigin).origin :
    url.origin !== 'https://pay.google.com' || !url.pathname.startsWith('/gp/v/save/')) {
    throw Error('Unexpected Wallet provider address.');
  }
  return url.href;
}

export async function request(action, body = {}, token) {
  if (!connected) throw Error('This installation supports device tickets only.');
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 15000);
  try {
    const response = await fetch(secure(apiOrigin).origin + '/api/' + action, {
      method: 'POST', headers, body: JSON.stringify(body), credentials: 'omit',
      redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer', signal: abort.signal,
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || 'The issuer could not complete that request.');
    return result;
  } catch (err) {
    if (err.name === 'AbortError' || err instanceof TypeError || err instanceof SyntaxError)
      throw Error('No reply from the school. Check the connection and confirm the last action before retrying.');
    throw err;
  } finally { clearTimeout(timeout); }
}

export function eventFields(input, maxPlaces=2000) {
  const { id, school, title, date, start, end, timeZone, location, capacity } = input;
  for (const [text, size] of [[school,80],[title,100],[location,100],[timeZone,80]]) {
    if (typeof text !== 'string' || !text.trim() || text.length > size) throw Error('Check the school, title, location and time zone.');
  }
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0,10) !== date ||
      !time.test(start) || !time.test(end) || end <= start)
    throw Error('Use a valid date and finish later on the same day.');
  try { new Intl.DateTimeFormat('en', { timeZone }); } catch { throw Error('Use a time zone such as America/Toronto.'); }
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > maxPlaces) throw Error('Choose 1 to '+maxPlaces.toLocaleString()+' places.');
  if (id !== undefined && !hex.test(id)) throw Error('Invalid event ID.');
  return { ...(id ? {id} : {}), school, title, date, start, end, timeZone, location, capacity };
}

function database() {
  return new Promise((resolve,reject) => {
    const req = indexedDB.open('weekzer0-gate:' + root.pathname, 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if(!db.objectStoreNames.contains('events')) db.createObjectStore('events',{keyPath:'id'});
      if(!db.objectStoreNames.contains('passes')) db.createObjectStore('passes',{keyPath:'code'});
      if(!db.objectStoreNames.contains('requests')) db.createObjectStore('requests',{keyPath:'key'});
    };
    req.onsuccess = () => {
      req.result.onversionchange=()=>req.result.close();
      resolve(req.result);
    };
    req.onblocked = () => reject(Error('Close older copies of the app and try again.'));
    req.onerror = () => reject(Error('Device storage is unavailable. Allow storage to keep tickets.'));
  });
}

// Read, compare and write in one exclusive transaction, including across tabs.
// Report a successful admission only after the browser commits that transaction.
async function operation(table, key, edit) {
  const db = await database();
  try {
    return await new Promise((resolve,reject) => {
      const tx = db.transaction(table, edit ? 'readwrite' : 'readonly');
      const store = tx.objectStore(table);
      const req = key == null ? store.getAll() : store.get(key);
      let result;
      req.onsuccess = () => {
        try { result = edit ? edit(req.result, store) : req.result; }
        catch (err) { tx.abort(); reject(err); }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(Error('Unable to save. Check available storage and try again.'));
    });
  } finally { db.close(); }
}

const summary = ({event, entries}) => ({event,issued:Object.keys(entries).length,checked:Object.values(entries).filter(Boolean).length});
export async function localList() { return (await operation('events')).map(summary); }
export const localCreate = input => {
  const event = {...eventFields(input),id:random()};
  return operation('events',event.id,(_,store) => {
    const record = {id:event.id,event,entries:{}};
    store.add(record);
    return summary(record);
  });
};
export const issueLocal = id => operation('events',id,(record,store) => {
  if (!record) throw Error('Open the original event desk on the device that made it.');
  if (summary(record).issued >= record.event.capacity) throw Error('All passes are issued.');
  const code = random();
  record.entries[code] = null;
  store.put(record);
  return {event:record.event,code,local:true};
});
export const localCheck = (id,code) => operation('events',id,(record,store) => {
  if (!record || !hex.test(code) || !Object.hasOwn(record.entries,code))
    throw Error('Ticket doesn’t match this event. Check the school and date.');
  const already = Boolean(record.entries[code]);
  if (!already) {
    record.entries[code] = new Date().toISOString();
    store.put(record);
  }
  return {...summary(record),already,checkedAt:record.entries[code]};
});
export const deskLog = async id => {
  const record = await operation('events', id);
  if (!record) throw Error('Event unavailable on this device.');
  return Object.entries(record.entries).map(([code,checkedAt]) => ({event:record.event,code,local:true,checkedAt}));
};
export const deleteDesk = id => operation('events',id,(_,store) => store.delete(id));
export const myPasses = () => operation('passes');
export const storePass = pass => operation('passes',pass.code,(_,store) => store.put(pass));
export const forgetPass = code => operation('passes',code,(_,store) => store.delete(code));

// The printed/portable ticket includes one bearer code. The desk never trusts
// the displayed title or dates, only the code's membership in its own ledger.
export function encodeStub({event,code}) {
  const bytes = new TextEncoder().encode(JSON.stringify([eventFields(event), code]));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
export function decodeStub(value) {
  if (!value || value.length > 5000) throw Error('Incomplete pass link.');
  const bytes = Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')), c => c.charCodeAt(0));
  const [event,code] = JSON.parse(new TextDecoder().decode(bytes));
  if (!hex.test(code) || !hex.test(event?.id)) throw Error('Invalid pass link.');
  return {event:eventFields(event),code,local:true};
}


// A lost HTTP response must not cost a second seat. Keep the same random
// request key until the ticket is durably saved, including across tabs.
export const pendingClaim = id => operation('requests',apiOrigin+':'+id);
export async function claimSeat(id) {
  const key=apiOrigin+':'+id;
  const requestId=await operation('requests',key,(prior,store)=>{
    if(prior) return prior.requestId;
    const created=random();
    store.add({key,requestId:created});
    return created;
  });
  const pass=await request('claim',{id,requestId});
  try {
    await storePass(pass);
    await operation('requests',key,(_,store)=>store.delete(key));
    return {pass,saved:true};
  } catch { return {pass,saved:false}; }
}
export const requestKey = random;
