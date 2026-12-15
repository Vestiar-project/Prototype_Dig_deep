/* Глубина Нуль • deterministic simulation. Seconds, metres and whole credits. */
(function (root) {
  'use strict';
  const END = 2100, LIMIT = 78, STEP = 1 / 60;
  const layers = [
    { name: 'Рыжие холмы', from: 0, drag: 1, bonus: 90 },
    { name: 'Тихий разлом', from: 150, drag: 1.32, bonus: 300 },
    { name: 'Серый хребет', from: 410, drag: 1.75, bonus: 1100 },
    { name: 'Ночная грань', from: 800, drag: 2.3, bonus: 3300 },
    { name: 'Чёрная мантия', from: 1350, drag: 2.96, bonus: 10500 },
    { name: 'Сердце планеты', from: END, drag: 3, bonus: 0 }
  ];
  const ores = [
    ['Медь', 6, '#ff9557'], ['Уголь', 9, '#c2d0e6'],
    ['Железо', 11, '#d7e3ed'], ['Янтарь', 18, '#ffb537'],
    ['Серебро', 24, '#b8e3ff'], ['Золото', 39, '#ffd04c'],
    ['Аметист', 52, '#dca1ff'], ['Призмалит', 76, '#71edff'],
    ['Руда пустоты', 112, '#d6a5ff'], ['Звёздное ядро', 173, '#ffdd56']
  ].map(([name,value,color],id) => ({ id, name, value, color }));
  const upgrades = [
    {id:'motor', name:'Ротор', icon:'drill', max:24, base:68, factor:1.444, unit:'м/с',
      desc:'Скорость в мягкой породе. Глубокие слои плотнее и замедляют бур.', calc:n=>4 * 1.14 ** n},
    {id:'cell', name:'Батарея', icon:'bolt', max:14, base:86, factor:1.77, unit:'с',
      desc:'Запас энергии на спуск. Вся добыча вернётся на базу даже при полном разряде.', calc:n=>14+1.65*n},
    {id:'magnet', name:'Магнит', icon:'magnet', max:9, base:94, factor:2.41, unit:'м',
      desc:'Радиус сбора руды вокруг капсулы. Помогает забирать целые жилы на скорости.', calc:n=>3.15+n*.57},
    {id:'mill', name:'Обогатитель', icon:'ore', max:10, base:104, factor:2.29, unit:'%',
      desc:'Доля от базовой цены каждой находки при автоматической продаже.',calc:n=>100+14*n},
    {id:'pulse', name:'Импульс', icon:'pulse', max:8, base:148, factor:2.66, unit:'м',
      desc:'Радиус сбора ударной волны. Каждый уровень также продлевает ускорение на 0,1 с.',calc:n=>9+1.2*n},
    {id:'cap', name:'Конденсатор', icon:'timer', max:8, base:132, factor:2.73, unit:'с',
      desc:'Сокращает перезарядку импульса. Первая волна доступна сразу после старта.',calc:n=>8-n*.42}
  ];
  const mods = [
    {name:'Баланс', at:0, desc:'Штатная скорость и полный радиус сбора.'},
    {name:'Форсаж', at:150, desc:'Скорость +12%, радиус магнита −20%.'},
    {name:'Старатель', at:410, desc:'Цена руды +45%, скорость −15%.'},
    {name:'Резонатор', at:800, desc:'Вдвое чаще импульс, запас энергии −12%.'},
    {name:'Реактор', at:1350, desc:'Ускорение импульса ×2, радиус волны −20%.'}
  ];
  const goals = layers.slice(0,5).flatMap(({from,bonus},i)=>{
    const span = layers[i+1].from-from;
    return [.28,.66,1].map((k,j)=>({
      target: from+Math.round(span*k/10)*10,
      reward: bonus*(j+1),
      name: j<2 ? 'Достичь' : i<4 ? 'Станция' : 'Печать'
    }));
  });
  const clamp = (x,l,h)=>Math.max(l, Math.min(h,x));
  const zone = y => layers.findLastIndex(l=>y>=l.from);
  const blanks = ()=> Array(ores.length).fill(0);
  function fresh(seed = Math.floor(Math.random()*4294967296)) {
    return { version:1, seed:seed>>>0, cash:0, best:0, runs:0, total:blanks(),
      levels:upgrades.map(()=>0), start:0, mod:0, route:0, earnings:0, time:0, wins:0 };
  }
  function valid(p) {
    const int = n=>Number.isSafeInteger(n) && n>=0;
    return p && p.version===1 && ['seed','cash','best','runs','start','route','mod','earnings','time','wins'].every(k=>int(p[k]))
      && p.seed<=4294967295 && p.best<=END && p.cash<=p.earnings && p.start<=Math.min(zone(p.best),4)
      && p.wins<=p.runs && (p.wins>0)===(p.best===END)
      && p.route<=2 && mods[p.mod]?.at<=p.best && Array.isArray(p.total) && p.total.length===ores.length && p.total.every(int)
      && Array.isArray(p.levels) && p.levels.length===upgrades.length
      && p.levels.every((n,i)=>int(n) && n<=upgrades[i].max);
  }
  function cost(p,i) {
    const u = upgrades[i], n = p.levels[i];
    return n<u.max ? Math.round(u.base * u.factor**n) : Infinity;
  }
  function buy(p,i) {
    if (!upgrades[i] || p.cash<cost(p,i)) return false;
    p.cash-=cost(p,i);
    p.levels[i]++;
    return true;
  }
  function stats(p) {
    const [speed,energy,magnet,rate,wave,reload] = upgrades.map((u,i)=>u.calc(p.levels[i]));
    return { speed:speed*(p.mod===1?1.12:p.mod===2 ? 0.85 : 1), energy:energy*(p.mod===3 ? 0.88 : 1),
      magnet:magnet*(p.mod===1 ? 0.8 : 1), rate:rate/100*(p.mod===2?1.45:1),
      wave:wave*(p.mod===4 ? 0.8 : 1), reload:reload*(p.mod===3 ? 0.5 : 1),
      boost:1.5+.1*p.levels[4], multiplier:p.mod===4?2:1.55 };
  }
  function random(seed) {
    return () => {
      seed=(seed+0x9e3779b9)>>>0;
      let v=Math.imul(seed^(seed>>>16),0x21f0aaad);
      v=Math.imul(v^(v>>>15),0x735a2d97);
      return ((v^(v>>>15))>>>0)/4294967296;
    };
  }
  // Independent rows make looking ahead and resizing harmless. A near-centre
  // seam at the start of each shift guarantees a first payout on every seed.
  function row(r,index) {
    if(r.rows.has(index)) return r.rows.get(index);
    const rand=random((r.seed+Math.imul(index,7919))>>>0);
    const points=[];
    for (let col=-3;col<=3;col++) {
      const first=col===0 && index===0;
      let x=col*23+(rand()-.5)*(col===0?14:15);
      let y=r.from+index*15+5+rand()*5;
      if(first) {x=0; y=r.from+5;}
      const rare=first ? false : rand()<.38;
      const type=zone(y)*2+Number(index===0 && Math.abs(col)===1 ? col===-1 : rare);
      const n=first ? 4 : 2+Math.floor(rand()*4);
      const sign=r.seed%2===0 ? -1 : 1;
      const opening=[1.05,.72,-.99];
      let dir = first ? sign*opening[0] : rand()*2.9-1.45;
      let prev=null;
      for(let j=0;j<n;j++){
        if(y>=END-1 || zone(y)!==Math.floor(type/2)) break;
        const node={x,y,type,prev,taken:false,size:.86+rand()*.32,angle:dir};
        points.push(node);
        prev=node;
        dir=clamp(dir+(rand()-.5)*.87,-1.47,1.47);
        // Keep a gap between neighbouring seams, including at the world edge.
        if(Math.abs(x+Math.sin(dir)*4.45-col*23)>9) dir=-dir;
        const floor=r.from+index*15+16;
        if(y+Math.cos(dir)*4.45>floor) {
          if(y>=floor-.55) break;
          dir=(x<col*23?1:-1)*Math.acos((floor-y)/4.45);
        }
        if(first && j<opening.length) dir=opening[j]*sign;
        const nx=x+Math.sin(dir)*4.45, ny=y+Math.cos(dir)*4.45;
        if(prev.prev && Math.hypot(nx-prev.prev.x,ny-prev.prev.y)<3.9) break;
        x=clamp(nx,-LIMIT,LIMIT);
        y=ny;
      }
    }
    r.rows.set(index,points);
    return points;
  }
  function each(r,low,high,fn) {
    const first=Math.max(0,Math.floor((low-r.from-29)/15));
    const last=Math.min(Math.floor((END-r.from)/15),Math.floor((high-r.from)/15));
    for(let i=first;i<=last;i++){
      const points=row(r,i);
      for(const pt of points) if(!pt.taken && pt.y>=low && pt.y<=high) fn(pt);
    }
  }
  function start(p) {
    const s=stats(p), from=layers[p.start].from;
    return {s,seed:(p.seed+Math.imul(1664525,p.runs)+p.start*10001)>>>0,
      rows:new Map(), route:p.route, from, x:0,y:from, dx:0, clock:0, left:s.energy,
      boost:0, cooldown:0, pulses:0, combos:0, premium:0, loot:blanks(), value:0, count:0, bonus:0, best:p.best,
      events:[], ended:false, settled:false, target:null, trail:[{x:0,y:from}]};
  }
  function gather(r,range,combo=false) {
    each(r,r.y-range,r.y+range,pt=>{
      if((pt.x-r.x)**2+(pt.y-r.y)**2>range**2) return;
      pt.taken=true;
      const base=Math.round(ores[pt.type].value*r.s.rate);
      const extra=combo?Math.ceil(base*.5):0;
      const price=base+extra;
      r.premium+=extra;
      r.loot[pt.type]++;
      r.count++;
      r.value+=price;
      r.events.push({kind:'ore', x:pt.x, y:pt.y, type:pt.type, price});
    });
  }
  function scan(r) {
    let count=0;
    const need=3;
    each(r,r.y-r.s.wave,r.y+r.s.wave,pt=>{
      if((pt.x-r.x)**2+(pt.y-r.y)**2<=r.s.wave**2) count++;
    });
    return {count,need,combo:count>=need};
  }
  function pulse(r) {
    if(r.cooldown>0 || r.ended) return false;
    r.cooldown=r.s.reload;
    r.boost=r.s.boost;
    r.pulses++;
    const {combo}=scan(r);
    if(combo) r.combos++;
    r.events.push({kind:'pulse',x:r.x,y:r.y,radius:r.s.wave,combo});
    gather(r,r.s.wave,combo);
    return true;
  }
  function steer(r) {
    if(r.route===1) return 0;
    if(!r.target || r.target.taken || r.target.y<r.y-.2) {
      let high=-Infinity;
      r.target=null;
      each(r,r.y,r.y+21,pt=>{
        const across=Math.abs(pt.x-r.x), ahead=pt.y-r.y;
        if(across>ahead*1.35+r.s.magnet*.8 || across>16) return;
        const score=(r.route===2 ? Math.log(ores[pt.type].value)*17 : 0)
          -Math.hypot(across,ahead)-across*(r.route===2 ? 0.12 : .62)-Math.abs(pt.x)*.04;
        if(score>high){r.target=pt;high=score;}
      });
    }
    return r.target ? clamp((r.target.x-r.x)/Math.max(2,r.target.y-r.y),-1,1) : 0;
  }
  // Manual input is a signed deflection. null lets the navigator take over.
  function tick(r,manual=null,autoPulse=false) {
    if(r.ended) return;
    if(autoPulse && !r.cooldown && (r.clock>.7 || r.pulses)) pulse(r);
    const dt=Math.min(STEP,r.left);
    const layer=zone(r.y), l=layers[layer];
    const fraction=(r.y-l.from)/(layers[layer+1].from-l.from);
    const speed=r.s.speed/(l.drag*(1+.19*fraction))*(r.boost>0?r.s.multiplier:1);
    if(manual!=null) r.target=null;
    const aim=manual==null?steer(r):clamp(manual,-1,1);
    r.dx+=(aim-r.dx)*Math.min(1,dt*11);
    r.x=clamp(r.x+1.24*r.dx*speed*dt,-LIMIT,LIMIT);
    r.y=Math.min(END,r.y+speed*(1-.26*Math.abs(r.dx))*dt);
    r.left=Math.max(0,r.left-dt);
    r.clock+=dt;
    r.boost=Math.max(0,r.boost-dt);
    r.cooldown=Math.max(0,r.cooldown-dt);
    const last=r.trail[r.trail.length-1];
    if(r.y-last.y>.8) r.trail.push({x:r.x,y:r.y});
    gather(r,r.s.magnet);
    for(const g of goals) if(r.best<g.target && r.y>=g.target){
      r.bonus+=g.reward;
      r.events.push({kind:'goal', ...g});
    }
    r.best=Math.max(r.best,Math.floor(r.y));
    if(r.y>=END || r.left<1e-8) r.ended=true;
  }
  function settle(p,r) {
    if(r.settled || (!r.ended && r.clock<3)) return false;
    r.settled=r.ended=true;
    const previous=p.best;
    p.best=r.best;
    p.cash+=r.value+r.bonus;
    p.earnings+=r.value+r.bonus;
    p.time+=Math.round(r.clock);
    p.total=p.total.map((v,i)=>v+r.loot[i]);
    p.runs++;
    if(r.y===END) p.wins++;
    if(zone(p.best)>zone(previous)) p.start=Math.min(4,zone(p.best));
    return true;
  }
  const api={END,LIMIT,STEP,layers,ores,upgrades,mods,goals,clamp,zone,fresh,valid,cost,buy,stats,random,each,start,scan,pulse,tick,settle};
  if(typeof module!=='undefined') module.exports=api;
  else root.Mine=api;
})(globalThis);
