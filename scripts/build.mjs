import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');

const COPY_ITEMS = [
  'assets',
  'background',
  'content',
  'shared',
  'rules',
  'icons',
  'README.md',
  'CHANGELOG.md',
];

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

function buildTarget(targetName, manifestFile) {
  const outDir = path.join(dist, targetName);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  for (const item of COPY_ITEMS) {
    const src = path.join(root, item);
    if (fs.existsSync(src)) {
      copyRecursive(src, path.join(outDir, item));
    }
  }
  fs.copyFileSync(path.join(root, manifestFile), path.join(outDir, 'manifest.json'));
  console.log(`Built ${targetName} -> ${outDir}`);
}

buildTarget('chrome', 'manifest.json');
buildTarget('firefox', 'manifest.firefox.json');
