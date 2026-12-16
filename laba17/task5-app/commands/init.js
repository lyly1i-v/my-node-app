const project = require('../services/project');
module.exports = cli => cli.command('init').description('Create a project')
  .requiredOption('-n, --name <name>').option('-t, --type <type>', 'Project type', 'cli')
  .action(async options => console.log(await project.init(options)));
