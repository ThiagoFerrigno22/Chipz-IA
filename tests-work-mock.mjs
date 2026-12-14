globalThis.fetch=async(url,opts)=>{
  if(url==='https://api.groq.com/openai/v1/chat/completions'){
    const b=JSON.parse(opts.body),prompt=b.messages[1].content;
    if(b.tools[0].function.name==='write_project'){
      const p=JSON.parse(prompt);if(b.max_completion_tokens!==8192||b.messages.length!==2)throw Error('bad project request');
      const plan=p.manifest||(p.task==='EDITAR_PC'?['teste.md']:null)||['index.html','assets/style.css','assets/main.js'];
      const content={'index.html':'<link rel="stylesheet" href="assets/style.css"><script src="assets/main.js"></script>','assets/style.css':'body{color:gold}','assets/main.js':'document.body.dataset.ready="yes";', 'incompleto.txt':'x','pendente.txt':'y'};
      if(p.task==='PROJETO_FALHA'&&p.completed.length)return new Response('{}',{status:429});
      if(p.task==='EDITAR_PC'&&(p.inputs.length!==1||p.inputs[0].content!=='arquivo do Windows'))throw Error('Snapshot local ausente');
      const pending=p.pending||plan,files=(p.completed.length?pending:pending.slice(0,1)).map(name=>({name,content:content[name]||'teste',expected_revision:0}));
      return Response.json({choices:[{message:{tool_calls:[{id:'project',type:'function',function:{name:'write_project',arguments:JSON.stringify({manifest:plan,files})}}]},finish_reason:'tool_calls'}],usage:{total_tokens:30}});
    }
    if(opts.headers.Authorization!=='Bearer gsk_testing_1234567890'||!['openai/gpt-oss-20b','openai/gpt-oss-120b'].includes(b.model)||b.tools.length!==1||b.tools[0].function.name!=='write_file'||b.reasoning_effort!=='low'||b.messages.length!==2||prompt.includes('OUTRO_PROJETO'))throw Error('unexpected fast request');
    if(prompt.endsWith('FASTFALHAR'))return new Response('{}',{status:429});
    const edit=prompt.endsWith('FASTALTERAR');
    if(edit&&!prompt.includes('"name":"teste.md","revision":2,"content":"Versão 2"'))throw Error('missing file snapshot');
    return Response.json({choices:[{message:{tool_calls:[{id:'fast',type:'function',function:{name:'write_file',arguments:JSON.stringify(edit?{name:'teste.md',content:'Versão 2\nVersão 3',expected_revision:2}:{name:'rapido.md',content:'criado',expected_revision:0})}}]},finish_reason:'tool_calls'}],usage:{total_tokens:30}});
  }
  if(url!=='https://integrate.api.nvidia.com/v1/chat/completions'||opts.headers.Authorization!=='Bearer nvapi_testing_1234567890'||opts.redirect!=='error')throw Error('unexpected endpoint');
  const b=JSON.parse(opts.body),prompt=b.messages[1].content;
  if(!['minimaxai/minimax-m3.1-flash','meta/muse-glimmer-30b'].includes(b.model)||![1,3].includes(b.tools.length)||b.stream!==false||prompt.includes('OUTRO_PROJETO'))throw Error('unexpected request');
  if(b.model==='minimaxai/minimax-m3.1-flash'&&(b.reasoning_effort!==undefined||b.tool_choice!==undefined||b.temperature!==1||b.top_p!==0.95))throw Error('unexpected MiniMax parameters');
  if(b.model==='meta/muse-glimmer-30b'&&(b.reasoning_effort!=='low'||b.tool_choice!=='auto'))throw Error('unexpected Muse parameters');
  const reply=(message,finish_reason='stop')=>Response.json({choices:[{message,finish_reason}],usage:{prompt_tokens:10,completion_tokens:5,total_tokens:15}});
  const calls=(name,args,id)=>reply({content:null,tool_calls:[{id,type:'function',function:{name,arguments:JSON.stringify(args)}}]},'tool_calls');
  if(b.tools.length===1){if(prompt.endsWith('ALTERAR'))return calls('write_file',{name:'teste.md',content:'Versão 2',expected_revision:1},'fast-update');return calls('write_file',{name:'teste.md',content:'Versão 1',expected_revision:0},'fast-create');}
  if(b.messages.length===2){
    if(prompt.endsWith('ALTERAR'))return calls('read_file',{name:'teste.md'},'read');
    if(prompt.endsWith('FALHAR'))return calls('write_file',{name:'falha.md',content:'não salvar',expected_revision:0},'stage');
    if(prompt.endsWith('CAMINHO'))return calls('write_file',{name:'../escape.md',content:'bad',expected_revision:0},'escape');
    return calls('write_file',{name:'teste.md',content:'Versão 1',expected_revision:0},'create');
  }
  const last=b.messages.at(-1);
  if(last.role!=='tool')throw Error('missing tool response');
  const val=JSON.parse(last.content);
  if(prompt.endsWith('FALHAR'))return new Response('{}',{status:429});
  if(last.tool_call_id==='read'){
    if(val.content!=='Versão 1'||val.revision!==1)throw Error('incorrect file');
    return calls('write_file',{name:'teste.md',content:'Versão 2',expected_revision:1},'update');
  }
  if(val.status!=='staged')throw Error('missing stage');
  return reply({content:'Tarefa concluída.'});
};
