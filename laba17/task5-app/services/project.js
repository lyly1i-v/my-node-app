const fs = require('node:fs/promises');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

function validateName(name) {
  if (!/^[a-z][a-z0-9_-]*$/i.test(name)) throw Error('Invalid project name');
  return name;
}
function source(config) {
  const name = validateName(config.name);
  return 'module.exports = ' + JSON.stringify({ name, type: config.type, group: '478' }) + ';\n';
}
async function init({ name, type }) {
  validateName(name);
  await fs.mkdir(name);
  const config = { name, type, group: '478' };
  await fs.writeFile(path.join(name, 'config.json'), JSON.stringify(config, null, 2), { flag: 'wx' });
  return 'Created ' + name + ' for group 478';
}
async function target(configFile) {
  const config = JSON.parse(await fs.readFile(configFile, 'utf8'));
  const name = validateName(config.name);
  const root = path.dirname(configFile);
  return { config, root, file: path.join(root, 'dist', name + '.js') };
}
async function build({ config, dryRun }) {
  const { file, config: project } = await target(config);
  if (dryRun) return '[DRY-RUN] Would build ' + file;
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, source(project));
  return 'Built ' + file;
}
async function test({ config }) {
  const { file, config: project } = await target(config);
  const content = await fs.readFile(file, 'utf8');
  new vm.Script(content);
  assert.equal(content, source(project), 'Build does not match the project configuration');
  return 'Passed syntax and configuration checks for ' + file;
}
async function deploy({ config, env, force }) {
  if (!force) throw Error('Deployment requires confirmation');
  await test({ config });
  const { root, file } = await target(config);
  const folder = path.join(root, '.deploy', validateName(env));
  await fs.mkdir(folder, { recursive: true });
  await fs.copyFile(file, path.join(folder, path.basename(file)));
  return 'Published locally to ' + folder;
}
module.exports = { validateName, source, init, build, test, deploy };
