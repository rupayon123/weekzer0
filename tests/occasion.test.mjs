import test from 'node:test';
import assert from 'node:assert/strict';
import { occasions, colours, planOccasion } from '../public/occasion.js';
import { admissionFor, matchesAdmission, publicEdition, validateCampus } from '../public/model.js';

function make(template, changes={}) {
  return planOccasion(template,{
    ...template, timeZone:'America/Toronto', note:template.intro, sample:true,
    palette:template.theme, ...changes,
  },'demo-'+template.format);
}

for (const template of occasions) {
  test(template.label+' exports a continuous same-day programme with one admission',()=>{
    const item=make(template,{start:'16:07',end:'21:13'});
    const programme=publicEdition(item);
    assert.deepEqual(validateCampus(programme),[]);
    assert.equal(programme.events[0].start,'16:07');
    assert.equal(programme.events.at(-1).end,'21:13');
    for (const [i,slot] of programme.events.entries()) {
      assert.ok(slot.start<slot.end);
      if(i)assert.equal(slot.start,programme.events[i-1].end);
    }
    const pass=admissionFor(programme);
    assert.equal(pass.location,template.venue);
    assert.equal(pass.title,template.title);
    assert.equal(pass.start,'16:07');
    assert.equal(pass.end,'21:13');
    assert.equal(matchesAdmission(programme,{...pass,location:'Changed hall'}),false);
    assert.equal(matchesAdmission(programme,{...pass,id:'test'}),true);
    assert.equal(admissionFor({...programme,format:undefined}),null);
    assert.throws(()=>make(template,{start:'22:00',end:'01:00'}));
  });
}

test('a reusable theme and custom schedule work on every occasion',()=>{
  const palette=colours.findIndex(c=>c.title==='Vogue');
  for(const template of occasions){
    const guide=make(template,{palette,activities:'Open\n\nMiddle\r\nClose',start:'16:00',end:'19:00'});
    assert.equal(guide.themeIdea,'Vogue');
    assert.deepEqual(guide.events.map(e=>e.title),['Open','Middle','Close']);
    assert.deepEqual(guide.events.map(e=>e.start),['16:00','17:00','18:00']);
    assert.equal(guide.events.at(-1).end,'19:00');
    assert.throws(()=>make(template,{activities:'Activity\n'.repeat(25)}));
    assert.throws(()=>make(template,{activities:'a'.repeat(101)}));
  }
});

test('occasion validation requires an admission venue, an activity, one day and a public link',()=>{
  const guide=make(occasions[0]);
  for(const bad of [{venue:''},{events:[]},{endDate:'2027-06-19'},{entryLink:'http://example.invalid/'},{format:'unknown'}]) {
    assert.ok(validateCampus({...guide,...bad}).length);
  }
  const clean=publicEdition({...guide,guestNames:['synthetic'],staffKey:'synthetic'});
  assert.deepEqual(clean,guide);
});
