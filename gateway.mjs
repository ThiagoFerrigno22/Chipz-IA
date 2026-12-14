// The modality catalog is separate from provider authentication and execution.
// A specialist is not runnable until a verified, explicit adapter exists.
export const MODES=Object.freeze([
  Object.freeze({id:'chat',label:'Chat',description:'Conversas, perguntas e respostas em texto'}),
  Object.freeze({id:'work',label:'Work',description:'Programação, ferramentas e execução de tarefas'}),
  Object.freeze({id:'images',label:'Imagens',description:'Geração de imagens a partir de texto'})
]);
export const SPECIALIST_MODES=Object.freeze(['work','images']);
export function validSpecialistPolicy(value){
  return !!value&&typeof value==='object'&&!Array.isArray(value)&&
    Object.keys(value).length===SPECIALIST_MODES.length&&SPECIALIST_MODES.every(mode=>Object.hasOwn(value,mode)&&typeof value[mode]==='boolean');
}
export function gatewayCatalog({policy,chatProviders,codex,workProviders=[],imageProviders=[]}){
  return {
    routing:'manual',
    automatic_available:false,
    modes:MODES.map(mode=>{
      if(mode.id==='chat')return {...mode,allowed:true,status:'available',providers:chatProviders};
      const allowed=policy[mode.id]===true;
      const providers=allowed?(mode.id==='work'?workProviders:imageProviders):[];
      return {...mode,allowed,status:providers.length?'available':allowed?'awaiting_adapter':'blocked',providers,
        ...(mode.id==='work'&&codex?{dedicated:codex}:{})};
    })
  };
}
