// End-to-end test with the real Codex CLI driving the real extension.
//
//   node tests/codex-e2e.mjs
//
// What it does:
//   1. Starts a throwaway Chrome profile (off-screen) with the extension loaded
//      and a bridge on a test port, exactly like tests/suite.mjs.
//   2. Serves a small form on 127.0.0.1.
//   3. Runs `codex exec` with the codex-in-chrome MCP server injected through
//      `-c` overrides, so ~/.codex/config.toml is never read for it or changed.
//   4. Asks Codex to fill and submit the form, then checks the server really
//      received the values and that Codex reported the confirmation text.
//
// It uses your Codex login and makes one short model call (a few cents of quota).
import {spawn, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

import {REPO, setup} from './harness.mjs';

const BRIDGE_PORT = 38899; // harness default test port
const WEB_PORT = 38880;
const MODEL = process.env.CODEX_E2E_MODEL; // optional override
const TIMEOUT_MS = Number(process.env.CODEX_E2E_TIMEOUT || 240000);

// Spawn without a shell: on Windows `codex.cmd` would re-split the prompt and any
// path containing a space. npm's shim just runs node on @openai/codex/bin/codex.js.
function codexCommand() {
  if (process.platform !== 'win32') return ['codex', []];
  const where = spawnSync('where', ['codex.cmd'], {encoding: 'utf8'}).stdout.split(/\r?\n/)[0].trim();
  const js = where && path.join(path.dirname(where), 'node_modules', '@openai', 'codex', 'bin', 'codex.js');
  if (js && fs.existsSync(js)) return [process.execPath, [js]];
  throw new Error('Could not locate codex.js behind codex.cmd; set up Codex with: npm i -g @openai/codex');
}

const received = [];
const web = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/submit') {
    let body = '';
    req.on('data', c => (body += c));
    req.on('end', () => {
      received.push(Object.fromEntries(new URLSearchParams(body)));
      res.writeHead(200, {'content-type': 'text/html'});
      res.end('<!doctype html><title>Done</title><h1 id="ok">Order #4217 confirmed</h1>');
    });
    return;
  }
  res.writeHead(200, {'content-type': 'text/html'});
  res.end(`<!doctype html><title>Order form</title>
<h1>Order form</h1>
<form method="post" action="/submit">
  <label>Full name <input name="name" type="text"></label>
  <label>Colour <select name="colour"><option>Red</option><option>Blue</option><option>Green</option></select></label>
  <label><input name="news" type="checkbox"> Subscribe to the newsletter</label>
  <button type="submit">Place order</button>
</form>`);
});
await new Promise(r => web.listen(WEB_PORT, '127.0.0.1', r));

const t = await setup({port: BRIDGE_PORT, name: 'codex-e2e'});
// Make sure the extension is up before Codex starts its own server session.
await t.tool('pilot_start', {}, {quiet: true});

const toml = v => JSON.stringify(v);
const overrides = [
  `mcp_servers.codex-in-chrome.command=${toml(process.execPath)}`,
  `mcp_servers.codex-in-chrome.args=[${toml(path.join(REPO, 'server', 'index.mjs'))}]`,
  'mcp_servers.codex-in-chrome.startup_timeout_sec=30',
  'mcp_servers.codex-in-chrome.tool_timeout_sec=120',
  'mcp_servers.codex-in-chrome.default_tools_approval_mode="approve"',
  `mcp_servers.codex-in-chrome.env.CODEX_PILOT_PORT=${toml(String(BRIDGE_PORT))}`,
  `mcp_servers.codex-in-chrome.env.CODEX_PILOT_OUTPUT_DIR=${toml(t.outDir)}`,
];

const prompt =
  `Use only the codex-in-chrome browser tools (pilot_*). Open http://127.0.0.1:${WEB_PORT}/ , ` +
  'type "Ada Lovelace" into the full name field, choose the colour Blue, tick the newsletter checkbox, ' +
  'click "Place order", then reply with exactly the text of the confirmation heading and nothing else.';

const args = ['exec', '--skip-git-repo-check', '--ephemeral', '--json', '-s', 'read-only', '-C', REPO];
if (MODEL) args.push('-m', MODEL);
for (const o of overrides) args.push('-c', o);
args.push(prompt);

console.log('> running codex exec ...');
const events = [];
let stderr = '';
const [codexBin, codexPre] = codexCommand();
const child = spawn(codexBin, [...codexPre, ...args], {stdio: ['ignore', 'pipe', 'pipe']});
let buf = '';
child.stdout.on('data', d => {
  buf += d;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    try {
      if (line) events.push(JSON.parse(line));
    } catch {
      /* non-JSON noise */
    }
  }
});
child.stderr.on('data', d => (stderr += d));
const timer = setTimeout(() => {
  console.log('codex exec timed out');
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F']);
  else child.kill('SIGKILL');
}, TIMEOUT_MS);
const code = await new Promise(r => child.on('close', r));
clearTimeout(timer);

// Tool calls: item.completed events of type mcp_tool_call (field names have varied
// between Codex versions, so match on the serialized event).
const toolCalls = events.filter(e => /mcp_tool_call|mcp__|tool_call/.test(JSON.stringify(e)) && /codex-in-chrome/.test(JSON.stringify(e)));
const toolNames = [...new Set(toolCalls.map(e => JSON.stringify(e).match(/pilot_[a-z_]+/)?.[0]).filter(Boolean))];
const finalMsg = [...events].reverse().map(e => e.item?.text || e.msg?.message || e.message).find(x => typeof x === 'string' && x.trim()) || '';

console.log(`  exit code: ${code}`);
console.log(`  pilot tools used: ${toolNames.join(', ') || '(none)'}`);
console.log(`  final message: ${finalMsg.trim().slice(0, 200)}`);
if (code !== 0 || !toolNames.length) console.log(`  stderr: ${stderr.trim().slice(-800)}`);

t.check('codex exec exited 0', code === 0);
t.check('codex called codex-in-chrome tools', toolNames.length > 0, toolNames.join(','));
t.check('server received exactly one order', received.length === 1, JSON.stringify(received));
t.check('name typed correctly', received[0]?.name === 'Ada Lovelace', received[0]?.name);
t.check('select chose Blue', received[0]?.colour === 'Blue', received[0]?.colour);
t.check('checkbox ticked', received[0]?.news === 'on', String(received[0]?.news));
t.check('codex reported the confirmation heading', /Order #4217 confirmed/.test(finalMsg), finalMsg.slice(0, 80));

web.close();
const ok = await t.finish();
fs.rmSync(path.join(t.outDir, '..'), {recursive: true, force: true});
process.exit(ok ? 0 : 1);
