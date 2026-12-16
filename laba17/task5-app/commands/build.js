const project = require('../services/project');
module.exports = cli => cli.command('build').description('Build the project module')
  .option('-c, --config <path>', 'Configuration file', 'config.json')
  .option('--dry-run', 'Preview the output path')
  .action(async options => console.log(await project.build(options)));
