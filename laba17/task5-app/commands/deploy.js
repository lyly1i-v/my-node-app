const project = require('../services/project');
const { createInterface } = require('node:readline/promises');
module.exports = cli => cli.command('deploy').description('Copy a verified build to a local deployment folder')
  .option('-c, --config <path>', 'Configuration file', 'config.json')
  .option('--env <name>', 'Local environment', 'staging')
  .option('-f, --force', 'Confirm deployment')
  .action(async options => {
    if (!options.force) {
      const prompt = createInterface({ input: process.stdin, output: process.stderr });
      try {
        const answer = await prompt.question('Deploy locally to ' + options.env + '? (y/N) ');
        options.force = /^y(es)?$/i.test(answer.trim());
      } finally { prompt.close(); }
    }
    console.log(await project.deploy(options));
  });
