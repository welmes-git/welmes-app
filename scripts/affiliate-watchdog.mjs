import {pathToFileURL} from 'node:url';
import {AffiliateWatchdogError, checkAffiliateWatchdog} from './lib/affiliate-watchdog.mjs';

export {AffiliateWatchdogError, checkAffiliateWatchdog};

async function main() {
  try {
    console.log(JSON.stringify(await checkAffiliateWatchdog()));
  } catch (error) {
    const code = error instanceof AffiliateWatchdogError ? error.code : 'WATCHDOG_REQUEST_FAILED';
    console.error(JSON.stringify({healthy: false, error_code: code}));
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
