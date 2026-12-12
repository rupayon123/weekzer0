import {element as h} from './elements.js';
import {projectPage, mobileStarter, palettes, projectIssue, limits, projectTasks} from './project.js';

export function maker(native) {
  const title=h('input',{maxlength:limits.title,placeholder:'Science fair prep'});
  const intro=h('textarea',{rows:3,maxlength:limits.intro,placeholder:'What will people use this checklist for?'});
  const tasks=h('textarea',{rows:6,maxlength:limits.tasks,placeholder:'Pick a question\nPlan a demonstration\nPrepare a poster'});
  const palette=h('select',{},...palettes.map(p=>h('option',{value:p.name},p.name)));
  const output=h('div',{class:'project-sheet'});
  const message=h('p',{role:'status'});
  const source=h('div',{});
  const fields=()=>({title:title.value,intro:intro.value,tasks:tasks.value,palette:palette.value});
  function preview() {
    const draft=fields();
    const colours=palettes[palette.selectedIndex];
    const top=h('header',{},h('h2',{},draft.title||'Your project'),h('p',{},draft.intro||'Your introduction will go here.'));
    top.style.backgroundColor=colours.main;
    const lines=projectTasks(draft.tasks);
    output.replaceChildren(top,...lines.slice(0,8).map(task=>h('label',{},h('input',{type:'checkbox'}),task)));
    if(!lines.length) output.append(h('p',{class:'quiet'},'Add a step to try your checklist.'));
    source.replaceChildren();
    message.textContent=lines.length+' of 8 steps';
  }
  function generate(filename,make) {
    const data=fields();
    const error=projectIssue(data);
    if(error){message.textContent=error;return;}
    const text=make(data);
    if(native) {
      const result=h('textarea',{readonly:'',rows:9,'aria-label':filename+' source'});
      result.value=text;
      source.replaceChildren(h('strong',{},'Select and copy into '+filename),result);
      result.focus();result.select();return;
    }
    const url=URL.createObjectURL(new Blob([text],{type:'application/octet-stream'}));
    const anchor=h('a',{href:url,download:filename});
    source.append(anchor);anchor.click();anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    message.textContent='Check your downloads for '+filename+'.';
  }
  const form=h('section',{class:'pass-area',oninput:preview},
    h('label',{},'Project name',title),h('label',{},'Introduction',intro),
    h('label',{},'Steps, one per line',tasks),h('label',{},'Colour palette',palette),message,
    h('div',{class:'pass-actions'},h('button',{type:'button',class:'button primary',onclick:()=>generate('project-checklist.html',projectPage)},native?'Website code':'Download website'),
      h('button',{type:'button',class:'button outline',onclick:()=>generate('App.js',mobileStarter)},native?'App code':'Download App.js')),source,
    h('p',{class:'quiet'},'Open the HTML file in a browser. App.js is a starter for a blank Expo project. The checklist resets on reload.'));
  preview();
  return h('section',{},h('div',{class:'page-heading'},h('h1',{tabindex:'-1'},'Create a checklist'),
    h('p',{},'Turn an idea into a small website and phone app. Keep personal details out and ask a teacher before sharing.')),
    h('div',{class:'pass-pair'},form,output));
}
