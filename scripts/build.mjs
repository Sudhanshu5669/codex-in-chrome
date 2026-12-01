#!/usr/bin/env node
// Build outputs. Run from the repo root:
//   node scripts/build.mjs               bundle the server to dist/server.mjs, then assemble the
//                                        Codex plugin in plugins/codex-in-chrome/ (commit that folder)
//   node scripts/build.mjs --extension   zip the extension for the Chrome Web Store
//                                        (dist/codex-in-chrome-extension-<version>.zip, without the dev `key`)
//
// The bundle has no runtime dependencies (ws, zod and the MCP SDK are inlined), so neither
// `npx codex-in-chrome` nor a Codex plugin needs an `npm install` step. puppeteer-core stays
// external: it only backs the optional separate-browser fallback.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {build} from 'esbuild';
import {zipSync} from 'fflate';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const args = new Set(process.argv.slice(2));
const rel = p => path.relative(ROOT, p).replaceAll('\\', '/');

function sync(file, label) {
  // The version lives in package.json; every shipped copy must match it.
  const text = fs.readFileSync(file, 'utf8');
  const bad = [...text.matchAll(/(?:"version":\s*"|version: ')(\d+\.\d+\.\d+)/g)].filter(m => m[1] !== pkg.version);
  if (bad.length) throw new Error(`${label} (${rel(file)}) has version ${bad[0][1]}, expected ${pkg.version} from package.json`);
}

function checkVersions() {
  sync(path.join(ROOT, 'extension', 'manifest.json'), 'extension manifest');
  sync(path.join(ROOT, 'server', 'package.json'), 'server package');
  sync(path.join(ROOT, 'server', 'index.mjs'), 'server');
}

async function bundleServer() {
  const outfile = path.join(ROOT, 'dist', 'server.mjs');
  await build({
    entryPoints: [path.join(ROOT, 'server', 'index.mjs')],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node18',
    external: ['puppeteer-core', 'bufferutil', 'utf-8-validate'],
    // Bundled CommonJS packages (ws) call require() on Node built-ins.
    banner: {js: "import {createRequire as __cicRequire} from 'node:module';\nconst require = __cicRequire(import.meta.url);"},
    legalComments: 'none',
    logLevel: 'warning',
  });
  const kb = Math.round(fs.statSync(outfile).size / 1024);
  console.log(`bundled ${rel(outfile)} (${kb} KB)`);
  return outfile;
}

function copyDir(from, to, filter = () => true) {
  fs.mkdirSync(to, {recursive: true});
  for (const e of fs.readdirSync(from, {withFileTypes: true})) {
    const a = path.join(from, e.name);
    const b = path.join(to, e.name);
    if (!filter(a)) continue;
    if (e.isDirectory()) copyDir(a, b, filter);
    else fs.copyFileSync(a, b);
  }
}

function buildPlugin(bundle) {
  const dir = path.join(ROOT, 'plugins', 'codex-in-chrome');
  fs.rmSync(dir, {recursive: true, force: true});
  fs.mkdirSync(path.join(dir, 'server'), {recursive: true});
  fs.copyFileSync(bundle, path.join(dir, 'server', 'index.mjs'));
  copyDir(path.join(ROOT, 'skills'), path.join(dir, 'skills'));
  copyDir(path.join(ROOT, 'extension'), path.join(dir, 'extension'));
  fs.mkdirSync(path.join(dir, 'assets'), {recursive: true});
  fs.copyFileSync(path.join(ROOT, 'assets', 'logo.png'), path.join(dir, 'assets', 'logo.png'));
  fs.copyFileSync(path.join(ROOT, 'extension', 'icons', 'icon-128.png'), path.join(dir, 'assets', 'icon.png'));
  fs.copyFileSync(path.join(ROOT, 'LICENSE'), path.join(dir, 'LICENSE'));

  const json = (file, obj) => fs.writeFileSync(path.join(dir, file), `${JSON.stringify(obj, null, 2)}\n`);
  json('plugin.json', {
    $schema: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json',
    name: pkg.name,
    version: pkg.version,
    description: pkg.description,
    author: {name: 'Sudhanshu5669', url: 'https://github.com/Sudhanshu5669'},
    homepage: pkg.homepage,
    repository: 'https://github.com/Sudhanshu5669/codex-in-chrome',
    license: 'MIT',
    keywords: pkg.keywords,
    extensions: {
      'com.openai': {
        interface: {
          displayName: 'Codex in Chrome',
          shortDescription: 'Browse, fill forms and record in your own Chrome',
          longDescription:
            'Lets Codex work inside your own Chrome in a dedicated tab group, using your logins: search, click, type, upload, read pages, debug, take screenshots and record video. Needs the Codex in Chrome browser extension.',
          developerName: 'Sudhanshu5669',
          category: 'Productivity',
          capabilities: ['Read', 'Write'],
          composerIcon: './assets/icon.png',
          logo: './assets/logo.png',
        },
      },
    },
  });
  json('mcp.json', {
    $schema: 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json',
    mcpServers: {
      'codex-in-chrome': {
        type: 'stdio',
        command: 'node',
        args: ['${PLUGIN_ROOT}/server/index.mjs'],
        cwd: '${PLUGIN_ROOT}',
        env: {CODEX_PILOT_GROUP: 'Codex', CODEX_PILOT_COLOR: 'green'},
      },
    },
  });
  console.log(`assembled ${rel(dir)}/ (plugin.json, mcp.json, server/, skills/, extension/, assets/)`);
}

function buildExtensionZip() {
  const src = path.join(ROOT, 'extension');
  const files = {};
  const walk = d => {
    for (const e of fs.readdirSync(d, {withFileTypes: true})) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else {
        let data = fs.readFileSync(p);
        if (path.relative(src, p) === 'manifest.json') {
          // The pinned `key` is for load-unpacked builds only; the store assigns its own ID.
          const m = JSON.parse(data.toString('utf8'));
          delete m.key;
          data = Buffer.from(`${JSON.stringify(m, null, 2)}\n`);
        }
        files[path.relative(src, p).replaceAll('\\', '/')] = new Uint8Array(data);
      }
    }
  };
  walk(src);
  fs.mkdirSync(path.join(ROOT, 'dist'), {recursive: true});
  const out = path.join(ROOT, 'dist', `codex-in-chrome-extension-${pkg.version}.zip`);
  fs.writeFileSync(out, zipSync(files, {level: 9}));
  console.log(`zipped ${rel(out)} (${Object.keys(files).length} files, ${Math.round(fs.statSync(out).size / 1024)} KB, manifest key removed)`);
}

checkVersions();
if (args.has('--extension')) buildExtensionZip();
else buildPlugin(await bundleServer());
