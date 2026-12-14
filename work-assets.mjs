import {posix} from 'node:path';
import {Script} from 'node:vm';
import {workName} from './work.mjs';

// Uncompressed ZIP, UTF-8 names, CRC32, no external binary or dependency.
const table=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
const crc32=b=>{let c=0xffffffff;for(const n of b)c=table[(c^n)&255]^(c>>>8);return (c^0xffffffff)>>>0;};
export function projectZip(files){
  let offset=0;const locals=[],central=[];
  for(const f of files){const name=Buffer.from(workName(f.name)),data=Buffer.from(f.content),crc=crc32(data),l=Buffer.alloc(30),c=Buffer.alloc(46);
    l.writeUInt32LE(0x04034b50);l.writeUInt16LE(20,4);l.writeUInt16LE(0x800,6);l.writeUInt16LE(33,12);l.writeUInt32LE(crc,14);l.writeUInt32LE(data.length,18);l.writeUInt32LE(data.length,22);l.writeUInt16LE(name.length,26);
    c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(0x800,8);c.writeUInt16LE(33,14);c.writeUInt32LE(crc,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(offset,42);
    locals.push(l,name,data);central.push(c,name);offset+=l.length+name.length+data.length;
  }
  const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...locals,directory,end]);
}
const attr=(tag,name)=>new RegExp('\\b'+name+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))','i').exec(tag);
const val=m=>m?.[1]??m?.[2]??m?.[3];
function relative(entry,ref){if(!ref||/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(ref))return null;return posix.normalize(posix.join(posix.dirname(entry),ref.split(/[?#]/)[0])).toLowerCase();}
const assetTags=/<script\b[^>]*>|<link\b[^>]*>/gi;
function assetRef(entry,tag){const script=/^<script\b/i.test(tag),stylesheet=/^<link\b/i.test(tag)&&/\bstylesheet\b/i.test(val(attr(tag,'rel'))||'');if(!script&&!stylesheet)return null;const key=script?'src':'href',match=attr(tag,key);if(!match)return null;return {key,match,path:relative(entry,val(match)),mime:script?'text/javascript':'text/css'};}
export function inspectProject(files){
  const names=new Set(files.map(f=>f.name)),issues=[],checks=[];
  for(const f of files){
    if(f.name.endsWith('.json')){try{JSON.parse(f.content);checks.push(f.name+': JSON válido');}catch{issues.push(f.name+': JSON inválido');}}
    if(/\.(js|cjs)$/.test(f.name)&&!/^\s*(?:import\s|export\s)/m.test(f.content)){try{new Script(f.content,{filename:f.name});checks.push(f.name+': sintaxe JavaScript válida (sem execução)');}catch(e){issues.push(f.name+': '+e.message);}}
    if(f.name.endsWith('.html'))for(const tag of f.content.match(assetTags)||[]){const r=assetRef(f.name,tag);if(r?.path&&!names.has(r.path))issues.push(f.name+': recurso local ausente: '+r.path);}
  }
  return {files:files.length,checks,issues};
}
// Preview supports ordinary HTML with local CSS and classic JS. It does not
// execute server code or expose the application's origin/storage to the frame.
export function previewHtml(files,entry){
  const map=new Map(files.map(f=>[f.name,f.content]));entry=workName(entry);
  if(!entry.endsWith('.html')||!map.has(entry))throw Object.assign(Error('HTML não encontrado.'),{status:404});
  return map.get(entry).replace(assetTags,tag=>{const r=assetRef(entry,tag);if(!r?.path||!map.has(r.path))return tag;const uri='data:'+r.mime+';base64,'+Buffer.from(map.get(r.path)).toString('base64');return tag.slice(0,r.match.index)+r.key+'="'+uri+'"'+tag.slice(r.match.index+r.match[0].length);});
}
