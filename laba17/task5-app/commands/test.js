const project = require('../services/project');
module.exports = cli => cli.command('test').description('Check the built module')
  .option('-c, --config <path>', 'Configuration file', 'config.json')
  .action(async options => console.log(await project.test(options)));
