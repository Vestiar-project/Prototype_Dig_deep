'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../src/model.js');
const sum = list => list.reduce((a,b) => a+b, 0);
const full = seed => ({ ...M.fresh(seed), levels:M.upgrades.map(u=>u.max) });
const getNodes = (r, lo=r.from, hi=M.END) => {
  const found = [];
  M.each(r,lo,hi,p=>found.push(p));
  return found;
};
function finish(r, direction=null, auto=true) {
  for(let i=0; !r.ended && i<=Math.ceil(r.s.energy/M.STEP); i++) M.tick(r,direction,auto);
  assert.ok(r.ended, 'descent exceeded the battery budget');
  return r;
}

test('save round trip, bounds, locked stations and modules', ()=>{
  const p=M.fresh(0xffffffff);
  assert.ok(M.valid(JSON.parse(JSON.stringify(p))));
  for(const entry of [undefined,null,[],false,{},42,'']) assert.ok(!M.valid(entry));
  for(const key of Object.keys(p)){
    const bad={...p};
    delete bad[key];
    assert.ok(!M.valid(bad),key);
  }
  for(const bad of [
    {version:0},{seed:2**32},{cash:1},{runs:-1},{time:Infinity},{best:M.END+1},
    {start:1},{mod:1},{route:3},{earnings:2**53},{wins:NaN},
    {runs:2,wins:1,best:M.END-1},{runs:2,wins:0,best:M.END},{runs:1,wins:2,best:M.END},
    {levels:p.levels.slice(1)},{levels:p.levels.with(0, M.upgrades[0].max+1)},
    {levels:p.levels.with(0,1.5)},{total:[]},{total:p.total.with(1,-1)}
  ]) assert.ok(!M.valid({...p,...bad}),JSON.stringify(bad));
  const q=M.fresh(0xffffffff);
  p.total[0]++;
  p.levels[0]++;
  assert.equal(q.total[0],0);
  assert.equal(q.levels[0],0);
});

test('all upgrade prices are payable exactly once per rank, purchases respect caps', ()=>{
  const p=M.fresh(4);
  for(const [i,u] of M.upgrades.entries()){
    let previous=0;
    for(let n=0;n<u.max;n++){
      const price=M.cost(p,i);
      assert.ok(Number.isSafeInteger(price) && price>previous);
      p.cash=price-1;
      p.earnings+=price;
      const saved=structuredClone(p);
      assert.equal(M.buy(p,i),false);
      assert.deepEqual(p,saved);
      p.cash++;
      assert.equal(M.buy(p,i),true);
      assert.equal(p.cash,0);
      assert.equal(p.levels[i],n+1);
      assert.ok(M.valid(p));
      previous=price;
    }
    assert.equal(M.cost(p,i),Infinity);
    assert.equal(M.buy(p,i),false);
    assert.equal(p.levels[i],u.max);
  }
  assert.equal(M.buy(p,-1),false);
  assert.equal(M.buy(p,M.upgrades.length),false);
});

test('ore positions and seam links are deterministic in both camera directions', ()=>{
  for(let start=0;start<M.layers.length-1;start++){
    const p={...M.fresh(1024),start,best:M.layers[start].from,runs:start};
    const a=M.start(p), b=M.start(p);
    const nodes=getNodes(a);
    const lo=a.from+9, hi=a.from+87;
    getNodes(b,hi,M.END);
    assert.deepEqual(getNodes(b,lo,hi),nodes.filter(pt=>pt.y>=lo && pt.y<=hi));
    assert.deepEqual(getNodes(b),nodes);
    assert.ok(nodes.some(n=>n.x===0 && n.y>a.from && n.y<=a.from+a.s.wave));
    for(const n of nodes){
      assert.ok(n.y>a.from && n.y<M.END && Math.abs(n.x)<=M.LIMIT);
      assert.equal(n.taken,false);
      assert.ok(M.ores[n.type] && n.size>0);
      assert.equal(M.zone(n.y),Math.floor(n.type/2));
      if(n.prev?.prev) assert.ok(Math.hypot(n.x-n.prev.prev.x,n.y-n.prev.prev.y)>=3.9);
      if(n.prev) {
        assert.ok(n.prev.y<n.y);
        assert.equal(n.prev.type,n.type);
      }
    }
  }
});

test('pulse harvests exactly its disk, respects cooldown and never reclaims a node', ()=>{
  const p=full(338);
  p.mod=2;
  p.start=2;
  p.best=M.layers[p.start].from;
  const r=M.start(p);
  for(let i=0;i<Math.round(1/M.STEP);i++) M.tick(r);
  const nodes=getNodes(r);
  const inRange=nodes.filter(n=>Math.hypot(n.x-r.x,n.y-r.y)<=r.s.wave);
  assert.ok(inRange.length>0);
  const previous=r.count, value=r.value;
  assert.equal(M.pulse(r),true);
  assert.equal(r.count-previous,inRange.length);
  const prices=inRange.map(n=>Math.round(M.ores[n.type].value*r.s.rate));
  const extra=inRange.length>=3 ? sum(prices.map(price=>Math.ceil(price*.5))) : 0;
  assert.equal(r.premium,extra);
  assert.equal(r.value-value,sum(prices)+extra);
  assert.deepEqual(nodes.filter(n=>n.taken),inRange);
  assert.equal(M.pulse(r),false);
  assert.equal(r.count,previous+inRange.length);
  assert.ok(r.boost>0 && r.cooldown>0);
  for(let i=0; i<=Math.ceil(r.s.reload/M.STEP) && r.cooldown>0; i++) M.tick(r);
  assert.equal(M.pulse(r),true);
  assert.ok(inRange.every(n=>n.taken));
  assert.equal(getNodes(r).length,nodes.length-(r.count-previous));
});

test('the first seam offers a timed triple pickup, with a single bonus per node', ()=>{
  for(let seed=0;seed<36;seed++){
    const r=M.start(M.fresh(seed));
    assert.ok(!M.scan(r).combo);
    for(let i=0;i<120 && !M.scan(r).combo;i++) M.tick(r);
    const preview=M.scan(r);
    assert.ok(preview.combo && preview.count>=3);
    const count=r.count;
    r.events.length=0;
    assert.ok(M.pulse(r));
    assert.equal(r.count-count,preview.count);
    assert.equal(r.combos,1);
    assert.equal(r.premium,sum(r.events.filter(e=>e.kind==='ore').map(e=>Math.ceil(M.ores[e.type].value/2))));
    assert.equal(M.scan(r).count,0);
    assert.ok(!M.pulse(r));
    assert.equal(r.combos,1);
  }
});

test('all stations pay out on autopilot and the next descent starts clean', ()=>{
  for(let start=0;start<M.layers.length-1;start++){
    for(const route of [0,1,2]){
      const p={...M.fresh(501),route,start,best:M.layers[start].from,runs:start};
      const old=structuredClone(p);
      const r=finish(M.start(p),null,false);
      assert.deepEqual(p,old);
      assert.ok(r.count>0);
      assert.equal(r.count,sum(r.loot));
      const events=r.events.filter(e=>e.kind==='ore');
      assert.equal(events.length,r.count);
      assert.equal(sum(events.map(e=>e.price)),r.value);
      assert.deepEqual(M.ores.map(o=>events.filter(e=>e.type===o.id).length),r.loot);
      assert.equal(M.settle(p,r),true);
      assert.equal(p.cash,r.value+r.bonus);
      assert.equal(p.earnings,p.cash);
      assert.equal(p.runs,old.runs+1);
      assert.deepEqual(p.total,r.loot);
      assert.ok(M.valid(p));
      const snapshot=structuredClone(p);
      const finalRun=structuredClone(r);
      M.tick(r,1,true);
      assert.equal(M.pulse(r),false);
      assert.equal(M.settle(p,r),false);
      assert.deepEqual(p,snapshot);
      assert.deepEqual(r,finalRun);
      const next=M.start(JSON.parse(JSON.stringify(p)));
      assert.equal(next.y,M.layers[p.start].from);
      assert.equal(next.left,next.s.energy);
      assert.equal(next.best,p.best);
      assert.notEqual(next.seed,r.seed);
      assert.equal(next.value+next.count+next.bonus+next.clock+next.cooldown,0);
      assert.equal(sum(next.loot),0);
    }
  }
});

test('every goal and station, including the final seal, pays only once even on replay', ()=>{
  const p=full(92), paid=[];
  assert.equal(M.goals.at(-1).target,M.END);
  for(let i=0;i<M.layers.length && p.best<M.END;i++){
    const r=finish(M.start(p),0);
    const expected=M.goals.filter(g=>p.best<g.target && g.target<=r.y);
    const awards=r.events.filter(e=>e.kind==='goal');
    assert.deepEqual(awards.map(e=>e.target),expected.map(g=>g.target));
    assert.equal(r.bonus,sum(expected.map(g=>g.reward)));
    paid.push(...awards.map(e=>e.target));
    const previous=p.cash;
    M.settle(p,r);
    assert.equal(p.cash,previous+r.value+r.bonus);
    assert.equal(p.best,Math.floor(r.y));
    assert.equal(p.start,Math.min(M.layers.length-2,M.zone(p.best)));
    assert.ok(M.valid(p));
  }
  assert.equal(p.best,M.END);
  assert.equal(p.wins,1);
  assert.deepEqual(paid,M.goals.map(g=>g.target));
  assert.equal(new Set(paid).size,paid.length);
  const replay=finish(M.start(p),0);
  assert.equal(replay.y,M.END);
  assert.equal(replay.bonus,0);
  assert.ok(!replay.events.some(e=>e.kind==='goal'));
  M.settle(p,replay);
  assert.equal(p.wins,2);
  assert.ok(M.valid(p));
});

test('a shallower replay keeps the record and does not cash in earlier goals twice', ()=>{
  const p=M.fresh(707);
  const first=finish(M.start(p),0);
  M.settle(p,first);
  const before=structuredClone(p);
  p.start=0;
  const r=M.start(p);
  while(!r.ended && r.clock<first.clock/2) M.tick(r,0,false);
  assert.ok(r.y<before.best);
  assert.equal(M.settle(p,r),true);
  assert.equal(p.best,before.best);
  assert.equal(p.cash,before.cash+r.value);
  assert.equal(p.earnings,before.earnings+r.value);
  assert.deepEqual(p.total,before.total.map((n,i)=>n+r.loot[i]));
  assert.equal(r.bonus,0);
  assert.equal(r.ended,true);
  assert.equal(M.settle(p,r),false);
  assert.ok(M.valid(p));
});

test('instant pulse and recall cannot farm credits before three seconds', ()=>{
  const p=M.fresh(0);
  const before=structuredClone(p);
  const r=M.start(p);
  assert.equal(M.pulse(r),true);
  assert.ok(r.value>0);
  for(let i=0; i<=Math.ceil(3/M.STEP) && r.clock<3; i++){
    assert.equal(M.settle(p,r),false);
    assert.equal(r.ended,false);
    assert.equal(r.settled,false);
    assert.deepEqual(p,before);
    M.tick(r,0);
  }
  assert.ok(r.clock>=3);
  assert.equal(M.settle(p,r),true);
  assert.equal(p.cash,r.value+r.bonus);
  assert.equal(p.runs,1);
  assert.equal(M.settle(p,r),false);
});

test('taking the controls explicitly drops the old autopilot target', ()=>{
  for(const manual of [-1,0,1]){
    const r=M.start(M.fresh(0));
    M.tick(r);
    assert.ok(r.target && !r.target.taken);
    M.tick(r,manual);
    assert.equal(r.target,null);
    M.tick(r);
    assert.ok(r.target && !r.target.taken);
  }
});

test('manual deflection clamps at both walls across every loadout', ()=>{
  for(const [mod,m] of M.mods.entries()) {
    const p={...full(0),best:m.at,runs:mod+1,mod};
    assert.ok(M.valid(p));
    const left=M.start(p), right=M.start(p);
    assert.ok(Object.values(left.s).every(x=>Number.isFinite(x) && x>0));
    let wall=false;
    for(let i=0; i<Math.ceil(left.s.energy/M.STEP) && !left.ended; i++) {
      const before=left.y;
      M.tick(left,-10,true);
      M.tick(right,1,true);
      assert.equal(left.x,-right.x);
      assert.ok(left.x>=-M.LIMIT && left.x<=0);
      assert.ok(left.y>before && left.y<=M.END);
      assert.equal(left.y,right.y);
      assert.ok(Math.abs(left.left+left.clock-left.s.energy)<1e-8);
      if(left.x===-M.LIMIT) wall=true;
    }
    assert.ok(wall);
    assert.ok(left.ended && right.ended);
  }
});

test('render cadence and preview range cannot affect fixed-step gameplay', ()=>{
  const simulate = fps=>{
    const r=M.start(M.fresh(997));
    let steps=0;
    for(let frame=1; !r.ended && frame<=Math.ceil(r.s.energy*fps)+1; frame++){
      M.each(r,r.y-15,r.y+fps,()=>{});
      const due=Math.floor(frame/(fps*M.STEP));
      while(steps<due && !r.ended) {
        M.tick(r,steps%151<30 ? -.6 : null,true);
        steps++;
      }
    }
    assert.ok(r.ended);
    const {rows,...observed}=r;
    return observed;
  };
  const baseline=simulate(60);
  for(const fps of [20,30,75,144]) assert.deepEqual(simulate(fps),baseline);
});
