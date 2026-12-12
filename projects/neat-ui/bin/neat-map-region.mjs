#!/usr/bin/env node
// `npx neat-map-region`: cuts an app's own map tiles for `neat-map` with Planetiler. `--help` says
// how; map-region/main.mjs does it. A mistake of the user's ends with a message and exit code 1,
// anything else with its stack; Ctrl-C (or a SIGTERM) removes the command's temporary folders
// before it exits.
import { main } from './map-region/main.mjs';
import { RegionError } from './map-region/args.mjs';
import { removeTempDirsSync } from './map-region/temp.mjs';

for (const [signal, code] of [
  ['SIGINT', 130],
  ['SIGTERM', 143],
]) {
  process.on(signal, () => {
    removeTempDirsSync();
    process.exit(code);
  });
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  removeTempDirsSync();
  if (error instanceof RegionError) {
    console.error(`neat-map-region: ${error.message}`);
  } else {
    console.error(error);
  }
  process.exitCode = 1;
}
