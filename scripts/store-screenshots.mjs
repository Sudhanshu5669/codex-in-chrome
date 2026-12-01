// Generates the Chrome Web Store screenshots (1280x800) from the real extension:
//   node scripts/store-screenshots.mjs        -> docs/store/screenshot-*.png
// Uses a throwaway Chrome profile and a local demo page, like the test suite.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

import {REPO, setup} from '../tests/harness.mjs';

const OUT = path.join(REPO, 'docs', 'store');
fs.mkdirSync(OUT, {recursive: true});

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>Northwind Travel - Book a trip</title>
<style>
 body{margin:0;font:16px/1.5 system-ui,Segoe UI,sans-serif;background:#f4f6f8;color:#1b2430}
 header{background:#0b3d5c;color:#fff;padding:18px 48px;font-size:22px;font-weight:600}
 main{max-width:760px;margin:40px auto;background:#fff;border-radius:14px;padding:36px 44px;box-shadow:0 6px 24px rgba(0,0,0,.08)}
 h1{margin:0 0 6px;font-size:28px} p.sub{margin:0 0 26px;color:#5b6775}
 label{display:block;margin:16px 0 6px;font-weight:600;font-size:14px}
 input,select{width:100%;box-sizing:border-box;padding:12px 14px;border:1px solid #c9d1da;border-radius:8px;font-size:16px}
 .row{display:flex;gap:18px}.row>div{flex:1}
 button{margin-top:26px;background:#0b7a5f;color:#fff;border:0;border-radius:8px;padding:14px 26px;font-size:17px;font-weight:600;cursor:pointer}
 .ok{display:none;margin-top:22px;padding:14px 18px;background:#e6f6ef;border:1px solid #9ad8bd;border-radius:8px}
</style></head><body>
<header>Northwind Travel</header>
<main><h1>Book your trip</h1><p class="sub">Fill in the details below and we'll find the best fares.</p>
<form id="f" onsubmit="document.getElementById('ok').style.display='block';return false">
 <div class="row"><div><label for="from">From</label><input id="from" placeholder="City or airport"></div>
 <div><label for="to">To</label><input id="to" placeholder="City or airport"></div></div>
 <div class="row"><div><label for="date">Departure</label><input id="date" type="date"></div>
 <div><label for="cls">Cabin</label><select id="cls"><option>Economy</option><option>Premium economy</option><option>Business</option></select></div></div>
 <button type="submit" id="go">Search flights</button>
 <div class="ok" id="ok">Found 14 flights from Mumbai to Lisbon. Cheapest: $612.</div>
</form></main></body></html>`;

const web = http.createServer((_, res) => {
  res.writeHead(200, {'content-type': 'text/html'});
  res.end(PAGE);
});
await new Promise(r => web.listen(38881, '127.0.0.1', r));

const t = await setup({port: 38899, name: 'shots'});
const tool = (n, a) => t.tool(n, a, {quiet: true});
try {
  await tool('pilot_start', {});
  await tool('pilot_open', {url: 'http://127.0.0.1:38881/', snapshot: 'none'});
  await tool('pilot_viewport', {width: 1280, height: 800});
  const snap = (await tool('pilot_snapshot', {})).txt;
  const uid = label => {
    const line = snap.split(String.fromCharCode(10)).find(l => l.includes(`"${label}"`));
    if (!line) throw new Error(`no element labelled ${label} in the snapshot`);
    return line.slice(line.indexOf('[') + 1, line.indexOf(']'));
  };

  // 1: filling in the form, cursor on the field being typed
  await tool('pilot_fill', {uid: uid('From'), value: 'Mumbai', snapshot: 'none'});
  await tool('pilot_fill', {uid: uid('To'), value: 'Lisbon', snapshot: 'none'});
  await tool('pilot_fill', {uid: uid('Departure'), value: '2027-03-14', snapshot: 'none'});
  await tool('pilot_click', {uid: uid('Cabin'), hover: true, snapshot: 'none'});
  await new Promise(r => setTimeout(r, 400));
  let r = await tool('pilot_screenshot', {png: true, maxWidth: 1280, name: 'screenshot-1-fill-form'});
  const first = r.txt.match(/saved (.+?[.]png)/)?.[1];

  // 2: result after submitting
  await tool('pilot_click', {uid: uid('Search flights'), snapshot: 'none'});
  await tool('pilot_wait', {text: 'Found 14 flights'});
  await new Promise(r2 => setTimeout(r2, 500));
  r = await tool('pilot_screenshot', {png: true, maxWidth: 1280, name: 'screenshot-2-result'});
  const second = r.txt.match(/saved (.+?[.]png)/)?.[1];

  for (const [src, name] of [[first, 'screenshot-1-fill-form.png'], [second, 'screenshot-2-result.png']]) {
    if (!src || !fs.existsSync(src)) throw new Error(`screenshot missing for ${name}: ${src}`);
    fs.copyFileSync(src, path.join(OUT, name));
    console.log('wrote', path.join('docs', 'store', name));
  }
} finally {
  web.close();
  await t.finish();
}
