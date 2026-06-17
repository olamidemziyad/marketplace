'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const scanRoots = [
  path.join(root),
  path.resolve(root, '..', 'tests'),
];

const ignoredDirs = new Set(['node_modules', '.git']);
const filesToCheck = [];

const walk = (dirPath) => {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (ignoredDirs.has(entry.name)) continue;
      walk(path.join(dirPath, entry.name));
      continue;
    }

    if (entry.isFile() && entry.name.endsWith('.js')) {
      filesToCheck.push(path.join(dirPath, entry.name));
    }
  }
};

for (const base of scanRoots) {
  if (fs.existsSync(base)) {
    walk(base);
  }
}

const errors = [];

for (const filePath of filesToCheck) {
  try {
    const source = fs.readFileSync(filePath, 'utf8');
    new vm.Script(source, { filename: filePath });
  } catch (error) {
    errors.push({ filePath, error: error.message });
  }
}

if (errors.length) {
  console.error('Syntax check failed');
  for (const err of errors) {
    console.error(`- ${err.filePath}: ${err.error}`);
  }
  process.exit(1);
}

console.log(`Syntax check passed for ${filesToCheck.length} files.`);
