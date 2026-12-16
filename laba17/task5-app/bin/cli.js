#!/usr/bin/env node
const { Command } = require('commander');
const { report } = require('../utils/logger');
process.on('uncaughtException', error => { report(error); process.exit(1); });
process.on('unhandledRejection', error => { report(error); process.exit(1); });
const cli = new Command().name('my-cli').description('Lab 17 project tools for group 478').version('1.0.0');
require('../commands/init')(cli);
require('../commands/build')(cli);
require('../commands/test')(cli);
require('../commands/deploy')(cli);
cli.parseAsync().catch(report);
