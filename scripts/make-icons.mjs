// Renders assets/logo.svg to PNG icons with your local Chrome. Run after changing the logo:
//   node scripts/make-icons.mjs
// Outputs: extension/icons/icon-{16,32,48,128}.png and assets/logo.png (512 px, used by the Codex plugin).
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const puppeteer = createRequire(path.join(ROOT, 'server', 'package.json'))('puppeteer-core');
const chrome = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find(p => p && fs.existsSync(p));
if (!chrome) throw new Error('Chrome not found; set CHROME_PATH.');

const svg = fs.readFileSync(path.join(ROOT, 'assets', 'logo.svg'), 'utf8');
const outputs = [
  [16, path.join(ROOT, 'extension', 'icons', 'icon-16.png')],
  [32, path.join(ROOT, 'extension', 'icons', 'icon-32.png')],
  [48, path.join(ROOT, 'extension', 'icons', 'icon-48.png')],
  [128, path.join(ROOT, 'extension', 'icons', 'icon-128.png')],
  [512, path.join(ROOT, 'assets', 'logo.png')],
];
fs.mkdirSync(path.join(ROOT, 'extension', 'icons'), {recursive: true});
const browser = await puppeteer.launch({executablePath: chrome, headless: true});
try {
  const page = await browser.newPage();
  for (const [size, file] of outputs) {
    await page.setViewport({width: size, height: size, deviceScaleFactor: 1});
    await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
    await page.screenshot({path: file, omitBackground: true, clip: {x: 0, y: 0, width: size, height: size}});
    console.log(`wrote ${path.relative(ROOT, file)} (${size}px)`);
  }
} finally {
  await browser.close();
}
