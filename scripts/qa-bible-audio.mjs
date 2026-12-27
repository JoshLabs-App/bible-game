#!/usr/bin/env node
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const url=process.argv[2] || 'http://127.0.0.1:5198/bible.html';
const deadline=Date.now()+20*60_000;
let manifest;
while(Date.now()<deadline) {try {manifest=JSON.parse(await readFile('public/newtestament/audio-published.json','utf8')); if(Object.keys(manifest).length===224) break;} catch {} await new Promise(r=>setTimeout(r,5000));}
assert.equal(Object.keys(manifest||{}).length,224,'Published manifest incomplete');
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});
const report={url,samples:[],errors:[],speechSynthesis:'not tested'};
try {
 const context=await browser.newContext();
 await context.addInitScript(()=>{const Native=window.Audio; window.__audios=[]; window.Audio=function(...args){const a=new Native(...args);window.__audios.push(a);return a};window.Audio.prototype=Native.prototype;});
 const page=await context.newPage();
 page.on('pageerror', e=>report.errors.push(e.message));
 const responses=[]; page.on('response',r=>{if(/\.mp3(?:\?|$)/.test(r.url())) responses.push({url:r.url(),status:r.status()});});
 await page.goto(url,{waitUntil:'domcontentloaded'});await page.locator('#speak').waitFor({timeout:30000});
 async function play(id) {
  const index=await page.evaluate(()=>window.__audios.length); await page.locator('#speak').click();
  await page.waitForFunction(i=>{let a=window.__audios[i]; return a && !a.paused && a.readyState>=2 && a.currentTime>0.3 && a.buffered.length>0},index,{timeout:30000});
  const data=await page.evaluate(i=>{const a=window.__audios[i];return {src:a.currentSrc,seconds:a.duration,currentTime:a.currentTime,buffered:a.buffered.length,active:window.__audios.filter(x=>!x.paused).length}},index);
  assert.equal(data.src,new URL(manifest[id].src,url).href,`wrong source ${data.src}`);assert.equal(data.active,1,'concurrent audio');
  await page.evaluate(i=>{let a=window.__audios[i];a.currentTime=Math.min(a.duration*0.7,a.duration-1)},index);
  await page.waitForFunction(i=>{let a=window.__audios[i];return !a.seeking && a.currentTime>a.duration*0.65 && !a.paused},index,{timeout:30000});
  data.seek=await page.evaluate(i=>window.__audios[i].currentTime,index);
  const range=await context.request.get(data.src,{headers:{Range:'bytes=1000-1999'}});data.rangeStatus=range.status();data.contentRange=range.headers()['content-range'];assert.equal(data.rangeStatus,206);assert.match(data.contentRange,/^bytes 1000-1999\//);
  const hit=responses.filter(r=>r.url===data.src);assert.ok(hit.length && hit.every(r=>r.status<400),`media response failed ${JSON.stringify(hit)}`);data.responses=hit.map(x=>x.status);
  report.samples.push({id,...data});return index;
 }
 async function stopped(index,label){await page.waitForFunction(i=>window.__audios[i].paused,index,{timeout:5000});const state=await page.evaluate(i=>({paused:window.__audios[i].paused,active:window.__audios.filter(x=>!x.paused).length}),index);assert.equal(state.active,0,label);return state;}
 let i=await play('luke-1-1');await page.locator('#speak').click();report.samples.at(-1).stopButton=await stopped(i,'stop button');
 i=await play('luke-1-1');await page.locator('[data-beat="1"]').click();report.samples.at(-1).beatChange=await stopped(i,'beat switch');
 await page.locator('[data-beat="0"]').click();i=await play('luke-1-1');await page.selectOption('#chapter-select','24');report.samples.at(-1).chapterChange=await stopped(i,'chapter switch');
 i=await play('luke-24-1');await page.locator('#catalog').click();await page.locator('[data-book="ACT"]').click();report.samples.at(-1).bookChange=await stopped(i,'book switch');
 await page.selectOption('#chapter-select','28');i=await play('acts-28-1');await page.locator('#speak').click();report.samples.at(-1).stopButton=await stopped(i,'stop button');
 assert.equal(report.errors.length,0,JSON.stringify(report.errors));
 console.log(JSON.stringify(report,null,2));
} catch(e){console.error(JSON.stringify(report,null,2));throw e;} finally {await browser.close();}
