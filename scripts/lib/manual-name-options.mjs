import { normalizeSourceName } from './product-name-i18n.mjs';

/** Validate before authenticating or reading the catalogue. */
export function parseManualNameArgs(argv = []) {
  const [command, ...args] = argv;
  if (!command || command === '--help') return { command: 'help' };
  if (!['export', 'apply'].includes(command)) throw new Error('Use export or apply');
  const result = { command, size: 200, dryRun: false, file: null };
  for (const arg of args) {
    if (arg === '--dry-run' && command === 'apply') result.dryRun = true;
    else if (arg.startsWith('--size=') && command === 'export') {
      result.size = Number(arg.slice('--size='.length));
      if (!Number.isSafeInteger(result.size) || result.size < 1 || result.size > 1000)
        throw new Error('--size must be an integer between 1 and 1000');
    } else if (!arg.startsWith('-') && command === 'apply' && !result.file) result.file = arg;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (command === 'apply' && !result.file) throw new Error('apply requires a translations.json file');
  return result;
}

export function manualNameExportLine(product) {
  const brand = String(product.brand ?? '').replace(/\s+/g, ' ').trim();
  return `${product.id}\t${brand}\t${normalizeSourceName(product.name)}`;
}
