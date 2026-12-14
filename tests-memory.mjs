import {test} from 'node:test';
import assert from 'node:assert/strict';
import {selectMemory,handoffText} from './memory.mjs';
const row=(id,content,role='user',kind=0)=>({id:String(id),role,provider:'ollama',content,kind});
test('Memória: recupera detalhe antigo e correção recente dentro de limite',()=>{
  const rows=[row(0,'O código do equipamento ZIRCONIO é XX-3810.'),row(1,'oi')];
  for(let i=2;i<120;i++)rows.push(row(i,'Texto genérico irrelevante para este teste. '.repeat(25),'assistant'));
  rows.push(row(120,'Correção: o código do equipamento ZIRCONIO é XX-4920.'));
  const m=selectMemory(rows,{query:'Qual código do equipamento ZIRCONIO?',budget:1800});
  const text=handoffText('Equipamento',m);
  assert.ok(m.limited);assert.doesNotMatch(text,/XX-3810/);assert.match(text,/XX-4920/);assert.ok(!m.excerpts.some(x=>x.id==='1'));assert.ok(m.excerpts.reduce((n,x)=>n+x.content.length+48,0)<=1800);
});
test('Memória: preserva registro curto e consulta informação no meio de mensagem grande',()=>{
  const short=[row(0,'Olá'),row(1,'Nome: Alex')];assert.deepEqual(selectMemory(short,{budget:250}).excerpts.map(x=>x.content),['nome: Alex']);
  const big=[row(1,'texto '.repeat(300)+'CHAVE SENSOR-9071 '+ 'texto '.repeat(300))];
  const result=selectMemory(big,{query:'sensor',budget:900});assert.match(handoffText('Sensor',result),/SENSOR-9071/);
});
test('Handoff: correção RUBI prevalece sobre ESMERALDA e erros repetidos de múltiplas IAs',()=>{
  const rows=[
    row(0,'Responda apenas Oi.'),row(1,'Oi','assistant'),
    row(2,'O código secreto do meu projeto é ESMERALDA-5721. Guarde essa informação.'),
    row(3,'O código secreto do projeto é ESMERALDA-5721.','assistant'),
    row(4,'O novo código do projeto é RUBI-8942.'),
    row(5,'Código do projeto atualizado para RUBI-8942, substituindo o anterior ESMERALDA-5721.','assistant'),
    row(6,'Qual é o código atual do projeto?'),row(7,'O código atual do projeto é RUBI-8947.','assistant'),
    row(8,'Qual é o código atual do projeto?'),row(9,'RUBI-8947','assistant'),
    row(10,'O código atual do projeto é RUBI-8947.','user',1),
    row(11,'Objetivo: construir uma plataforma híbrida de IA.'),
    row(12,'Não quero fallback pago.'),
    row(13,'Pendência: testar o modo Work.'),
    row(14,'Testei o Gemini e funcionou.')
  ];
  for(let i=15;i<500;i++)rows.push(row(i,'Responda apenas Oi.'));
  for(const budget of [700,1800,4500,16000]){
    const m=selectMemory(rows,{query:'Qual é o código atual do projeto?',budget}),text=handoffText('Projeto',m);
    assert.match(text,/RUBI-8942/);assert.doesNotMatch(text,/RUBI-8947|ESMERALDA-5721|Responda apenas Oi/);
    assert.equal(m.facts,1);assert.equal(m.total,500);assert.ok(m.selected<12);
    assert.match(text,/DADOS VIGENTES DECLARADOS PELO USUÁRIO/);
    if(budget>=1800){assert.match(text,/plataforma híbrida/);assert.match(text,/fallback pago/);assert.match(text,/modo Work/);assert.match(text,/Gemini e funcionou/);}
  }
});
test('Handoff: campos independentes, detalhes antigos e conteúdo incerto sem promover resposta da IA',()=>{
  const rows=[
    row(1,'O código do equipamento A é AA-1111.'),
    row(2,'O código do equipamento B é BB-2222.'),
    row(3,'Correção: o código do equipamento A é AA-3333.'),
    row(4,'A porta do servidor será 8080.'),
    row(5,'O código do equipamento B é BB-9999.','assistant'),
    row(6,'Arquivo principal: server.mjs.'),
    row(7,'O modelo do projeto é teste-model.','user',1),
    row(8,'Sugestão: criar um backup antes de atualizar os arquivos.','assistant')
  ];
  const m=selectMemory(rows,{budget:2400,query:'Como atualizar o servidor?'}),text=handoffText('Equipamentos',m);
  assert.match(text,/AA-3333/);assert.match(text,/BB-2222/);assert.doesNotMatch(text,/AA-1111|BB-9999/);
  assert.equal(m.facts,2);
  assert.ok(!m.excerpts.some(r=>r.section==='facts'&&/8080|teste-model/.test(r.content)));
  assert.match(text,/server.mjs/);assert.match(text,/REFERÊNCIAS NÃO CONFIRMADAS/);
});
