// পুরো গেম একটা index.html ফাইলে প্যাক করে, ডাবল ক্লিকেই চলে।  node build.mjs
import { build } from 'esbuild';
import fs from 'fs';

const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', charset: 'utf8' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');

const dir = 'node_modules/@fontsource/baloo-da-2/files';
const ranges = { bengali: 'U+0951-0952,U+0964-0965,U+0980-09FE,U+200C-200D,U+20B9,U+25CC', latin: 'U+0000-00FF,U+2013-2014,U+2018-201D,U+2022,U+2026' };
let fonts = '';
for (const [set, range] of Object.entries(ranges)) for (const w of [600, 800])
  fonts += `@font-face{font-family:"Baloo Da 2";font-weight:${w === 600 ? '400 600' : '700 800'};src:url(data:font/woff2;base64,${fs.readFileSync(`${dir}/baloo-da-2-${set}-${w}-normal.woff2`).toString('base64')}) format("woff2");unicode-range:${range}}\n`;

const html = fs.readFileSync('src/index.html', 'utf8').replace('/*FONTS*/', () => fonts).replace('<!--GAME-->', () => `<script>${js}</script>`);
fs.writeFileSync('index.html', html);
console.log('built', (html.length / 1024).toFixed(0) + ' KB');
