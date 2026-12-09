import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const migrationDir = path.join(root, 'supabase', 'migrations');
const files = readdirSync(migrationDir)
  .filter((name) => /^\d{8,14}_.+\.sql$/.test(name))
  .sort();

const errors = [];
const versions = new Map();
let previous = '';

for (const file of files) {
  const version = file.split('_', 1)[0];
  if (versions.has(version)) errors.push(`duplicate migration version ${version}: ${versions.get(version)}, ${file}`);
  versions.set(version, file);
  if (previous && file <= previous) errors.push(`migration filenames are not strictly ordered: ${previous} then ${file}`);
  previous = file;

  const sql = readFileSync(path.join(migrationDir, file), 'utf8');
  if (!sql.trim()) errors.push(`empty migration: ${file}`);
  if (/^\s*\\i\s/m.test(sql)) errors.push(`psql include is not portable in migration: ${file}`);
}

if (!files.length) errors.push('no timestamped migrations found');

if (errors.length) {
  console.error('Migration preflight failed:');
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`Migration preflight passed: ${files.length} ordered migrations (${files[0]} .. ${files.at(-1)})`);
