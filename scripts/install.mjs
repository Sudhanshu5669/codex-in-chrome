#!/usr/bin/env node
// Installs Codex in Chrome for OpenAI Codex (CLI, IDE extension and desktop app
// all read the same ~/.codex/config.toml).
//
//   npx codex-in-chrome install              same thing, from the npm package (no clone needed)
//   node scripts/install.mjs                 register the MCP server + the browsing skill
//   node scripts/install.mjs --allow-tools   also pre-approve this server's tools (no prompt per browser step)
//   node scripts/install.mjs --agents-md     also add the short rules block to ~/.codex/AGENTS.md
//   node scripts/install.mjs --check         diagnose the install (read-only)
//   node scripts/install.mjs --uninstall     remove everything the installer added
//
// What it touches, and nothing else:
//   ~/.codex/config.toml                    one marked block: [mcp_servers.codex-in-chrome]
//   ~/.agents/skills/codex-in-chrome        a link to skills/codex-in-chrome (in this repo, or in the stable copy below)
//   ~/.codex/codex-in-chrome/               npm-package mode only: a copy of the bundled server, extension and skill
//                                           (stable paths that survive npx cache cleanups)
//   ~/.codex/AGENTS.md                      one marked block (only with --agents-md)
// CODEX_HOME is honoured. config.toml and AGENTS.md are backed up before the first change.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CODEX_HOME = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
const CONFIG = path.join(CODEX_HOME, 'config.toml');
const AGENTS_MD = path.join(CODEX_HOME, 'AGENTS.md');
const SKILLS_DIR = process.env.CODEX_SKILLS_DIR || path.join(os.homedir(), '.agents', 'skills');
const SKILL_LINK = path.join(SKILLS_DIR, 'codex-in-chrome');
const read = file => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/^﻿/, '') : '');
const SERVER = 'codex-in-chrome';
// Two ways to run this file: from a git clone (server/ source present) or from the
// npm package (only the bundled dist/server.mjs). The package copy goes to a stable folder.
const FROM_REPO = fs.existsSync(path.join(ROOT, 'server', 'index.mjs'));
const PKG = JSON.parse(read(path.join(ROOT, 'package.json')) || '{}');
const INSTALL_DIR = path.join(CODEX_HOME, 'codex-in-chrome');
const MANAGED_MARK = path.join(INSTALL_DIR, '.managed-by-codex-in-chrome');
const SERVER_ENTRY = FROM_REPO ? path.join(ROOT, 'server', 'index.mjs') : path.join(INSTALL_DIR, 'server', 'index.mjs');
const EXTENSION_PATH = FROM_REPO ? path.join(ROOT, 'extension') : path.join(INSTALL_DIR, 'extension');
const SKILL_SRC = FROM_REPO ? path.join(ROOT, 'skills', 'codex-in-chrome') : path.join(INSTALL_DIR, 'skills', 'codex-in-chrome');
const PORT = Number(process.env.CODEX_PILOT_PORT || 38955);
const args = new Set(process.argv.slice(2));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const TOML_BEGIN = '# >>> codex-in-chrome (managed by scripts/install.mjs; edit freely, re-run installs to refresh) >>>';
const TOML_END = '# <<< codex-in-chrome <<<';
const MD_BEGIN = '<!-- >>> codex-in-chrome (managed by scripts/install.mjs) >>> -->';
const MD_END = '<!-- <<< codex-in-chrome <<< -->';

const step = msg => console.log(`\n> ${msg}`);

// Paths on Windows are full of backslashes: use a TOML literal string when
// possible, and a (JSON-compatible) basic string otherwise.
const tomlString = s => (/['\r\n]/.test(s) ? JSON.stringify(s) : `'${s}'`);

function backupOnce(file) {
  const bak = `${file}.codex-in-chrome.bak`;
  if (fs.existsSync(file) && !fs.existsSync(bak)) fs.copyFileSync(file, bak);
}

// Replace the managed block in `text` (or append it); returns the new text.
function upsertBlock(text, begin, end, body) {
  const block = `${begin}\n${body.trimEnd()}\n${end}\n`;
  const i = text.indexOf(begin);
  const j = text.indexOf(end);
  if (i >= 0 && j > i) return text.slice(0, i) + block + text.slice(j + end.length).replace(/^\r?\n/, '');
  const sep = text.length === 0 ? '' : text.endsWith('\n') ? '\n' : '\n\n';
  return `${text}${sep}${block}`;
}

function removeBlock(text, begin, end) {
  const i = text.indexOf(begin);
  const j = text.indexOf(end);
  if (i < 0 || j < i) return {text, removed: false};
  const before = text.slice(0, i).replace(/\n+$/, '\n');
  const after = text.slice(j + end.length).replace(/^\r?\n/, '');
  return {text: (before + (after && before ? '\n' : '') + after) || '', removed: true};
}

// A second [mcp_servers.codex-in-chrome] table makes config.toml invalid and
// Codex refuses to start, so never add one next to a hand-written copy.
function hasUnmanagedServer(text) {
  const {text: rest} = removeBlock(text, TOML_BEGIN, TOML_END);
  return new RegExp(`^\\s*\\[mcp_servers\\.("?)${SERVER}\\1(\\.|\\])`, 'm').test(rest);
}

function mcpBlock() {
  const lines = [
    `[mcp_servers.${SERVER}]`,
    `command = ${tomlString(process.execPath)}`,
    `args = [${tomlString(SERVER_ENTRY)}]`,
    'startup_timeout_sec = 30',
    // pilot_wait and screen recording can legitimately run longer than the 60 s default.
    'tool_timeout_sec = 180',
  ];
  if (args.has('--allow-tools')) lines.push('default_tools_approval_mode = "approve"');
  lines.push('', `[mcp_servers.${SERVER}.env]`, 'CODEX_PILOT_GROUP = "Codex"', 'CODEX_PILOT_COLOR = "green"');
  if (PORT !== 38955) lines.push(`CODEX_PILOT_PORT = "${PORT}"`);
  return lines.join('\n');
}

function agentsBlock() {
  return read(path.join(ROOT, 'rules', 'AGENTS.md')).trim();
}

// npm-package mode: the files Codex runs and Chrome loads must outlive the npx cache, so copy them.
function installPayload() {
  const dist = path.join(ROOT, 'dist', 'server.mjs');
  if (!fs.existsSync(dist)) {
    console.error(`${dist} is missing. This package is incomplete; reinstall it (npx codex-in-chrome@latest install).`);
    process.exit(1);
  }
  // Only replace a folder this installer made: someone may have cloned or put files there.
  if (fs.existsSync(INSTALL_DIR) && !fs.existsSync(MANAGED_MARK) && fs.readdirSync(INSTALL_DIR).length) {
    console.error(`${INSTALL_DIR} already exists and was not created by this installer. Move or remove it and re-run.`);
    process.exit(1);
  }
  fs.rmSync(INSTALL_DIR, {recursive: true, force: true});
  fs.mkdirSync(path.join(INSTALL_DIR, 'server'), {recursive: true});
  // Marked first, so a copy that fails halfway can still be replaced by the next run.
  fs.writeFileSync(MANAGED_MARK, `${PKG.version || ''}\n`);
  fs.copyFileSync(dist, path.join(INSTALL_DIR, 'server', 'index.mjs'));
  for (const d of ['extension', 'skills']) fs.cpSync(path.join(ROOT, d), path.join(INSTALL_DIR, d), {recursive: true});
}

function linkSkill() {
  fs.mkdirSync(SKILLS_DIR, {recursive: true});
  if (fs.existsSync(SKILL_LINK) || isLink(SKILL_LINK)) {
    if (isLink(SKILL_LINK)) fs.unlinkSync(SKILL_LINK);
    else {
      console.error(`${SKILL_LINK} already exists and is not a link. Remove it and re-run.`);
      process.exit(1);
    }
  }
  fs.symlinkSync(SKILL_SRC, SKILL_LINK, process.platform === 'win32' ? 'junction' : 'dir');
}

function isLink(p) {
  try {
    return fs.lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
}

async function bridgeStatus() {
  try {
    const res = await fetch(`http://127.0.0.1:${PORT}/health`, {signal: AbortSignal.timeout(1500)});
    return await res.json();
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
if (args.has('--check')) {
  let bad = 0;
  const line = (ok, label, hint = '') => {
    console.log(`${ok ? ' ok ' : 'FAIL'}  ${label}${!ok && hint ? `\n        -> ${hint}` : ''}`);
    if (!ok) bad++;
  };
  const major = Number(process.versions.node.split('.')[0]);
  line(major >= 18, `Node ${process.versions.node}`, 'Node 18 or newer is required');
  const cx = spawnSync('codex --version', {shell: true, encoding: 'utf8'});
  line(cx.status === 0, `codex CLI: ${(cx.stdout || '').trim() || 'not found'}`, 'Install Codex (npm i -g @openai/codex). The desktop app and IDE extension work without the CLI.');
  if (FROM_REPO) line(fs.existsSync(path.join(ROOT, 'server', 'node_modules', '@modelcontextprotocol')), 'server dependencies installed', 'run: node scripts/install.mjs');
  else line(fs.existsSync(SERVER_ENTRY), `bundled server installed at ${SERVER_ENTRY}`, 'run: npx codex-in-chrome@latest install');
  const cfg = read(CONFIG);
  const registered = cfg.includes(TOML_BEGIN) || hasUnmanagedServer(cfg);
  line(registered, `registered in ${CONFIG}`, 'run: node scripts/install.mjs');
  if (registered) {
    const m = cfg.match(new RegExp(`\\[mcp_servers\\.${SERVER}\\][\\s\\S]*?args = \\[(.*)\\]`));
    const serverPath = m && m[1].replace(/^['"]|['"]$/g, '');
    line(!serverPath || serverPath === SERVER_ENTRY || fs.existsSync(serverPath), 'registered server path exists', 'the files moved: re-run the installer');
    console.log(`      tool approval: ${/default_tools_approval_mode\s*=\s*"approve"/.test(cfg) ? 'pre-approved' : 'asks per tool (re-run with --allow-tools to pre-approve)'}`);
  }
  line(fs.existsSync(path.join(SKILL_LINK, 'SKILL.md')), `skill linked at ${SKILL_LINK}`, 'run: node scripts/install.mjs');
  const health = await bridgeStatus();
  console.log(
    health
      ? `      bridge on :${PORT}: up, extension ${health.connected ? 'CONNECTED' : 'not connected (load the extension in chrome://extensions, then click its icon)'}`
      : `      bridge on :${PORT}: not running (normal while Codex is closed; it starts with Codex or the first browser tool call)`,
  );
  const ff = spawnSync('ffmpeg -hide_banner -version', {stdio: 'ignore', shell: true});
  console.log(`      ffmpeg: ${ff.status === 0 ? 'found (mp4/gif recordings)' : 'not found (recordings fall back to .avi)'}`);
  console.log(bad ? `\n${bad} problem(s).` : '\nAll good.');
  process.exit(bad ? 1 : 0);
}

if (args.has('--uninstall')) {
  const cfg = read(CONFIG);
  const r = removeBlock(cfg, TOML_BEGIN, TOML_END);
  if (r.removed) {
    backupOnce(CONFIG);
    fs.writeFileSync(CONFIG, r.text);
    step(`Removed the codex-in-chrome block from ${CONFIG}`);
  } else if (hasUnmanagedServer(cfg)) {
    console.log(`\nNote: ${CONFIG} has a hand-written [mcp_servers.${SERVER}] table. Remove it yourself (or: codex mcp remove ${SERVER}).`);
  }
  const md = removeBlock(read(AGENTS_MD), MD_BEGIN, MD_END);
  if (md.removed) {
    backupOnce(AGENTS_MD);
    fs.writeFileSync(AGENTS_MD, md.text);
    step(`Removed the codex-in-chrome block from ${AGENTS_MD}`);
  }
  if (isLink(SKILL_LINK)) {
    fs.unlinkSync(SKILL_LINK); // a link only points at this repo: never delete the repo
    step(`Removed ${SKILL_LINK}`);
  }
  if (fs.existsSync(MANAGED_MARK)) {
    fs.rmSync(INSTALL_DIR, {recursive: true, force: true}); // only the copy the installer made
    step(`Removed ${INSTALL_DIR}`);
  }
  console.log(`
Done. Also remove the extension: chrome://extensions > Codex in Chrome > Remove, then restart Codex.
${FROM_REPO ? `This folder (${ROOT}) can now be deleted.` : ''}
`);
  process.exit(0);
}

// --- install ---------------------------------------------------------------
if (Number(process.versions.node.split('.')[0]) < 18) {
  console.error(`Node 18 or newer is required (found ${process.version}).`);
  process.exit(1);
}

const cfg = read(CONFIG);
if (hasUnmanagedServer(cfg)) {
  console.error(
    `${CONFIG} already has a [mcp_servers.${SERVER}] table that this installer did not write.\n` +
      `Remove it first (codex mcp remove ${SERVER}) and run the installer again.`,
  );
  process.exit(1);
}

if (FROM_REPO) {
  step('Installing server dependencies');
  const r = spawnSync(`${npm} install --omit=dev --no-audit --no-fund`, {cwd: path.join(ROOT, 'server'), stdio: 'inherit', shell: true});
  if (r.status !== 0) process.exit(r.status ?? 1);
} else {
  step(`Copying the bundled server, extension and skill to ${INSTALL_DIR}`);
  installPayload();
}

step(`Registering the MCP server in ${CONFIG}`);
fs.mkdirSync(CODEX_HOME, {recursive: true});
backupOnce(CONFIG);
fs.writeFileSync(CONFIG, upsertBlock(cfg, TOML_BEGIN, TOML_END, mcpBlock()));
console.log(args.has('--allow-tools') ? '  tools pre-approved (default_tools_approval_mode = "approve")' : '  Codex will ask before browser steps (use --allow-tools to skip the prompts)');

step(`Linking the skill at ${SKILL_LINK}`);
linkSkill();

if (args.has('--agents-md')) {
  step(`Adding the rules block to ${AGENTS_MD}`);
  backupOnce(AGENTS_MD);
  fs.writeFileSync(AGENTS_MD, upsertBlock(read(AGENTS_MD), MD_BEGIN, MD_END, agentsBlock()));
}

const ff = spawnSync('ffmpeg -hide_banner -version', {stdio: 'ignore', shell: true});
console.log(`\nffmpeg: ${ff.status === 0 ? 'found (recordings saved as mp4)' : 'not found (recordings fall back to .avi; install ffmpeg for mp4)'}`);

console.log(`
Done. Two one-time steps:
  1. Add the extension to Chrome: install "Codex in Chrome" from the Chrome Web Store (when listed), or
     open chrome://extensions, turn on Developer mode, click "Load unpacked" and pick:
       ${EXTENSION_PATH}${process.platform === 'darwin' ? '\n     (In the folder picker, press Cmd+Shift+G and paste that path: macOS hides folders starting with a dot.)' : ''}
  2. Restart Codex (CLI session, IDE extension or desktop app) so it loads the new MCP server.
The extension badge shows ON once Codex has connected. Verify any time with: ${FROM_REPO ? "node scripts/install.mjs --check" : "npx codex-in-chrome check"}
`);
