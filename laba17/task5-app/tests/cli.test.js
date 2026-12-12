const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { validateName, source } = require('../services/project');
let cwd;
beforeEach(() => { cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'lab17-')); });
afterEach(() => fs.rmSync(cwd, { recursive: true, force: true }));
function run(...args) {
  return spawnSync(process.execPath, [path.join(__dirname, '../bin/cli.js'), ...args], { cwd, encoding: 'utf8' });
}
test.each(['demo', 'cli-478', 'lab_17'])('accepts %s', name => expect(validateName(name)).toBe(name));
test.each(['../outside', '', 'x/y', '.'])('rejects %s', name => expect(() => validateName(name)).toThrow());
test('includes the group', () => expect(source({ name: 'demo' })).toContain('478'));
test('help', () => expect(run('--help').stdout).toContain('deploy'));
test('version', () => expect(run('--version').stdout.trim()).toBe('1.0.0'));
test('unknown command', () => expect(run('unknown').status).toBe(1));
test('missing configuration', () => expect(run('build').stderr).toContain('config.json'));
test('dry run creates no files', () => {
  expect(run('init', '-n', 'demo').status).toBe(0);
  expect(run('build', '-c', 'demo/config.json', '--dry-run').stdout).toContain('DRY-RUN');
  expect(fs.existsSync(path.join(cwd, 'demo/dist'))).toBe(false);
});
test('refuses to overwrite a project', () => {
  run('init', '-n', 'demo');
  expect(run('init', '-n', 'demo').status).toBe(1);
});
test('build, test and deploy', () => {
  expect(run('init', '-n', 'demo').status).toBe(0);
  for (const command of ['build', 'test']) expect(run(command, '-c', 'demo/config.json').status).toBe(0);
  expect(run('deploy', '-c', 'demo/config.json', '--force').status).toBe(0);
  expect(fs.existsSync(path.join(cwd, 'demo/.deploy/staging/demo.js'))).toBe(true);
});
