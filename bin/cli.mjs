#!/usr/bin/env node
// codex-in-chrome CLI.
//   codex-in-chrome                      run the MCP server on stdio (what Codex launches)
//   codex-in-chrome install [flags]      register it with Codex (flags: --allow-tools --agents-md)
//   codex-in-chrome check                diagnose the install
//   codex-in-chrome uninstall            remove what install added
//   codex-in-chrome --version | help
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [cmd, ...rest] = process.argv.slice(2);

const HELP = `Codex in Chrome: let OpenAI Codex work in your own Chrome.

  npx codex-in-chrome install --allow-tools   register with Codex (then add the Chrome extension)
  npx codex-in-chrome check                   diagnose the install
  npx codex-in-chrome uninstall               remove it again
  codex-in-chrome                             run the MCP server (Codex does this itself)

Docs: https://github.com/Sudhanshu5669/codex-in-chrome`;

const subcommands = {install: [], check: ['--check'], uninstall: ['--uninstall']};

if (cmd === '--version' || cmd === '-v') {
  console.log(JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version);
} else if (cmd === 'help' || cmd === '--help' || cmd === '-h') {
  console.log(HELP);
} else if (cmd && Object.hasOwn(subcommands, cmd)) {
  process.argv = [process.argv[0], path.join(ROOT, 'scripts', 'install.mjs'), ...subcommands[cmd], ...rest];
  await import(pathToFileURL(path.join(ROOT, 'scripts', 'install.mjs')).href);
} else if (cmd === undefined || cmd.startsWith('-')) {
  // Server mode. The bundled file ships in the npm package; a git clone runs the source.
  const bundled = path.join(ROOT, 'dist', 'server.mjs');
  const entry = fs.existsSync(bundled) ? bundled : path.join(ROOT, 'server', 'index.mjs');
  await import(pathToFileURL(entry).href);
} else {
  console.error(`Unknown command "${cmd}".\n\n${HELP}`);
  process.exit(1);
}
