import test from 'node:test';
import assert from 'node:assert/strict';
import { occasions, planOccasion } from '../public/occasion.js';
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

test('occasion validation requires an admission venue, an activity, one day and a public link',()=>{
  const guide=make(occasions[0]);
  for(const bad of [{venue:''},{events:[]},{endDate:'2027-06-19'},{entryLink:'http://example.invalid/'},{format:'unknown'}]) {
    assert.ok(validateCampus({...guide,...bad}).length);
  }
  const clean=publicEdition({...guide,guestNames:['synthetic'],staffKey:'synthetic'});
  assert.deepEqual(clean,guide);
});
