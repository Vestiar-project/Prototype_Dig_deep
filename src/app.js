(() => {

  'use strict';
  const M=Mine, $=q=>document.querySelector(q), $$=q=>document.querySelectorAll(q);
  const canvas=$('#field'), panel=$('#panel'), inside=$('#inside');
  const field=FieldArt.field(canvas);
  let {game:p,settings:cfg,warning}=Profile.load();
  let r=M.start(p), live=false, loaded=false, view='', pending=null, summary=null;
  let previousTime=0, frameTime=0, accumulator=0, banner, repeatIn=0, finale=0;
  let pointer=null, pointerId=null, manual=null, saveError=false;
  const keys=new Set();
  const routes=[
    ['Автопилот','Бур отклоняется к ближайшим жилам. Подходит для первых спусков.'],
    ['По прямой','Максимум глубины. Бур держит вертикаль, пока ты не изменишь курс.'],
    ['За рудой','Бур сворачивает к более дорогой руде. Длинные манёвры замедляют спуск.']
  ];
  const fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2});
  const price=n=>`<span class="price">${icon('coin')}${fmt(n)}</span>`;
  const level=()=>Math.min(5,Math.floor(p.levels[0]/4));
  const amounts=profile=>{
    const s=M.stats(profile);
    return [s.speed,s.energy,s.magnet,s.rate*100,s.wave,s.reload];
  };
  const oreCanvas=id=>`<canvas width="144" height="144" data-ore="${id}"></canvas>`;
  const stats=list=>`<div class="stats">${list.map(([name,v])=>`<div class="stat"><small>${name}</small><b>${v}</b></div>`).join('')}</div>`;
  const btn=(go,label,cls='',attrs='')=>`<button data-go="${go}" class="${cls}" ${attrs}>${label}</button>`;
  const toggle=(k,text)=>`<label class="line">${text}<input data-setting="${k}" type="checkbox" ${cfg[k]?'checked':''}></label>`;
  const range=(k,text)=>`<label class="line">${text}<input data-setting="${k}" type="range" min="0" max="100" value="${cfg[k]}"></label>`;
  function notify(text,ms=2300) {
    clearTimeout(banner);
    const el=$('#notice');
    el.hidden=!text;
    el.textContent=text;
    banner=setTimeout(()=>{el.hidden=true;},ms);
  }
  function save(reset=false) {
    saveError=!Profile.save(p,cfg,reset);
    if(saveError) notify('Не удалось сохранить игру. Скачай копию в настройках.',5500);
  }
  function mix() {
    sound.mix(cfg.music/100,cfg.effects/100,cfg.muted);
    const b=$('.speaker');
    b.innerHTML=icon(cfg.muted?'mute':'sound');
    b.title=cfg.muted?'Включить звук':'Выключить звук';
    b.setAttribute('aria-label',b.title);
  }
  function clearInput() {
    pointer=pointerId=manual=null;
    keys.clear();
    $('#tooltip').hidden=true;
    field.point(-999,-999);
  }
  function sync() {
    $('#wallet').textContent=fmt(p.cash);
    $('#available').hidden=live || !M.upgrades.some((u,i)=>M.cost(p,i)<=p.cash);
    $('#ready').hidden=live;
    $('#active').hidden=!live;
    $('#gain').hidden=!live;
    $('#route').textContent=routes[p.route][0];
    $('#station').textContent=p.start?`С ${M.layers[p.start].from} м`:'Поверхность';
    $('#intro').textContent=p.wins?'Печать пробита. Исследуй оставшиеся жилы и собери весь атлас.':
      p.runs?`Спуск ${p.runs+1}  ·  ${M.mods[p.mod].name}  ·  ${fmt(r.s.speed/M.layers[p.start].drag)} м/с на старте`:
      'Бур сам найдёт руду. Собери импульсом 3 находки за раз и получи на 50% больше.';
    $('[data-go=auto]').setAttribute('aria-pressed',String(cfg.auto));
    updateHUD();
  }
  function updateHUD() {
    const y=Math.floor(r.y), goal=M.goals.find(g=>g.target>r.best);
    $('#depth').textContent=y;
    $('#layer').textContent=M.layers[M.zone(y)].name;
    $('#record span').textContent=`${r.best} м`;
    $('#seconds').textContent=fmt(Math.ceil(r.left*10)/10)+' с';
    $('#energy').style.width=(100*r.left/r.s.energy)+'%';
    $('.energy').classList.toggle('low',r.left<4);
    $('#task').textContent=goal?'Цель спуска':'Экспедиция';
    $('#goal').textContent=goal?goal.name+' '+fmt(goal.target)+' м':'Печать пробита';
    $('#progress').textContent=`${fmt(r.best)} / ${fmt(goal?.target || M.END)} м`;
    const bonus=goal?.reward || 0;
    if($('#bonus').dataset.amount!==String(bonus)) {
      $('#bonus').dataset.amount=bonus;
      $('#bonus').innerHTML=goal?'+'+fmt(bonus)+icon('coin'):icon('check');
    }
    $('#track').style.width=(100*r.best/(goal?.target||M.END))+'%';
    if(!live) return;
    if($('#gain').dataset.value!==String(r.value+r.bonus)){
      $('#gain').dataset.value=r.value+r.bonus;
      $('#gain').innerHTML=icon('coin')+'+'+fmt(r.value+r.bonus);
    }
    const b=$('[data-go=pulse]');
    b.disabled=r.cooldown>0;
    const scan=r.cooldown>0 ? null : M.scan(r);
    b.classList.toggle('combo',!!scan?.combo);
    b.querySelector('span').textContent=!scan?`Заряд ${fmt(Math.ceil(r.cooldown*10)/10)} с`:
      scan.combo?'Импульс +50%':'Импульс · '+scan.count+'/'+scan.need;
    $('#pilot').textContent=manual!=null?'Ручное управление  ·  Отпусти, чтобы вернуть выбранный курс':
      `${routes[p.route][0]}  ·  Удерживай ← → или веди пальцем, чтобы рулить`;
  }
  function standby() {
    live=false;
    r=M.start(p);
    clearInput();
    sync();
  }
  function hide() {
    view='';
    panel.close();
    clearInput();
    repeatIn=0;
    previousTime=performance.now();
  }
  function launch() {
    if(live || !loaded) return;
    hide();
    notify('');
    r=M.start(p); live=true; summary=null;
    accumulator=0;
    sync();
    sound.play('start');
  }
  function end() {
    const best=p.best;
    if(!M.settle(p,r)) return;
    live=false;
    save();
    const won=r.y===M.END, station=M.zone(p.best)>M.zone(best) && !won;
    summary={best,won,station,depth:Math.floor(r.y),duration:r.clock,loot:r.loot,value:r.value,bonus:r.bonus,count:r.count,premium:r.premium};
    sound.play(won?'win':'finish');
    sync();
    if(won && !cfg.reduce) {
      // Payment is persisted before the cinematic, even if the tab closes.
      $('#ready').hidden=true;
      $('header').inert=true;
      finale=1.6;
      return;
    }
    report();
    if(cfg.repeat && !won && !station) repeatIn=5;
  }
  function open(id,heading,caption,html,width='',wallet=false) {
    repeatIn=0;
    clearInput();
    view=id;
    panel.className=width;
    inside.innerHTML=`<div class="panel-head"><div><div class="eyebrow">${caption}</div><h1 id="title">${heading}</h1></div>
      ${wallet?`<div class="wallet">${icon('coin')} ${fmt(p.cash)}</div>`:''}
      ${btn('close',icon('close'),'ico','aria-label="Закрыть"')}</div>`+html;
    if(!panel.open) panel.showModal();
    panel.scrollTop=0;
    for(const node of $$('[data-ore]')) FieldArt.drawOre(node.getContext('2d'),Number(node.dataset.ore),72,72,132);
  }
  function close() {
    if(live && view!=='pause') { pause(); return; }
    if(view==='mods') {shop(); return;}
    if(['reset','replace'].includes(view)) {pending=null;settings();return;}
    hide();
    if(!live) standby();
  }
  function report() {
    const {won,best,station,depth,duration,loot,value,count,bonus}=summary;
    const message=station?`Станция «${M.layers[p.start].name}» открыта. Следующий спуск начнётся с ${M.layers[p.start].from} м. В мастерской доступен модуль «${M.mods[p.start].name}».`:
      bonus?`Пройдена новая отметка. Бонус ${fmt(bonus)} уже зачислен.`:
      p.cash>=Math.min(...M.upgrades.map((u,i)=>M.cost(p,i)))?'В мастерской доступно улучшение.':
      !p.wins?'Ускоряй бур импульсом и выбирай прямой маршрут для нового рекорда.':'Можно вернуться к любому открытому слою.';
    open('report',won?'Сердце планеты':depth>best?'Новый рекорд!':'Спуск завершён',
      `Спуск ${p.runs}  ·  ${fmt(Math.round(duration*10)/10)} с`,
      `${won?`<div class="end">${oreCanvas(9)}<h2>Печать пробита</h2><p>Бур достиг отметки 2 100 м. Сигнал из самого сердца планеты принят на поверхности.</p>
        <p class="result">Спуски · ${p.runs} / Время · ${Math.floor(p.time/60)} мин ${p.time%60} с / Руды · ${p.total.filter(Boolean).length} из 10</p></div>`:''}
       ${stats([['Глубина',fmt(depth)+' м'],['Находки',count],['Доход','+'+fmt(value+bonus)]])}
       <div class="loot">${loot.map((n,i)=>n?`<span title="${M.ores[i].name}">${oreCanvas(i)}×${n}</span>`:'').join('')}</div>
       <div class="flex muted"><span>Продажа руды</span>${price(value-summary.premium)}</div>
       ${summary.premium?`<div class="flex muted"><span>Бонус за импульс</span>${price(summary.premium)}</div>`:''}
       ${bonus?`<div class="flex muted"><span>Награды за глубину</span>${price(bonus)}</div>`:''}
       <p class="result">${won?(p.total.every(Boolean)?'Все виды руды изучены. Можно продолжить добычу на любой станции.':'Можно продолжить добычу и завершить коллекцию руд.'):message}</p>
       <div class="actions">${btn('shop',icon('wrench')+'Мастерская')}${btn('launch',icon('down')+'Ещё спуск','primary')}</div>
       ${cfg.repeat&&!won&&!station?`<div class="actions small">${btn('stopRepeat','Отключить автозапуск <span id="countdown">5 с</span>')}</div>`:''}`,
      'medium',true);
  }

  function shop(keepScroll=false) {
    const scroll=panel.scrollTop;
    const mod=M.mods[p.mod];
    const current=amounts(p);
    const upgrades=M.upgrades.map((u,i)=>{
      const n=p.levels[i], cost=M.cost(p,i), max=n===u.max, can=p.cash>=cost && !live;
      const levels=p.levels.slice();
      levels[i]++;
      const next=max?null:amounts({...p,levels})[i];
      const desc=max?'Максимум':live?'Доступно между спусками':!can?`Не хватает ${fmt(cost-p.cash)}`:`Улучшить до ${n+1} ур.`;
      return `<div class="upgrade">${icon(u.icon)}<div>
          <h3>${u.name}</h3><small>${n} / ${u.max}</small>
          <div class="change">${fmt(current[i])} ${u.unit} ${max?'':icon('arrow')+' '+fmt(next)+' '+u.unit}</div>
          <p class="muted">${u.desc}</p></div>
          ${btn('buy',max?'Макс.':icon('coin')+fmt(cost),can?'primary':'',`data-id="${i}" title="${desc}" aria-label="${u.name}. ${max?'Максимум':fmt(cost)+' кредитов'}" ${can?'':'disabled'}`)}
        </div>`;
    }).join('');
    open('shop','Мастерская','Оснащение бура',`
      <div class="workbench"><div class="rig">
        <h2>Бур МК-${level()+1}</h2>
        <div class="blueprint"><canvas id="machine" width="404" height="420"></canvas>
          <div class="readout"><div class="flex">Станция <b>${p.start+1} · ${fmt(r.from)} м</b></div>
          <div class="flex">На старте <b>${fmt(current[0]/M.layers[p.start].drag)} м/с</b></div>
          <div class="flex">Ускорение <b>×${fmt(r.s.multiplier)} · ${fmt(r.s.boost)} с</b></div></div>
        </div>
        ${btn('mods',`<span><span class="eyebrow">Модуль</span>${mod.name}<small>${mod.desc}</small></span>${icon('arrow')}`,'choice',live?'disabled':'')}
      </div><div class="stack">${upgrades}</div></div>
      <div class="actions">${live?'<p class="muted">Улучшения доступны между спусками.</p>'+btn('resume','Продолжить','primary'):
        btn('close','К шахте')+btn('launch',icon('down')+'Начать спуск','primary')}</div>`, 'wide',true);
    drawRig($('#machine').getContext('2d'),202,216,344,0,0,0,level());
    if(keepScroll) panel.scrollTop=scroll;
  }
  function choices(id,title,caption,items,selected) {
    const html=items.map(([name,desc,lock],i)=>
      btn('choose',`<span>${name}<small>${desc}</small></span>${icon(lock?'lock':selected===i?'check':'arrow')}`,
        'choice'+(selected===i?' chosen':''),`data-id="${i}" ${lock?'disabled':''}`)).join('');
    open(id,title,caption,`<div class="stack">${html}</div>`);
  }
  function stations() {
    choices('stations','Стартовая станция','Подъёмник',M.layers.slice(0,5).map((l,i)=>[
      (i?l.name:'Поверхность')+' · '+fmt(l.from)+' м',
      l.from>p.best?'Достигни отметки, чтобы открыть станцию.':
        `${M.ores[i*2].name} и ${M.ores[i*2+1].name.toLowerCase()}  ·  ${fmt(M.stats(p).speed/l.drag)} м/с`,
      l.from>p.best
    ]),p.start);
  }
  function mods() {
    choices('mods','Сменный модуль','Бесплатная замена между спусками',
      M.mods.map(m=>[m.name+(p.best<m.at?' · от '+m.at+' м':''),m.desc,p.best<m.at]),p.mod);
  }
  function atlas() {
    const seen=p.total.filter(Boolean).length;
    const items=M.ores.map(({id,name,value})=>{
      const found=p.total[id];
      return `<div class="item ${found?'':'unknown'}">${oreCanvas(id)}
          <b>${found?name:'Не изучено'}</b><small>от ${fmt(M.layers[Math.floor(id/2)].from)} м</small>
          ${found?price(Math.round(value*M.stats(p).rate))+'<small>Добыто '+fmt(found)+'</small>':icon('lock')}</div>`;
    }).join('');
    open('atlas','Атлас руд','Геологическая служба',`
      ${stats([['Виды руды',seen+' / 10'],['Спуски',p.runs],['Рекорд',fmt(p.best)+' м'],['Заработано',fmt(p.earnings)]])}
      <p class="muted">Коллекция пополняется после возвращения. Указана цена с учётом оснащения.</p>
      <div class="collection">${items}</div>
      <div class="flex"><h2>Путь к ядру</h2><small>${M.goals.filter(g=>p.best>=g.target).length} из ${M.goals.length} целей</small></div>
      ${M.layers.slice(1).map(l=>`<div class="line"><span>${fmt(l.from)} м · ${l.name}</span>${icon(p.best>=l.from?'check':'lock')}</div>`).join('')}
      <div class="actions">${btn('close','К шахте','primary')}</div>`, 'wide');
  }
  function settings(){
    open('settings','Настройки','Пульт управления',`
      <p class="muted">Стрелки или A и D корректируют курс. Пробел запускает спуск и даёт импульс. Esc ставит игру на паузу. Золотое кольцо означает, что в радиусе импульса есть хотя бы 3 находки. Их цена вырастет на 50% с округлением вверх.</p>
      ${toggle('auto','Автоимпульс')}${toggle('repeat','Повторять спуски через 5 секунд')}
      ${toggle('numbers','Показывать стоимость находок')}${toggle('detail','Высокая чёткость графики')}
      ${toggle('reduce','Сократить анимации')}${toggle('muted','Отключить звук')}
      ${range('music','Музыка')}${range('effects','Эффекты')}
      <p class="result" id="status">${saveError?'Автосохранение недоступно. Скачай копию.':'Прогресс сохраняется в этом браузере после спуска и каждой покупки.'}</p>
      <div class="actions small">${btn('export','Скачать')}${btn('import','Загрузить','',live?'disabled':'')}${btn('reset','Сбросить','danger',live?'disabled':'')}</div>
      <div class="actions">${btn('close','Готово','primary')}</div>`);
  }
  function confirm(id){
    const reset=id==='reset';
    open(id,reset?'Начать заново?':'Заменить прогресс?','Сохранение',
      `<p>${reset?'Все улучшения, находки и рекорды этой версии будут удалены.':`В файле ${pending.game.runs} спусков и рекорд ${pending.game.best} м. Текущий прогресс будет заменён.`}</p>
       <div class="actions">${btn('close','Отмена')}${btn('apply',reset?'Сбросить':'Заменить','danger')}</div>`);
  }
  function pause() {
    if(!live) return;
    open('pause','Пауза',M.layers[M.zone(r.y)].name,`
      ${stats([['Глубина',Math.floor(r.y)+' м'],['Энергия',fmt(r.left)+' с'],['Добыча',fmt(r.value+r.bonus)]])}
      <p class="muted">${r.clock>=3?'Досрочный подъём сохранит все находки.':'Подъём с добычей доступен через 3 секунды после старта.'}</p>
      <div class="actions">${btn('settings',icon('settings')+'Настройки')}${btn('return','Подняться','',r.clock<3?'disabled':'')}</div>
      <div class="actions">${btn('resume',icon('play')+'Продолжить','primary')}</div>`);
  }

  function dispatch(go,i) {
    if(!loaded || finale) return;
    if(!['pulse','buy','launch'].includes(go)) sound.play('ui');
    switch(go) {
      case 'mine': if(live) pause(); break;
      case 'launch': launch(); break;
      case 'pulse': if(live && !view) M.pulse(r); break;
      case 'auto':
        cfg.auto=!cfg.auto;
        notify(cfg.auto?'Автоимпульс включён':'Импульс вручную',1100);
        sync(); save(); break;
      case 'pause': pause(); break;
      case 'resume': hide(); break;
      case 'return': end(); break;
      case 'stopRepeat': cfg.repeat=false; save(); report(); break;
      case 'close': close(); break;
      case 'shop': shop(); break;
      case 'buy':
        if(!live && M.buy(p,i)) {
          sound.play('buy');
          save(); standby(); shop(true);
          $(`[data-go=buy][data-id="${i}"]`)?.focus({preventScroll:true});
        }
        break;
      case 'atlas': atlas(); break;
      case 'routes': choices('routes','Маршрут','Навигация',routes,p.route); break;
      case 'mods': mods(); break;
      case 'stations': stations(); break;
      case 'choose':
        if(view==='mods') p.mod=i;
        if(view==='stations') p.start=i;
        if(view==='routes') p.route=i;
        save(); standby(); close(); break;
      case 'settings': settings(); break;
      case 'sound': cfg.muted=!cfg.muted; mix(); save(); break;
      case 'export': Profile.download(p,cfg); break;
      case 'import': $('#import').click(); break;
      case 'reset': confirm('reset'); break;
      case 'apply':
        if(view==='reset') p=M.fresh();
        else if(pending) {p=pending.game;cfg=pending.settings;}
        pending=null;
        save(true); mix(); hide(); standby(); resize(); break;
    }
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('button[data-go]');
    if(button) dispatch(button.dataset.go,Number(button.dataset.id));
  });
  document.addEventListener('pointerdown',()=>sound.unlock(),{passive:true});
  panel.addEventListener('cancel',e=>{e.preventDefault();close();});
  panel.addEventListener('click',e=>{
    if(e.target!==panel) return;
    const rect=panel.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom) close();
  });
  panel.addEventListener('input',e=>{
    const k=e.target.dataset.setting;
    if(!k) return;
    cfg[k]=e.target.type==='range'?Number(e.target.value):e.target.checked;
    if(k==='detail'||k==='reduce') resize();
    mix(); save(); sync();
  });
  $('#import').addEventListener('change',async e=>{
    const file=e.target.files[0];
    e.target.value='';
    if(!file || view!=='settings' || live) return;
    try {
      if(file.size>500000) throw Error();
      const data=Profile.parse(await file.text());
      if(view==='settings' && !live){pending=data;confirm('replace');}
    } catch {
      if($('#status')) $('#status').textContent='Не удалось прочитать файл. Выбери сохранение этой версии игры.';
    }
  });
  window.addEventListener('keydown',e=>{
    if(!loaded||e.altKey||e.ctrlKey||e.metaKey) return;
    sound.unlock();
    if(view) return;
    if(e.code==='Escape' && live) {
      e.preventDefault();pause();return;
    }
    if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){
      e.preventDefault();keys.add(e.code);return;
    }
    if(e.code==='Space') {
      e.preventDefault();
      if(!e.repeat) dispatch(live?'pulse':'launch');
    }
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',clearInput);
  document.addEventListener('visibilitychange',()=>{
    previousTime=performance.now();
    if(document.hidden) {
      sound.scene('off');
      if(!view && live) pause();
      clearInput();
    }
  });
  canvas.addEventListener('pointerdown',e=>{
    if(!live || pointerId!==null || e.button!==0) return;
    pointerId=e.pointerId;
    canvas.setPointerCapture(pointerId);
    pointer=e.offsetX;
  });
  canvas.addEventListener('pointermove',e=>{
    if(live) {
      if(e.pointerId===pointerId) pointer=e.offsetX;
      return;
    }
    const node=field.point(e.offsetX,e.offsetY), tip=$('#tooltip');
    tip.hidden=!node;
    if(node){
      const o=M.ores[node.type];
      tip.textContent=o.name+' · '+fmt(Math.round(o.value*r.s.rate))+' кр.';
      tip.style.left=Math.min(e.offsetX+12,canvas.clientWidth-tip.offsetWidth-6)+'px';
      tip.style.top=Math.max(2,e.offsetY-48)+'px';
    }
  });
  canvas.addEventListener('pointerleave',()=>{if(!live) clearInput();});
  for(const name of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(name,e=>{if(e.pointerId===pointerId) pointerId=pointer=null;});
  }
  function simulate(dt) {
    const right=keys.has('KeyD')||keys.has('ArrowRight'), left=keys.has('KeyA')||keys.has('ArrowLeft');
    manual=left||right?Number(right)-Number(left):pointer===null?null:M.clamp((field.worldX(pointer)-r.x)/5,-1,1);
    accumulator+=dt;
    while(accumulator>=M.STEP && !r.ended) {
      M.tick(r,manual,cfg.auto);
      accumulator-=M.STEP;
    }
    let oreSound=-1;
    for(const ev of r.events) {
      if(ev.kind==='goal') {
        notify((ev.target===M.END?'Печать пробита':fmt(ev.target)+' м')+'  ·  +'+fmt(ev.reward)+' кр.');
        sound.play('goal');
      } else {
        field.event(ev);
        if(ev.kind==='ore') oreSound=Math.max(oreSound,ev.type);
        if(ev.kind==='pulse') sound.play('pulse');
      }
    }
    if(oreSound>=0) sound.play('ore',oreSound);
    r.events.length=0;
    updateHUD();
  }
  function resize() {
    if(!loaded) return;
    field.resize(cfg.detail);
    field.draw(r,0,cfg,level());
  }
  new ResizeObserver(resize).observe(canvas);
  function frame(now) {
    requestAnimationFrame(frame);
    const dt=M.clamp((now-previousTime)/1000,0,.25);
    previousTime=now;
    if(document.hidden) return;
    if(finale){
      finale=Math.max(0,finale-dt);
      field.draw(r,dt,cfg,level(),1-finale/1.6);
      if(!finale){
        $('header').inert=false;
        report();
      }
      return;
    }
    if(view) {
      sound.scene('pause');
      if(repeatIn>0 && view==='report'){
        repeatIn-=dt;
        if(repeatIn<=0) launch();
        else $('#countdown').textContent=Math.ceil(repeatIn)+' с';
      }
      return;
    }
    if(live) simulate(dt);
    sound.scene(!live?'surface':r.boost>0?'boost':'drill');
    frameTime+=dt;
    if(live || frameTime>=(cfg.reduce ? 0.1 : 1/30)){
      field.draw(r,frameTime,cfg,level());
      frameTime=0;
    }
    if(live && r.ended) end();
  }
  FieldArt.ready.then(()=>{
    loaded=true; mix(); resize(); sync();
    $('#loading').hidden=true;
    if(warning) notify(warning,5500);
    previousTime=performance.now();
    requestAnimationFrame(frame);
  }).catch(err=>{
    $('#loading').textContent='Не удалось загрузить шахту. Проверь файлы в папках assets и art.';
    console.error(err);
  });
})();
