'use strict';

// Run with node tests/campaign.js. No browser, saves, starting cash or simulated rewards.
const assert = require('node:assert/strict');
const M = require('../src/model.js');
const seeds = [0, 1, 123, 4879, 16245, 870412, 0x1234abcd, 0xffffffff];
const standard = [2.5, 1.3, 1, 1, .6, .6];
const cheapest = [1, 1, 1, 1, 1, 1];
const passive = [2, 1.3, 1, 1, 0, 0];

// Rank affordable upgrades by weighted cost. Every rank costs its full price.
function shop(profile, weights) {
  let bought = 0;
  for (;;) {
    let best = Infinity, choice = -1;
    for (const [i, weight] of weights.entries()) {
      const price = M.cost(profile, i);
      if (weight && price <= profile.cash && price/weight < best) {
        best = price/weight;
        choice = i;
      }
    }
    if (choice < 0) return bought;
    assert.ok(M.buy(profile, choice));
    bought++;
  }
}

function dive(p, auto) {
  const r = M.start(p);
  const budget = Math.ceil(r.s.energy/M.STEP) + 1;
  for (let i=0; i<budget && !r.ended; i++) M.tick(r, null, auto);
  assert.ok(r.ended && r.value>0, 'empty or endless descent');
  if (!auto) assert.equal(r.pulses, 0);
  assert.ok(M.settle(p, r));
  assert.ok(M.valid(p));
  return r;
}

function campaign(seed, {name, weights=standard, route=0, mod=0, auto=true}) {
  const p = M.fresh(seed);
  p.route = route;
  const label = name + ' seed ' + seed;
  const layers = M.layers.slice(0, -1).map(()=>0);
  let idle=0, longest=0, first=0, bonus=0;
  while (!p.wins && p.runs<150) {
    if (p.best>=M.mods[mod].at) p.mod=mod;
    layers[p.start]++;
    bonus += dive(p, auto).bonus;
    if (p.wins) break;
    const purchases = shop(p, weights);
    if (p.runs===1) first=purchases;
    idle = purchases ? 0 : idle+1;
    longest = Math.max(longest, idle);
  }
  assert.equal(p.best, M.END, label);
  assert.equal(p.wins, 1, label);
  assert.equal(bonus, M.goals.reduce((sum,g)=>sum+g.reward, 0), label);
  assert.ok(first>0, 'no first upgrade: '+label);
  assert.ok(longest<=4, 'purchase drought: '+label);
  assert.ok(layers.every(n=>n>0 && n<=35), 'station pacing: '+label);
  assert.ok(p.runs>=45 && p.runs<=(auto?105:140), 'campaign pacing: '+label);
  if (!mod && !route && auto) {
    assert.ok(p.runs>=60 && p.runs<=95, label);
    assert.ok(Math.max(...layers) <= 2.5*Math.min(...layers), 'difficulty spike: '+label);
  }
  return {runs:p.runs, minutes:p.time/60, first, longest, layers};
}

// Full deflection incurs the largest travel penalty. Even without ore or a
// pulse, the first milestone must cover the cheapest upgrade.
const fresh = M.fresh(0);
const firstDive = M.start(fresh);
for(let i=0; i<=Math.ceil(firstDive.s.energy/M.STEP) && !firstDive.ended; i++) {
  M.tick(firstDive, -1, false);
}
assert.ok(firstDive.ended && firstDive.bonus>=Math.min(...M.upgrades.map((_,i)=>M.cost(fresh,i))));

const plans = [
  {name:'Баланс'},
  {name:'Сначала дешёвые', weights:cheapest},
  {name:'Без импульса', auto:false, weights:passive},
  {name:'Дешёвые без импульса', auto:false, weights:cheapest},
  ...M.mods.slice(1).map((m,i)=>({name:m.name,mod:i+1})),
  {name:'Маршрут 1', route:1},
  {name:'Маршрут 2', route:2}
];
const results = plans.map(plan=>{
  const data = seeds.map(seed=>campaign(seed,plan));
  const range = key=>{
    const list = data.map(row=>row[key]);
    return Math.min(...list)+'–'+Math.max(...list);
  };
  const mean = fn=>(data.reduce((sum,row)=>sum+fn(row),0)/data.length).toFixed(1);
  return {
    'Стратегия':plan.name, 'Спуски':range('runs'), 'Минуты игры':mean(d=>d.minutes),
    'Спуски по слоям':data[0].layers.map((_,i)=>mean(d=>d.layers[i])).join(' / '),
    'Первые покупки':range('first'), 'Макс. подряд без покупок':Math.max(...data.map(d=>d.longest))
  };
});
console.table(results);

// Worst loadouts must not require a lucky pulse when the hangar is complete.
for (const seed of seeds) for (const mod of M.mods.keys()) for (const route of [0,1,2]) {
  const start = M.layers.length-2;
  const p = {...M.fresh(seed), start, mod, route, best:M.layers[start].from,
    levels:M.upgrades.map(u=>u.max)};
  assert.equal(dive(p,false).y, M.END, 'final station: '+[seed,mod,route].join('/'));
}
console.log('Кампании: '+plans.length*seeds.length+'. Финальные спуски без импульса: '+seeds.length*M.mods.length*3+'.');
