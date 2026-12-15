'use strict';
// Optional UI regression suite. Requires Playwright and installed Chrome.
// Runs against the real, unbundled file in a temporary browser context.
const assert = require('node:assert/strict');
const {readFile} = require('node:fs/promises');
const {pathToFileURL} = require('node:url');
const {resolve} = require('node:path');
const {chromium} = require('playwright');
const M = require('../src/model');

const url = pathToFileURL(resolve(__dirname,'..','index.html')).href;
const errors=[];
async function open(browser, options){
  const context=await browser.newContext({...options,acceptDownloads:true});
  const page=await context.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',msg=>{ if(msg.type()==='error') errors.push(msg.text()); });
  page.on('requestfailed',req=>errors.push(req.url()));
  await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'));
  await page.goto(url);
  await page.locator('#ready').waitFor();
  return page;
}

// Each wake delivers at most the game's normal 250 ms frame cap.
async function advance(page,seconds){
  for(let n=0;n<seconds*4;n++) await page.clock.fastForward(250);
}
const save = page=>page.evaluate(()=>Profile.load().game);
const settings = page=>page.evaluate(()=>Profile.load().settings);
const reload = async page=>{ await page.reload(); await page.locator('#ready').waitFor(); };
const go = (page,action,scope='#panel')=>page.locator(scope+' [data-go="'+action+'"]').first();
const choose = (page,n)=>page.locator('#panel [data-go=choose][data-id="'+n+'"]');
async function upload(page,content){
  const chooser=page.waitForEvent('filechooser');
  await go(page,'import').click();
  await (await chooser).setFiles({name:'profile.json',mimeType:'application/json',buffer:Buffer.from(content)});
}

async function desktop(browser){
  const page=await open(browser,{viewport:{width:1366,height:768}});
  const text=q=>page.locator(q).innerText();
  const panel=action=>go(page,action).click();
  assert.equal(await text('#wallet'),'0');
  await go(page,'stations','#ready').click();
  assert.ok(await choose(page,1).isDisabled());
  await panel('close');
  await go(page,'routes','#ready').click();
  await choose(page,1).click();
  assert.equal((await save(page)).route,1);
  await page.keyboard.press('Space');
  await page.keyboard.down('ArrowLeft');
  await advance(page,.25);
  assert.match(await text('#pilot'),/Ручное/);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('Space');
  await advance(page,.25);
  assert.ok(await go(page,'pulse','#active').isDisabled());
  assert.ok(Number(await page.locator('#gain').getAttribute('data-value'))>0);
  assert.match(await text('#pilot'),/По прямой/);
  await page.keyboard.press('Escape');
  assert.equal(await text('#title'),'Пауза');
  assert.ok(await go(page,'return').isDisabled());
  const energy=await text('#seconds');
  await advance(page,2);
  assert.equal(await text('#seconds'),energy);
  await panel('resume');
  await go(page,'auto','#active').click();
  await advance(page,16);
  assert.equal(await text('#title'),'Новый рекорд!');
  const first=await save(page);
  assert.equal(first.runs,1);
  assert.ok(first.total[0]>0 && first.best>=M.goals[0].target);
  await panel('shop');
  await page.locator('[data-go=buy][data-id="0"]').click();
  const upgraded=await save(page);
  assert.equal(upgraded.levels[0],1);
  assert.equal(upgraded.cash,first.cash-M.cost(first,0));
  await reload(page);
  assert.deepEqual(await save(page),upgraded);
  await go(page,'atlas','header').click();
  assert.equal(await page.locator('.item:not(.unknown)').count(),upgraded.total.filter(Boolean).length);
  await panel('close');
  console.log('OK: launch, steering, pulse, pause, report, purchase, reload and ore atlas');

  await go(page,'settings','header').click();
  await page.locator('[data-setting=muted]').check();
  await page.locator('[data-setting=music]').press('Home');
  const prefs=await settings(page);
  assert.ok(prefs.muted && prefs.auto && prefs.music===0);
  const download=page.waitForEvent('download');
  await panel('export');
  const file=await readFile(await (await download).path(),'utf8');
  assert.deepEqual(JSON.parse(file),{game:upgraded,settings:prefs});
  await panel('reset');
  await panel('apply');
  assert.equal((await save(page)).runs,0);
  await go(page,'settings','header').click();
  await upload(page,'{}');
  await page.locator('#status').filter({hasText:'Не удалось'}).waitFor();
  assert.equal((await save(page)).runs,0);
  await upload(page,file);
  await panel('apply');
  await reload(page);
  assert.deepEqual(await save(page),upgraded);
  assert.deepEqual(await settings(page),prefs);
  console.log('OK: settings, download, reset, invalid file rejection and import');

  // The final descent is played from a late-game save through the normal importer.
  const station=M.layers.length-2;
  const deep={...upgraded,best:M.layers[station].from,levels:M.upgrades.map(u=>u.max)};
  await go(page,'settings','header').click();
  await upload(page,JSON.stringify({game:deep,settings:prefs}));
  await panel('apply');
  await go(page,'stations','#ready').click();
  await choose(page,station).click();
  assert.equal(Number(await text('#depth')),deep.best);
  await go(page,'shop','header').click();
  await panel('mods');
  await choose(page,station).click();
  assert.equal((await save(page)).mod,station);
  await panel('launch');
  await advance(page,M.stats(deep).energy+1);
  assert.ok(await page.locator('#panel .end').isVisible());
  const final=await save(page);
  assert.equal(final.wins,1);
  assert.equal(final.best,M.END);
  assert.equal(final.runs,deep.runs+1);
  await reload(page);
  assert.deepEqual(await save(page),final);
  console.log('OK: station, loadout, final seal and persistence after victory');
  await page.context().close();
}

async function mobile(browser){
  const page=await open(browser,{hasTouch:true,isMobile:true,viewport:{width:390,height:844},deviceScaleFactor:2});
  async function checkBounds(selector){
    const clipped=await page.locator(selector).evaluateAll(nodes=>nodes.filter(node=>{
      const b=node.getBoundingClientRect();
      return b.width && (b.left< -1 || b.right>innerWidth+1 || b.top< -1 || b.bottom>innerHeight+1);
    }).map(n=>n.dataset.go||n.className));
    assert.deepEqual(clipped,[]);
  }
  for(const [width,height] of [[320,640],[844,390],[390,844]]){
    await page.setViewportSize({width,height});
    await checkBounds('header button,.hud,#ready button');
  }
  await go(page,'launch','#ready').tap();
  await go(page,'pulse','#active').tap();
  await advance(page,4);
  await checkBounds('#active button');
  await go(page,'pause','#active').tap();
  await go(page,'return').tap();
  assert.equal((await save(page)).runs,1);
  await go(page,'shop').tap();
  assert.ok(await page.locator('#panel').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
  await go(page,'close').tap();
  assert.ok(await page.locator('#ready').isVisible());
  await go(page,'settings','header').tap();
  await page.locator('[data-setting=repeat]').check();
  await go(page,'close').tap();
  await go(page,'launch','#ready').tap();
  const duration=M.stats(await save(page)).energy;
  await advance(page,duration+6);
  assert.ok(await page.locator('#active').isVisible());
  assert.equal((await save(page)).runs,2);
  await advance(page,duration);
  await go(page,'stopRepeat').tap();
  await advance(page,6);
  assert.ok(await page.locator('#panel').isVisible());
  assert.equal((await settings(page)).repeat,false);
  assert.equal((await save(page)).runs,3);
  console.log('OK: mobile viewport, touch controls, early return, workshop and repeat toggle');
  await page.context().close();
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    await desktop(browser);
    await mobile(browser);
    assert.deepEqual(errors,[]);
    console.log('OK: no failed requests, page exceptions or console errors');
  }finally{ await browser.close(); }
})().catch(err=>{ console.error(err,...errors); process.exitCode=1; });
