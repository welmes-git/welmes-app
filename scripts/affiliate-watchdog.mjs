import {pathToFileURL} from 'node:url';
import fs from 'node:fs/promises';
import path from 'node:path';
import {AffiliateWatchdogError, checkAffiliateWatchdog, checkAffiliateSurfaces, nextWatchdogState, deliverWatchdogNotification} from './lib/affiliate-watchdog.mjs';

export {AffiliateWatchdogError, checkAffiliateWatchdog};

async function main() {
  try {
    if (process.env.WELMES_WATCHDOG_STATE_FILE) {
      const file = process.env.WELMES_WATCHDOG_STATE_FILE;
      let previous;
      try { previous = JSON.parse(await fs.readFile(file, 'utf8')); }
      catch (error) { if (error.code !== 'ENOENT') throw new AffiliateWatchdogError('WATCHDOG_STATE_INVALID'); }
      const checks = await checkAffiliateSurfaces();
      const {state, healthy, notification} = nextWatchdogState(previous, checks);
      await fs.mkdir(path.dirname(file), {recursive: true});
      const save = async () => {
        await fs.writeFile(file + '.tmp', JSON.stringify(state) + '\n', {mode: 0o600});
        await fs.rename(file + '.tmp', file);
      };
      await save();
      if (notification) {
        await deliverWatchdogNotification(notification, checks);
        state.incident[notification.kind + '_sent'] = true;
        await save();
      }
      console.log(JSON.stringify({healthy, checks, incident: state.incident?.id || null, notification: notification?.kind || null}));
      if (!healthy) process.exitCode = 1;
      return;
    }
    console.log(JSON.stringify(await checkAffiliateWatchdog()));
  } catch (error) {
    const code = error instanceof AffiliateWatchdogError ? error.code : 'WATCHDOG_REQUEST_FAILED';
    console.error(JSON.stringify({healthy: false, error_code: code}));
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
