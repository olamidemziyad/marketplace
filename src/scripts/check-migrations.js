'use strict';

const fs = require('fs');
const path = require('path');

const migrationsDir = path.resolve(__dirname, '..', 'migrations');
const migrationFileRegex = /^\d{14}-[a-z0-9-]+\.js$/;

if (!fs.existsSync(migrationsDir)) {
  console.error(`Migrations directory not found: ${migrationsDir}`);
  process.exit(1);
}

const files = fs
  .readdirSync(migrationsDir, { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
  .map((entry) => entry.name)
  .sort();

const errors = [];
const timestamps = new Set();

for (const file of files) {
  if (!migrationFileRegex.test(file)) {
    errors.push(`invalid migration filename: ${file} (expected: YYYYMMDDHHmmss-description.js)`);
  }

  const timestamp = file.slice(0, 14);
  if (timestamps.has(timestamp)) {
    errors.push(`duplicate migration timestamp: ${timestamp} (${file})`);
  }
  timestamps.add(timestamp);
}

if (errors.length > 0) {
  console.error('Migration check failed');
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exit(1);
}

console.log(`Migration check passed for ${files.length} migration files.`);
