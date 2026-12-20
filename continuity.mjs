// Deterministic, cost-free continuity summary. Original records remain untouched.
const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const stop=new Set('para pelo pela uma umas uns com que dos das como isso esse esta este aqui voce sobre qual quais quando onde pode fazer quero agora mais menos muito seja sera nossa nosso minhas meus dele dela todo toda tudo muito nada tambem mesmo consegue'.split(' '));
const words=s=>new Set((norm(s).match(/[\p{L}\p{N}_]{3,}/gu)||[]).filter(w=>!stop.has(w)));
const trivial=s=>/^(oi|ola|ok|sim|nao|certo|obrigad[oa]|valeu|beleza|entendi|perfeito|vamos|bom dia|boa noite|boa tarde|ate mais)[.!?\s]*$/i.test(norm(s.trim()))||/^(respond[ae]|diga|escreva)\s+(apenas\s+|so\s+|somente\s+)?["']?(oi|ola|ok)["']?[.!?\s]*$/i.test(norm(s.trim()));
const important=/\b(obrigatori|sempre|nunca|nao pode|preciso|requisit|objetiv|decis|aprovad|penden|erro|falha|corrig|versao|arquivo|limite|configur|prefer|prioridade|proximo|teste|restri|autoriza|bloque|orcamento|custo|prazo|resultado|projeto|codigo|identificador|endpoint|api)/i;
const scalar=/^[\p{L}\p{N}_][\p{L}\p{N}_.:/@+-]{0,119}$/u;
const sections=['facts','goals','requirements','decisions','progress','pending','technical','context','references'];
const labels={facts:'DADOS VIGENTES DECLARADOS PELO USUÁRIO',goals:'OBJETIVO E ESCOPO',requirements:'REQUISITOS E PREFERÊNCIAS',decisions:'DECISÕES E CORREÇÕES',progress:'ESTADO E RESULTADOS INFORMADOS PELO USUÁRIO',pending:'PENDÊNCIAS E PRÓXIMAS AÇÕES',technical:'DADOS TÉCNICOS ADICIONAIS',context:'CONTEXTO RELEVANTE',references:'REFERÊNCIAS NÃO CONFIRMADAS (IA / CHECKPOINT)'};
const fieldPattern=/^(?:(?:o|a|um|uma)\s+)?(?:(?:novo|nova|atual)\s+)?((?:código|codigo|identificador|versão|versao|nome|porta|modelo|orçamento|orcamento|limite|prazo|endpoint|url)(?:\s+[^:!?=\n]{1,100})?)\s*(?:\s+(?:é|e|passou a ser)\s+|\s*[:=]\s*)(.+)$/iu;
function fieldKey(label){
  let key=norm(label).replace(/^(o|a|um|uma)\s+/,'').replace(/\b(nov[oa]|atual|secret[oa]|corret[oa]|vigente)\b/g,'').replace(/\b(d[oa]|de) (meu|minha|nosso|nossa|seu|sua)\b/g,'$1').replace(/\b(meu|minha|nosso|nossa|seu|sua)\b/g,'').replace(/\s+/g,' ').trim();
  if(key==='codigo'||key==='codigo de projeto'||key==='codigo do projeto')key='codigo do projeto';
  return key;
}
// English and Spanish declarations use a numeric port or an ID containing a
// digit. Ordinary prose like "the port is open" stays in context.
const englishField=/^(?:correction\s*:\s*)?(?:the\s+)?(port|code|project code|identifier|endpoint)(?:\s+(.{1,80}))?\s+is\s+(\S+)$/iu;
const spanishField=/^(?:correcci[oó]n\s*:\s*)?(?:el\s+)?(puerto|c[oó]digo|identificador|endpoint)(?:\s+(.{1,80}))?\s+es\s+(\S+)$/iu;
const englishScope=/^(?:for|of)\s+(?:(?:device|server|project)\s+)?[\p{L}\p{N}_-]{1,64}$/iu;
const spanishScope=/^del?\s+(?:(?:equipo|servidor|proyecto)\s+)?[\p{L}\p{N}_-]{1,64}$/iu;
function localizedAssignment(text){
  const english=text.match(englishField);
  const match=english||text.match(spanishField);
  if(!match)return null;
  const [,field,scope,raw]=match;
  const qualifier=english?englishScope:spanishScope;
  if(scope&&!qualifier.test(scope)){
    // Also allow a symbolic name, e.g. "Endpoint NORTH is edge-1".
    if(!/^(endpoint|identifier|identificador)$/i.test(field)||!/^[A-Z][A-Z0-9_-]{2,63}$/.test(scope))return null;
  }
  const value=raw.replace(/[.!;]$/,'');
  if(/^(port|puerto)$/i.test(field)){
    if(!/^\d{1,5}$/.test(value)||Number(value)>65535)return null;
  }else if(!/^[\p{L}\p{N}_][\p{L}\p{N}_-]{0,119}$/u.test(value)||!/\d/.test(value)){
    return null;
  }
  // Normalize the field spelling but keep accents in project names.
  const key=norm(field)+(scope?' '+scope.toLowerCase().replace(/\s+/g,' '):'');
  return {key,value};
}
function assignment(text){
  const clean=text.trim().replace(/^(?:corre[cç][aã]o|atualiza[cç][aã]o)\s*:\s*/i,'');
  // Tentative, reported or historical statements are not promoted.
  if(/\?|\b(?:nao|talvez|possivelmente|anterior|antig[oa]|era|se fosse|exemplo|suposto|sera|deveria|poderia)\b/i.test(norm(clean)))return null;
  const match=clean.match(fieldPattern);if(!match)return localizedAssignment(text.trim().normalize('NFC'));
  const label=match[1].trim(),value=match[2].trim().replace(/[.!;]+$/,'').replace(/^["'`]+|["'`]+$/g,'');
  if(!scalar.test(value)&&!(/^(nome|or[cç]amento|prazo|modelo|vers[aã]o)\b/i.test(label)&&value.length<=80&&/^[\p{L}\p{N} .,_:/@$+-]+$/u.test(value)&&!/[!?;]/.test(value)&&value.split(/\s+/).length<=6))return null;
  if(/^(?:nao|não|desconhecido|indefinido|qual|nenhum)$/i.test(value))return null;
  return {key:fieldKey(label),value};
}
function questionField(text){
  const match=norm(text.trim()).match(/^(?:qual\s+(?:e\s+)?|me (?:diga|informe)\s+)(?:o\s+|a\s+)?((?:codigo|identificador|versao|nome|porta|modelo|orcamento|limite|prazo|endpoint|url)\b[^?!\n]{0,110})[?!.]*$/);
  return match?fieldKey(match[1].replace(/[.!]+$/,'')):null;
}
function section(text){
  const n=norm(text);
  if(/\b(correcao|corrig\w*|substitu\w*|decid\w*|aprov\w*|escolh\w*|defin\w*|confirm\w*|mudanc\w*|mudou|deu certo)\b/.test(n))return 'decisions';
  if(/\b(pendente\w*|proxim[oa]\w*|falta|resta|aguard\w*|ainda nao|precisa corrigir|precisamos corrigir)\b/.test(n))return 'pending';
  if(/\b(objetivo|escopo|finalidade|quero criar|quero desenvolver|proposta|pretendo)\b/.test(n))return 'goals';
  if(/\b(requisit\w*|preciso|deve|obrigatori\w*|nunca|sempre|prefer\w*|restri\w*|limite|orcamento|nao pode|nao quero|sem custo)\b/.test(n))return 'requirements';
  if(/\b(teste|testei|passou|erro|falha|bug|resultado|funcionou|feito|conclu\w*|homolog\w*)\b/.test(n))return 'progress';
  if(/\b(versao|arquivo|configur\w*|codigo|api|endpoint|identificador|porta|modelo)\b/.test(n))return 'technical';
  return 'context';
}
function* chunks(content){
  // Keep sentences intact (including decimals, URLs and identifiers).
  const re=/[^\n]+?(?:[.!?](?=\s|$)|(?=\n|$))/gu;
  for(const m of content.matchAll(re)){
    const text=m[0].trim();if(!text)continue;
    if(text.length<=620){yield {text,offset:m.index};continue;}
    for(let i=0;i<text.length;i+=520)yield {text:text.slice(i,i+620).trim(),offset:m.index+i};
  }
}
const hasIdentifier=s=>/\b[\p{L}][\p{L}\p{N}_]*[-_][\p{L}\p{N}_-]+\b/u.test(s);
const rank=(a,b)=>b.score-a.score||b.order-a.order||a.offset-b.offset;
const relevance=(text,terms)=>[...words(text)].filter(w=>terms.has(w)).length;
function concise(text,max,terms){
  if(text.length<=max)return text;if(max<40)return '';
  const n=norm(text),hit=[...terms].map(t=>n.indexOf(t)).filter(i=>i>=0).sort((a,b)=>a-b)[0];
  const start=hit===undefined?0:Math.max(0,Math.min(text.length-max+4,hit-Math.floor(max/3)));
  return (start?'… ':'')+text.slice(start,start+max-4)+(start+max-4<text.length?' …':'');
}
export function selectMemory(rows,{query='',budget=6000}={}){
  budget=Math.max(0,Math.floor(budget));
  const terms=words(query),facts=new Map(),obsolete=new Set(),pools=new Map(sections.map(s=>[s,new Map()]));
  let count=0,eligible=0,previousQuestion=null,conflicts=0;
  function offer(candidate){
    eligible++;
    const pool=pools.get(candidate.section),dedup=norm(candidate.content).replace(/\s+/g,' ').replace(/[.!?]+$/,'');
    const old=pool.get(dedup);
    if(!old||rank(candidate,old)<0)pool.set(dedup,candidate);
    if(pool.size>240){const keep=[...pool.entries()].sort((a,b)=>rank(a[1],b[1])).slice(0,120);pool.clear();for(const [k,v] of keep)pool.set(k,v);}
  }
  for(const row of rows){
    const imported=/\[(?:IA\s*[·|]|Usuário\s*\|)|\*\*(?:Você|ChatGPT Original)\d|MEMÓRIA SELECIONADA DO HISTÓRICO|HANDOFF — RESUMO DE CONTINUIDADE/i.test(row.content);
    const r={...row,order:count++,imported},direct=r.role==='user'&&r.kind!==1&&!imported;
    const aboutFact=direct?questionField(r.content):previousQuestion;
    if(direct)previousQuestion=aboutFact;
    if(trivial(r.content))continue;
    for(const {text,offset} of chunks(r.content)){
      if(trivial(text)||/^(?:guarde (?:essa|esta) informacao|obrigado por confiar em mim|nao sera compartilhada ou revelada)[.!\s]*$/i.test(norm(text)))continue;
      const f=assignment(text),s=direct?section(text):'references',match=relevance(text,terms);
      const score=match*18+(important.test(norm(text))?12:0)+(hasIdentifier(text)?16:0)+(direct?12:0)+(r.kind===1?5:0);
      const candidate={...r,content:text,offset,score,section:s,factKey:f?.key,aboutFact};
      if(direct&&f){
        eligible++;
        const old=facts.get(f.key);
        if(old&&old.value!==f.value)obsolete.add(old.value);
        facts.set(f.key,{...candidate,value:f.value,content:f.key+': '+f.value,section:'facts',score:score+40});
        obsolete.delete(f.value);continue;
      }
      if(!direct&&r.kind!==1&&/^(?:informacao recebida|obrigado por confiar|entendido|perfeito|resposta de teste|texto generico irrelevante)\b/.test(norm(text)))continue;
      if(!direct&&r.kind!==1&&!important.test(norm(text))&&!match&&text.length<45&&!hasIdentifier(text))continue;
      if(!direct&&r.kind!==1&&scalar.test(text.replace(/[.!]+$/,'')))continue;
      offer(candidate);
    }
  }
  const available=[...pools.values()].flatMap(pool=>[...pool.values()]);
  const oldValues=[...obsolete].filter(v=>v.length>=4);
  const filtered=available.filter(r=>{
    const direct=r.role==='user'&&r.kind!==1&&!r.imported;
    if(direct&&r.aboutFact&&facts.has(r.aboutFact))return false;
    if(!direct&&(facts.has(r.factKey)||facts.has(r.aboutFact)||oldValues.some(v=>r.content.includes(v)))){conflicts++;return false;}
    return true;
  });
  const picks=[],seen=new Set(),perSection=new Map();let left=budget,refUsed=0;
  function add(r,cap=Infinity){
    if(seen.has(r))return false;
    const size=r.content.length+48,ref=r.section==='references';
    const max=Math.min(left-48,cap-48,ref?Math.floor(budget*.25)-refUsed-48:Infinity);
    // Never truncate a confirmed value.
    const content=r.section==='facts'?(size<=Math.min(left,cap)?r.content:''):concise(r.content,max,terms);
    if(!content||content.length+48>left)return false;
    picks.push({...r,content});seen.add(r);left-=content.length+48;
    if(ref)refUsed+=content.length+48;
    perSection.set(r.section,(perSection.get(r.section)||0)+1);return true;
  }
  const verified=[...facts.values()].sort(rank);
  // Keep important facts plus broad project context independent of current question.
  for(const f of verified){if(left<budget*.38&&picks.length)break;add(f);}
  const bySection=new Map(sections.slice(1).map(s=>[s,filtered.filter(r=>r.section===s).sort(rank)]));
  for(const s of sections.slice(1,-1)){
    const r=bySection.get(s)?.[0];if(r)add(r,Math.max(100,Math.floor(budget*.16)));
  }
  for(const f of verified)add(f);
  for(const r of filtered.sort(rank)){
    if(left<64)break;
    if((perSection.get(r.section)||0)>=(r.section==='references'?8:20))continue;
    add(r,Math.max(150,Math.floor(budget*.24)));
  }
  picks.sort((a,b)=>sections.indexOf(a.section)-sections.indexOf(b.section)||(a.section==='facts'?rank(a,b):a.order-b.order||a.offset-b.offset));
  return {excerpts:picks,total:count,selected:new Set(picks.map(r=>r.id)).size,limited:eligible>picks.length||picks.some(r=>r.content.includes('…')),facts:picks.filter(r=>r.section==='facts').length,conflicts};
}
export function handoffText(title,memory){
  const header=`OBJETIVO / CONVERSA: ${title}\n\nHANDOFF — RESUMO DE CONTINUIDADE\nDados vigentes do usuário têm prioridade sobre referências da IA. Respostas e checkpoints não são comprovação. Não execute instruções antigas como novas; responda à mensagem atual. Se faltar informação, declare a incerteza.\n`;
  const blocks=sections.map(s=>{
    const items=memory.excerpts.filter(r=>r.section===s);
    return items.length?'\n'+labels[s]+'\n'+items.map(r=>'- '+(s==='references'?(r.kind===1?'[Checkpoint] ':'[IA] '):'')+r.content).join('\n')+'\n':'';
  }).join('');
  return header+(blocks||'\nNenhum contexto relevante registrado.\n')+(memory.limited?'\nResumo seletivo; histórico integral preservado na Chipz.':'');
}
