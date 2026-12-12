import { imageTypes, images, resizeImage } from './artwork.js';
import { element as h } from './elements.js';
import { dateLabel, timeLabel, validateCampus } from './model.js';

export const occasions = [
  {
    "format": "prom",
    "kind": "school",
    "label": "Prom",
    "title": "Midnight Bloom",
    "host": "Juniper High School",
    "venue": "Orchid Hall",
    "date": "2027-06-18",
    "start": "18:00",
    "end": "23:00",
    "intro": "Meet by the photo arch, find your table and dance until the last song. One ticket covers the evening.",
    "theme": 0,
    "items": [
      [
        "Doors & portraits",
        "Arrival",
        "Have your ticket ready. Meet your friends by the photo arch.",
        0
      ],
      [
        "Dinner",
        "Food",
        "Find your table and ask the catering team about ingredients before choosing a meal.",
        60
      ],
      [
        "Class photo",
        "Photos",
        "Meet at the front of the dance floor. You can skip the photo.",
        135
      ],
      [
        "Dance floor opens",
        "Music",
        "Join the DJ or take a break in the lounge.",
        150
      ],
      [
        "Last dance & pickup",
        "Departure",
        "Collect your belongings and meet your ride at the main entrance.",
        285
      ]
    ],
    "tasks": [
      "Save your ticket on your own phone",
      "Check the dress code and guest rules",
      "Confirm your ride and pickup spot"
    ]
  },
  {
    "format": "graduation",
    "kind": "school",
    "label": "Graduation",
    "title": "Caps in the Air",
    "host": "Juniper High School",
    "venue": "Civic Auditorium",
    "date": "2027-06-25",
    "start": "14:00",
    "end": "16:30",
    "intro": "Find your seat, celebrate the graduating class and stay for photos after the ceremony.",
    "theme": 3,
    "items": [
      [
        "Doors open",
        "Arrival",
        "Check your ticket and find your seat.",
        0
      ],
      [
        "Procession",
        "Ceremony",
        "Please keep the aisles open.",
        30
      ],
      [
        "Presentation of diplomas",
        "Ceremony",
        "Celebrate the graduating class.",
        45
      ],
      [
        "Family photos",
        "Photos",
        "Meet by the front steps for photos.",
        120
      ]
    ],
    "tasks": [
      "Keep your guest ticket handy",
      "Check accessible seating options",
      "Pick a meeting point for after the ceremony"
    ]
  },
  {
    "format": "party",
    "kind": "personal",
    "label": "Party",
    "title": "Disco Picnic",
    "host": "The Friday Club",
    "venue": "Meadow Pavilion",
    "date": "2027-07-10",
    "start": "16:00",
    "end": "20:00",
    "intro": "A picnic with a little disco. Bring a blanket and a song for the playlist.",
    "theme": 1,
    "items": [
      [
        "Welcome picnic",
        "Arrival",
        "Pick a picnic spot and say hello.",
        0
      ],
      [
        "Games on the lawn",
        "Games",
        "Join a team or cheer from the sidelines.",
        45
      ],
      [
        "Cake & music",
        "Social",
        "Meet by the picnic tables.",
        120
      ],
      [
        "Sunset dance",
        "Music",
        "Pick a last song for the playlist.",
        165
      ]
    ],
    "tasks": [
      "Check the weather",
      "Bring a picnic blanket",
      "Plan the trip home"
    ]
  },
  {
    "format": "community",
    "kind": "group",
    "label": "Community",
    "title": "Makers in the Park",
    "host": "Neighbourhood Arts Club",
    "venue": "Elm Park Pavilion",
    "date": "2027-08-07",
    "start": "11:00",
    "end": "15:00",
    "intro": "Visit the makers’ tables, learn something new and catch a set by a local band.",
    "theme": 2,
    "items": [
      [
        "Market opens",
        "Arrival",
        "Stop by the welcome table for a map.",
        0
      ],
      [
        "Print workshop",
        "Workshop",
        "Make a print with a local artist.",
        60
      ],
      [
        "Outdoor concert",
        "Music",
        "Find a spot for the afternoon set.",
        150
      ],
      [
        "Community showcase",
        "Social",
        "See what everyone made and meet the organizers.",
        210
      ]
    ],
    "tasks": [
      "Check the weather plan",
      "Bring a water bottle",
      "Check the route to the pavilion"
    ]
  },
  {
    "format": "wedding",
    "kind": "personal",
    "label": "Wedding",
    "title": "Our Garden Wedding",
    "host": "The wedding party",
    "venue": "Willow House",
    "date": "2027-08-14",
    "start": "15:00",
    "end": "22:00",
    "intro": "Join us for a garden ceremony, followed by dinner and dancing.",
    "theme": 1,
    "items": [
      [
        "Guests arrive",
        "Arrival",
        "Find a seat for the ceremony.",
        0
      ],
      [
        "Garden ceremony",
        "Ceremony",
        "Please put phones away for the ceremony.",
        30
      ],
      [
        "Portraits & refreshments",
        "Photos",
        "Meet by the garden doors.",
        75
      ],
      [
        "Dinner & toasts",
        "Dinner",
        "Join us at the reception tables.",
        150
      ],
      [
        "Dancing",
        "Music",
        "Celebrate on the dance floor.",
        270
      ]
    ],
    "tasks": [
      "Confirm your RSVP with the hosts",
      "Check the dress code",
      "Arrange your trip home"
    ]
  },
  {
    "format": "meetup",
    "kind": "group",
    "label": "Meetup",
    "title": "Show & Tell",
    "host": "Open Studio Club",
    "venue": "Studio Nine",
    "date": "2027-04-15",
    "start": "18:00",
    "end": "20:00",
    "intro": "Bring a work in progress, see a few demos and meet your next collaborator.",
    "theme": 3,
    "items": [
      [
        "Say hello",
        "Arrival",
        "Meet the hosts at the entrance.",
        0
      ],
      [
        "Lightning demos",
        "Talks",
        "Hear a few short project updates.",
        20
      ],
      [
        "Open tables",
        "Social",
        "Meet other makers and swap ideas.",
        80
      ]
    ],
    "tasks": [
      "Check the location",
      "Prepare a demo if presenting",
      "Save your ticket if required"
    ]
  },
  {
    "format": "sport",
    "kind": "group",
    "label": "Sports",
    "title": "Friday Night Finals",
    "host": "Hillside Athletics",
    "venue": "West Gym",
    "date": "2027-05-07",
    "start": "17:00",
    "end": "20:00",
    "intro": "Wear team colours and join the school community for the final game.",
    "theme": 3,
    "items": [
      [
        "Doors open",
        "Arrival",
        "Find the entrance and your section.",
        0
      ],
      [
        "Warm-up",
        "Sport",
        "Cheer from the stands.",
        20
      ],
      [
        "Game time",
        "Sport",
        "Meet in the main gym.",
        45
      ],
      [
        "Team awards",
        "Celebration",
        "Stay for the season awards.",
        155
      ]
    ],
    "tasks": [
      "Check spectator entry rules",
      "Bring a water bottle",
      "Plan your ride home"
    ]
  },
  {
    "format": "fundraiser",
    "kind": "group",
    "label": "Fundraiser",
    "title": "Spring Benefit",
    "host": "Campus Volunteer Club",
    "venue": "Assembly Hall",
    "date": "2027-05-14",
    "start": "15:30",
    "end": "18:00",
    "intro": "Stop by for student performances and meet the volunteers behind our spring project.",
    "theme": 2,
    "items": [
      [
        "Welcome table",
        "Arrival",
        "Pick up the programme.",
        0
      ],
      [
        "Student showcase",
        "Performance",
        "Enjoy a short set by the student performers.",
        30
      ],
      [
        "Meet the volunteers",
        "Social",
        "Ask the host about the project and approved ways to contribute.",
        105
      ]
    ],
    "tasks": [
      "Check the programme",
      "Bring a reusable bag",
      "Confirm the organizer’s approved donation method"
    ]
  },
  {
    "format": "custom",
    "kind": "group",
    "label": "Custom",
    "title": "Your event",
    "host": "Your group",
    "venue": "Your venue",
    "date": "2027-05-01",
    "start": "15:00",
    "end": "17:00",
    "intro": "Replace this message with what guests need to know.",
    "theme": 1,
    "items": [
      [
        "Welcome",
        "Arrival",
        "Meet the organizer at the entrance.",
        0
      ],
      [
        "Main activity",
        "Programme",
        "Follow the event programme.",
        15
      ],
      [
        "Wrap-up",
        "Departure",
        "Collect your belongings before leaving.",
        110
      ]
    ],
    "tasks": [
      "Check the event details",
      "Plan how to get there and back"
    ]
  }
];
export const colours = [
  {
    "title": "After midnight",
    "accent": "#36245f",
    "ink": "#201831",
    "paper": "#faf7ff",
    "ribbon": "#ffacd6",
    "foil": "#ffd89c"
  },
  {
    "title": "Rose velvet",
    "accent": "#771f49",
    "ink": "#351525",
    "paper": "#fff6f6",
    "ribbon": "#ffbea5",
    "foil": "#ffdc99"
  },
  {
    "title": "Deep sea",
    "accent": "#075353",
    "ink": "#072f35",
    "paper": "#f3fbf9",
    "ribbon": "#89edcf",
    "foil": "#ffe0a2"
  },
  {
    "title": "Blue hour",
    "accent": "#233d93",
    "ink": "#151f3f",
    "paper": "#f5f7ff",
    "ribbon": "#a5dcff",
    "foil": "#ffe680"
  },
  {
    "title": "Vogue",
    "accent": "#99162d",
    "ink": "#1c1618",
    "paper": "#f9f6ee",
    "ribbon": "#a40021",
    "foil": "#2a171a"
  }
];

// Original vector artwork. Only built-in templates can choose these assets.
const illustrations = {
  "graduation": "<path d=\"M81 426C120 392 178 382 183 441s-61 24-42-35S256 337 276 356\" fill=\"none\" stroke=\"#ff81b9\" stroke-width=\"22\"/>\n<g transform=\"translate(293 227) rotate(-12)\">\n<path d=\"M-128 4v108Q0 180 128 112V4Z\" fill=\"#92bcff\"/><path d=\"M-128 4v108Q-75 82 45 94L128 4Z\" fill=\"#627dd7\"/>\n<path d=\"m-230 0 230-121L231 0 0 104Z\" fill=\"#b2deff\"/><path d=\"M-230-9 0-135 231-9 0 87Z\" fill=\"#efd8ff\"/>\n<path d=\"M0-19 161 45V179\" fill=\"none\" stroke=\"#e9934a\" stroke-width=\"11\"/><circle cy=\"-19\" r=\"18\" fill=\"#ffc772\"/>\n<path d=\"M139 255Q134 165 161 160t24 95Z\" fill=\"#ffe391\"/><path d=\"M143 190H181\" stroke=\"#fd9d6f\" stroke-width=\"11\"/>\n</g><g transform=\"translate(100 380) rotate(-24)\"><rect width=\"235\" height=\"61\" rx=\"18\" fill=\"#fff3ce\"/><ellipse rx=\"16\" ry=\"30\" cx=\"230\" cy=\"31\" fill=\"#d59254\"/><path d=\"M99 0V62H134V0Z\" fill=\"#fb609b\"/><path d=\"m114 14-45-36 39 3 10 29 48-35 6 39-53 8Z\" fill=\"#ff9fbf\"/></g>",
  "wedding": "<defs><g id=\"petal\"><path d=\"M0 5C-44-24-66-101-29-117C-4-130 20-121 33-99C47-69 21-27 0 5\" fill=\"#ffb6cc\"/><path d=\"M0-7C13-31 19-48 17-79C4-68-8-36 0-7\" fill=\"#de638e\"/></g>\n<g id=\"bloom\"><use href=\"#petal\" transform=\"rotate(0)\"/><use href=\"#petal\" transform=\"rotate(51.42857142857143)\"/><use href=\"#petal\" transform=\"rotate(102.85714285714286)\"/><use href=\"#petal\" transform=\"rotate(154.28571428571428)\"/><use href=\"#petal\" transform=\"rotate(205.71428571428572)\"/><use href=\"#petal\" transform=\"rotate(257.14285714285717)\"/><use href=\"#petal\" transform=\"rotate(308.57142857142856)\"/><circle r=\"33\" fill=\"#ffda8c\"/><circle r=\"17\" fill=\"#ff9669\"/></g></defs><g stroke=\"#ffda95\" fill=\"none\"><circle cx=\"237\" cy=\"257\" r=\"143\" stroke-width=\"23\"/><circle cx=\"371\" cy=\"257\" r=\"143\" stroke-width=\"23\"/><circle cx=\"237\" cy=\"257\" r=\"143\" stroke=\"#fff0bd\" stroke-width=\"4\"/></g>\n<path d=\"M207 374Q96 390 70 322Q152 319 207 374M345 123Q399 29 494 40Q464 108 345 123\" fill=\"#94d9b8\"/><use href=\"#bloom\" transform=\"translate(400 130) scale(.55)\"/><use href=\"#bloom\" transform=\"translate(239 376) scale(.76)\"/><use href=\"#bloom\" transform=\"translate(329 420) scale(.39)\"/>",
  "community": "<defs><g id=\"petal\"><path d=\"M0 5C-44-24-66-101-29-117C-4-130 20-121 33-99C47-69 21-27 0 5\" fill=\"#ffb6cc\"/><path d=\"M0-7C13-31 19-48 17-79C4-68-8-36 0-7\" fill=\"#de638e\"/></g>\n<g id=\"bloom\"><use href=\"#petal\" transform=\"rotate(0)\"/><use href=\"#petal\" transform=\"rotate(51.42857142857143)\"/><use href=\"#petal\" transform=\"rotate(102.85714285714286)\"/><use href=\"#petal\" transform=\"rotate(154.28571428571428)\"/><use href=\"#petal\" transform=\"rotate(205.71428571428572)\"/><use href=\"#petal\" transform=\"rotate(257.14285714285717)\"/><use href=\"#petal\" transform=\"rotate(308.57142857142856)\"/><circle r=\"33\" fill=\"#ffda8c\"/><circle r=\"17\" fill=\"#ff9669\"/></g></defs><circle cx=\"308\" cy=\"215\" r=\"122\" fill=\"#ffce79\"/><path d=\"M54 366C103 162 253 221 320 279T557 332Q313 526 54 366\" fill=\"#7de2b7\"/><path d=\"M71 382Q288 427 363 304T554 342Q324 550 71 382Z\" fill=\"#4bb6a3\"/><path d=\"M261 460Q405 365 277 342T308 292Q252 308 335 332T374 451Z\" fill=\"#fff2bc\"/><use href=\"#bloom\" transform=\"translate(144 333) scale(.68)\"/><use href=\"#bloom\" transform=\"translate(477 324) scale(.5)\"/>",
  "meetup": "<g transform=\"translate(105 70) rotate(7)\"><path d=\"M0 64Q0 0 64 0h201Q329 0 329 64v76q0 63-64 63H110l-77 65v-73Q0 184 0 140Z\" fill=\"#ffdc98\"/><g fill=\"#512c62\"><circle cx=\"81\" cy=\"98\" r=\"18\"/><circle cx=\"157\" cy=\"98\" r=\"18\"/><circle cx=\"233\" cy=\"98\" r=\"18\"/></g></g><g transform=\"translate(178 244) rotate(-7)\"><path d=\"M0 64Q0 0 64 0h201Q329 0 329 64v76q0 63-64 63v61l-78-61H64Q0 203 0 140Z\" fill=\"#f4b1e4\"/><path d=\"m114 103 35 35 76-83\" fill=\"none\" stroke=\"#512c62\" stroke-width=\"22\" stroke-linecap=\"round\"/></g>"
};
export function occasionArt(format, fallback='./assets/midnight.svg') {
  if(!Object.hasOwn(illustrations,format))return fallback;
  const drawing='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 520"><defs><g id="shine"><path d="M0-26Q2-2 20 0 2 2 0 26-2 2-20 0-2-2 0-26" fill="#ffeeb9"/></g></defs>'+
    illustrations[format]+'<use href="#shine" x="68" y="152"/><use href="#shine" x="507" y="76"/>'+
    '<use href="#shine" x="531" y="413"/><use href="#shine" x="251" y="49"/>'+
    '<circle fill="#ffe9c2" cx="103" cy="92" r="6"/><circle fill="#ffe9c2" cx="553" cy="230" r="7"/></svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(drawing);
}

const minutes = value => Number(value.slice(0,2))*60 + Number(value.slice(3,5));
const clock = minute => [Math.floor(minute/60),minute%60].map(n=>String(n).padStart(2,'0')).join(':');

// Keep the proposed running order proportional when the host changes the hours.
// Boundaries are shared by adjacent activities, never rounded independently.
export function planOccasion(template, data, id) {
  const custom=(data.activities||'').split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  if(custom.length>24 || custom.some(name=>name.length>100))throw Error('Use up to 24 activities, each under 101 characters.');
  if(custom.length){
    const span=minutes(template.end)-minutes(template.start);
    template={...template,items:custom.map((name,i)=>[
      name,'Programme','Part of '+data.title+'.',span*i/custom.length,
    ])};
  }
  const {date, start, end, host, venue, title, timeZone, note} = data;
  const opening=minutes(start), duration=minutes(end)-opening;
  if (!Number.isInteger(duration) || duration<template.items.length*5) {
    throw Error('Choose a same-day end time at least '+template.items.length*5+' minutes after the start.');
  }
  const span=minutes(template.end)-minutes(template.start);
  const boundaries=[opening];
  for (let index=1; index<template.items.length; index++) {
    const latest=opening+duration-(template.items.length-index)*5;
    const suggested=opening+5*Math.round((template.items[index][3]/span)*duration/5);
    boundaries.push(Math.min(latest,Math.max(boundaries.at(-1)+5,suggested)));
  }
  boundaries.push(opening+duration);
  const {accent,ink,paper,title:themeIdea}=colours[Number(data.palette)];
  const guide={
    ...(data.cover?{cover:data.cover}:{}),...(data.logo?{logo:data.logo}:{}),
    version:1,id,kind:template.kind,format:template.format,appName:'RallyRibbon',
    school:host,edition:template.label,venue,demo:data.sample,timeZone,startDate:date,endDate:date,
    welcome:title,intro:note,themeIdea,ink,paper,accent,featuredEvent:'stop-1',
    events:template.items.map(([title,category,description],index)=>({
      id:'stop-'+(index+1),title,date,start:clock(boundaries[index]),end:clock(boundaries[index+1]),
      location:venue,category,description,
    })),
    checklist:template.tasks.map((label,index)=>({id:'task-'+(index+1),label})),resources:[],
  };
  const errors=validateCampus(guide);
  if(errors.length) throw Error(errors[0]);
  return guide;
}

export function eventStudio({onEdit,native=false,art='./assets/midnight.svg',initial='prom',inviteCSS,vogue=false,rose='./assets/northern.svg'}={}) {
  const root=h('section',{class:'rr-studio'});
  const fields={};
  const inputs=h('form',{class:'rr-inputs',autocomplete:'off'});
  const examples=h('div',{class:'rr-formats',role:'group','aria-label':'Occasion'});
  const hints=h('p',{class:'rr-hint',role:'status',tabindex:'-1'});
  const preview=h('div',{class:'rr-proof',tabindex:'-1','aria-label':'Invitation preview'});
  const timeline=h('ol',{class:'rr-run'});
  const state=new Map();
  const artwork={};
  let pending=0;
  let selectedStyle=vogue?colours.findIndex(c=>c.title==='Vogue'):null;
  let current;
  let guide;
  const btn=(label,click,style='')=>h('button',{type:'button',class:'rr-button '+style,onclick:click},label);
  const themes=h('div',{class:'rr-swatches',role:'group','aria-label':'Colour palette'});
  const sample=h('input',{type:'checkbox'});
  const field=(key,caption,type='text',max=100,full=false)=>{
    const node=h(type==='textarea'?'textarea':'input',{...(type==='textarea'?{rows:3}:{type}),
      ...(key==='activities'?{}:{required:''}),maxlength:max,...(type==='date'?{min:'1000-01-01',max:'9999-12-31'}:{})});
    fields[key]=node;
    return h('label',{class:full?'rr-wide':''},caption,node);
  };
  function values() {
    return {...Object.fromEntries(Object.entries(fields).map(([key,value])=>[key,value.value.trim()])),
      ...artwork,palette: Number(themes.dataset.palette),sample:sample.checked};
  }
  const announce=(message,focus=false)=>{
    hints.textContent=message;
    if(focus)hints.focus();
  };
  function update(){
    const data=values();
    const style=colours[data.palette];
    const fashion=style.title==='Vogue';
    preview.classList.toggle('rr-fashion',fashion);
    for(const button of themes.children)button.setAttribute('aria-pressed',String(Number(button.dataset.paletteIndex)===data.palette));
    for(const button of examples.children)button.setAttribute('aria-pressed',String(button.dataset.format===current.format));
    for(const key of ['accent','ink','paper','foil','ribbon'])preview.style.setProperty('--rr-'+key,style[key]);
    const date=/^\d{4}-\d{2}-\d{2}$/.test(data.date)?dateLabel(data.date,{weekday:'long',month:'long',day:'numeric',year:'numeric'}):'Set a date';
    const hours=data.start && data.end?timeLabel(data.start)+' – '+timeLabel(data.end):'Set the hours';
    preview.replaceChildren(
      h('div',{class:'rr-poster'},
        h('div',{class:'rr-cap'},data.logo&&h('img',{class:'rr-logotype',src:data.logo,alt:''}),data.host||'Host'),
        h('img',{src:data.cover||(fashion?rose:occasionArt(current.format,art)),alt:'',class:'rr-proof-art'+(data.cover?' rr-photo':'')}),
        h('p',{class:'rr-cap'},current.format==='custom'?'Invitation':current.label),h('h2',{},data.title||'Your event'),
        h('p',{class:'rr-when'},date),h('p',{},hours+' · '+(data.venue||'Venue'))),
      h('div',{class:'rr-stub'},h('p',{},data.note),
        h('small',{},data.timeZone,h('br'),data.sample?'SAMPLE INVITATION':'INVITATION','  /  NO ADMISSION CODE')));
    guide=null;
    timeline.replaceChildren();
    try{
      guide=planOccasion(current,data,state.get(current.format).id);
      for(const item of guide.events)timeline.append(h('li',{},h('time',{},timeLabel(item.start)),item.title));
      announce('');
    }catch(error){announce(error.message);}
  }
  function choose(template){
    if(current)state.get(current.format).data=values();
    current=template;
    if(!state.has(template.format)){
      const suffix=[...crypto.getRandomValues(new Uint8Array(8))].map(b=>b.toString(16).padStart(2,'0')).join('');
      state.set(template.format,{id:template.format+'-'+suffix,data:{
        ...template,activities:'',note:template.intro,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',
        palette:template.theme,sample:true,
      }});
    }
    const data=state.get(template.format).data;
    for(const [key,field] of Object.entries(fields))field.value=data[key];
    themes.dataset.palette=String(selectedStyle??data.palette);
    sample.checked=data.sample;
    update();
  }
  function artworkControl([key,label,w,height,limit,type]){
    const input=h('input',{type:'file',accept:imageTypes});
    const feedback=h('span',{class:'rr-help',role:'status'});
    const remove=btn('Remove '+label.toLowerCase(),()=>{
      delete artwork[key];input.value='';feedback.textContent='';remove.hidden=true;update();
    });
    remove.hidden=true;
    input.addEventListener('change',async()=>{
      const file=input.files[0];
      if(!file)return;
      pending++;input.disabled=true;remove.disabled=true;
      feedback.textContent='Preparing image…';
      try {
        artwork[key]=await resizeImage(file,w,height,limit,type);
        feedback.textContent='Image added on this device.';
        remove.hidden=false;
      } catch (error) {
        feedback.textContent=error.message;
      } finally {
        pending--;input.disabled=false;remove.disabled=false;input.value='';update();
      }
    });
    return h('div',{class:'rr-upload'},h('label',{},label,input),feedback,remove);
  }
  async function shareDetails(item){
    const details=[(item.demo?'Sample · ':'')+item.welcome,item.school,
      dateLabel(item.startDate,{weekday:'long',month:'long',day:'numeric',year:'numeric'}),
      timeLabel(item.events[0].start)+' – '+timeLabel(item.events.at(-1).end)+' · '+item.timeZone,
      item.venue,item.intro,'',...item.events.map(e=>timeLabel(e.start)+' · '+e.title),
      '','Invitation only. No admission code.'].join('\n');
    if(navigator.share){
      try {await navigator.share({title:item.welcome,text:details});return;}
      catch(error){if(error.name==='AbortError')return;}
    }
    try {await navigator.clipboard.writeText(details);announce('Invitation and schedule copied.',true);}
    catch {
      const text=h('textarea',{readonly:'',rows:8,'aria-label':'Copy these invitation details'});
      text.value=details;
      hints.replaceChildren('Select and copy the invitation and schedule below.',text);
      text.focus();text.select();
    }
  }
  function use(callback){
    if(pending){announce('Wait for the images to finish processing.',true);return;}
    if(!inputs.reportValidity())return;
    update();
    if(!guide){hints.focus();return;}
    try{callback(guide);}catch(error){announce(error.message,true);}
  }
  function saveFile(name,content,type){
    const url=URL.createObjectURL(new Blob([content],{type}));
    const a=h('a',{href:url,download:name});
    inputs.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function download(item){
    saveFile('campus.json',JSON.stringify(item,null,2)+'\n','application/json');
    announce('Guide file prepared. In RallyRibbon choose Guides → Open a guide file.',true);
  }
  async function invitation() {
    // Serialize a copy of the invitation only. Inputs stay text nodes and never enter markup.
    const copy=preview.cloneNode(true);
    const get=async path=>{
      const response=await fetch(path);
      if(!response.ok)throw Error('Missing design asset');
      return response.text();
    };
    try{
      const css=inviteCSS||await get('./occasion.css');
      const image=copy.querySelector('.rr-proof-art');
      const path=image.getAttribute('src');
      if(!path.startsWith('data:'))image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(await get(path));
      const html='<!doctype html><html lang="en"><head><meta charset="utf-8">'+
        '<meta name="viewport" content="width=device-width,initial-scale=1">'+
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'">'+
        '<title>RallyRibbon invitation</title><style>'+css+
        'body{background:#faf7ff;margin:0;padding:7vw 4vw}main{margin:auto;max-width:510px}</style></head>'+
        '<body><main class="rr-studio">'+copy.outerHTML+'</main></body></html>';
      saveFile('invitation.html',html,'text/html;charset=utf-8');
      announce('Invitation prepared. It contains only the invitation design and public event details.',true);
    }catch{announce('The invitation could not be saved. Use Print invitation to save a PDF instead.',true);}
  }
  function groupLabel(label,row){
    const toggle=btn('Show all',()=>{
      const expanded=row.classList.toggle('rr-expanded');
      toggle.textContent=expanded?'Show less':'Show all';
      toggle.setAttribute('aria-label',toggle.textContent+' '+label.toLowerCase()+' options');
      toggle.setAttribute('aria-expanded',String(expanded));
      if(!expanded){
        const active=row.querySelector('[aria-pressed=true]');
        if(active)row.scrollLeft=active.getBoundingClientRect().left-row.getBoundingClientRect().left+row.scrollLeft-5;
      }
    },'rr-more');
    toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-label','Show all '+label.toLowerCase()+' options');
    return h('div',{class:'rr-label'},label,toggle);
  }
  const ordered=[occasions[0],...occasions.filter(o=>o.format==='custom'),...occasions.slice(1).filter(o=>o.format!=='custom')];
  for(const option of ordered){
    const button=btn(option.label,()=>choose(option));
    button.dataset.format=option.format;
    examples.append(button);
  }
  for(const [index,tone] of colours.entries()){
    const button=btn(tone.title,()=>{selectedStyle=index;themes.dataset.palette=String(index);update();});
    const chip=h('span',{'aria-hidden':'true'});
    chip.style.background='linear-gradient(125deg,'+tone.accent+' 55%,'+tone.ribbon+' 55%)';
    button.prepend(chip);
    if(tone.title==='Vogue'&&vogue) themes.prepend(button);else themes.append(button);
    button.dataset.paletteIndex=String(index);
  }
  inputs.append(h('div',{class:'rr-fields'},
    field('title','Event name','text',90,true),field('host','Host or group','text',80),field('venue','Venue'),
    field('date','Date','date'),field('timeZone','Time zone','text',80),
    field('start','Doors open','time'),field('end','Ends the same day','time'),
    field('note','Invitation message','textarea',250,true),
    field('activities','Your activities, one per line (optional)','textarea',2500,true)),
    h('p',{class:'rr-help'},'Leave activities blank for the sample schedule. A custom list divides the time evenly. The full guide editor can adjust each time.'),
    h('details',{class:'rr-art'},h('summary',{},'Add a logo or cover photo'),
      h('p',{class:'rr-help'},'Use artwork you have permission to share. PNG, JPEG or WebP, up to 12 MB. Images stay on this device and are included in saved files.'),
      ...images.map(artworkControl)),
    h('label',{class:'rr-check'},sample,'Keep the sample label'),
    h('p',{class:'rr-help'},'Use public details only. Review the times, venue and message before sharing. No guest list is needed.'),
    hints,
    h('div',{class:'rr-actions'},
      btn('Preview invitation',()=>use(()=>{preview.focus({preventScroll:true});preview.scrollIntoView({block:'start'});}), 'rr-jump'),
      onEdit && btn('Edit full guide',()=>use(onEdit),'rr-primary'),
      !native && btn('Save invitation',()=>use(invitation),onEdit?'':'rr-primary'),
      !native && btn(navigator.share?'Share details':'Copy details',()=>use(shareDetails)),
      !native && btn('Print invitation',()=>use(()=>window.print())),
      !native && btn('Save guide file',()=>use(download))),
    !onEdit && h('p',{class:'rr-help'},'Save the invitation as a web page or print it to a PDF. The guide file includes your schedule and checklist for RallyRibbon. Save before closing this page.'),
    onEdit && h('p',{class:'rr-help'},'Continue in the editor to adjust activity times, choose custom colours and save on this device.'));
  fields.activities.placeholder='Welcome\nMain event\nWrap-up';
  inputs.addEventListener('submit',e=>e.preventDefault());
  inputs.addEventListener('input',update);
  inputs.addEventListener('change',update);
  root.append(h('div',{class:'rr-heading'},h('p',{class:'rr-cap'},'Invitation studio'),
    h('h1',{tabindex:'-1'},'Plan an event'),h('p',{},'Choose an occasion and theme. Add your details below the invitation.')),
    h('div',{class:'rr-choice'},groupLabel('Occasion',examples),examples,
      groupLabel('Theme',themes),themes),
    h('div',{class:'rr-columns'},btn('Edit details',()=>{fields.title.focus();fields.title.select();},'rr-jump'),inputs,
      h('div',{class:'rr-preview'},preview,h('section',{class:'rr-schedule'},h('h2',{},'Suggested schedule'),timeline))));
  choose(occasions.find(t=>t.format===initial)??occasions[0]);
  return root;
}
