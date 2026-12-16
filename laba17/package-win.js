const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const esbuild = require('esbuild');
const { inject } = require('postject');

async function pack() {
  fs.mkdirSync('dist', { recursive: true });
  esbuild.buildSync({ entryPoints: ['task5-app/bin/cli.js'], bundle: true, platform: 'node', outfile: 'dist/app.cjs' });
  fs.writeFileSync('dist/sea.json', JSON.stringify({
    main: 'dist/app.cjs', output: 'dist/app.blob', disableExperimentalSEAWarning: true
  }));
  execFileSync(process.execPath, ['--experimental-sea-config=dist/sea.json']);
  fs.copyFileSync(process.execPath, 'dist/my-cli.exe');
  await inject('dist/my-cli.exe', 'NODE_SEA_BLOB', fs.readFileSync('dist/app.blob'), {
    sentinelFuse: 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2'
  });
}
pack().catch(error => { console.error(error.message); process.exitCode = 1; });
