// Developer utility: vendor the exact font subsets used by this app.
import { mkdir, writeFile } from 'node:fs/promises';
const directory = new URL('../public/fonts/', import.meta.url);
await mkdir(directory, { recursive: true });
const endpoint = 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400..700&family=Manrope:wght@400..800&family=Noto+Sans+Kannada:wght@400..700&display=swap';
const response = await fetch(endpoint, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' } });
if (!response.ok) throw new Error(`Font CSS request failed: ${response.status}`);
const css = await response.text();
const output = []; let index = 0;
for (const [, subset, block] of css.matchAll(/\/\* ([^*]+) \*\/\s*(@font-face\s*\{[\s\S]*?\})/g)) {
  if (!['latin', 'kannada'].includes(subset.trim())) continue;
  const url = block.match(/url\(([^)]+)\)/)?.[1];
  if (!url) continue;
  const asset = await fetch(url);
  if (!asset.ok) throw new Error(`Font asset request failed: ${asset.status}`);
  const filename = `font-${index++}.woff2`;
  await writeFile(new URL(filename, directory), Buffer.from(await asset.arrayBuffer()));
  output.push(`/* ${subset} */\n${block.replace(url, `/fonts/${filename}`)}`);
}
if (index < 3) throw new Error('Expected font subsets were not returned.');
await writeFile(new URL('../src/fonts.css', import.meta.url), output.join('\n'));
for (const name of ['dmsans', 'manrope', 'notosanskannada']) {
  const license = await fetch(`https://raw.githubusercontent.com/google/fonts/main/ofl/${name}/OFL.txt`);
  if (!license.ok) throw new Error(`License not found for ${name}`);
  await writeFile(new URL(`${name}-OFL.txt`, directory), await license.text());
}
console.log(`Vendored ${index} font subsets with licenses.`);
