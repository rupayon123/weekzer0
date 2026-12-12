// Bundle the static studio with no external dependencies. Run after changing the studio.
import {readFile,writeFile} from 'node:fs/promises';
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const names=['elements','model','artwork','occasion'];
const modules=await Promise.all(names.map(file=>read('public/'+file+'.js')));
const asset=async file=>JSON.stringify('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(await read('public/assets/'+file+'.svg')));
const script=modules.map((code,i)=>code.replace(/^import [^\n]+;\n/gm,'').replace(/^export /gm,'')+(i===0?'\nconst h=element;':'')).join('\n');
const styles=await read('public/occasion.css');
const page=(await read('scripts/studio.template.html'))
  .replace('/*RR_STYLE*/',()=>styles)
  .replace('/*RR_ART*/',await asset('midnight'))
  .replace('/*RR_ROSE*/',await asset('northern'))
  .replace('/*RR_SCRIPT*/',()=>script);
if(process.argv.includes('--check')){
  if(await read('docs/Studio.html')!==page)throw Error('Run node scripts/studio.mjs to refresh the invitation studio.');
}else await writeFile(new URL('../docs/Studio.html',import.meta.url),page);
