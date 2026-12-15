(() => {
  'use strict';
  // This namespace deliberately leaves every save of the legacy game alone.
  const key='depth.zero.rig.v1', backup=key+'.previous';
  const defaults={music:26,effects:56,muted:false,numbers:true,detail:true,auto:false,
    reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,repeat:false};
  function parse(text) {
    const data=JSON.parse(text);
    if (!data || !Mine.valid(data.game)) throw Error('Неверные данные экспедиции');
    const settings={...defaults};
    for (const [k,v] of Object.entries(defaults)) {
      const field=data.settings?.[k];
      if (typeof field!==typeof v) continue;
      if (typeof v==='number' && !(field>=0 && field<=100)) continue;
      settings[k]=field;
    }
    const game=Mine.fresh();
    for(const k of Object.keys(game)) game[k]=data.game[k];
    return {game,settings};
  }
  function load() {
    let warning='';
    try {
      for (const slot of [key,backup]){
        const text=localStorage.getItem(slot);
        if(!text) continue;
        try {
          return {...parse(text),warning:slot===backup?'Загружена резервная копия.':''};
        } catch { warning='Сохранение повреждено. Можно импортировать копию в настройках.'; }
      }
    } catch {warning='Автосохранение недоступно. Скачай копию в настройках.';}
    return {game:Mine.fresh(),settings:{...defaults},warning};
  }
  function save(game,settings,reset=false) {
    try {
      const data=JSON.stringify({game,settings});
      const previous=localStorage.getItem(key);
      if(previous && !reset) {
        try {parse(previous); localStorage.setItem(backup,previous);} catch { /* keep last valid backup */ }
      }
      localStorage.setItem(key,data);
      if(reset) localStorage.removeItem(backup);
      return true;
    } catch {return false;}
  }
  function download(game,settings) {
    const file=new Blob([JSON.stringify({game,settings},null,2)],{type:'application/json'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(file);
    a.download='depth-zero-'+game.runs+'.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }
  window.Profile={parse,load,save,download};
})();
