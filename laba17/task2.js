#!/usr/bin/env node
const { Command, Option } = require('commander');
const fs = require('node:fs/promises');
const { finished } = require('node:stream/promises');
const { createWriteStream } = require('node:fs');
const student = require('./student');
const cli = new Command().name('my-cli').version('1.0.0')
  .description('Lab 17 reports for group 478').option('-v, --verbose', 'Show progress');

async function save(options, render) {
  const file = options.output;
  if (options.dryRun) return console.log('[DRY-RUN] Would write', file);
  if (cli.opts().verbose) console.error('Writing', file);
  await render(file, options.force ? 'w' : 'wx');
  console.log('Saved', file);
}

cli.command('generate').description('Generate a group report')
  .addOption(new Option('-t, --type <type>', 'Report format').choices(['html', 'json', 'csv', 'pdf']).default('html'))
  .option('-o, --output <path>', 'Output path').option('-f, --force', 'Overwrite an existing file')
  .option('--dry-run', 'Preview without writing')
  .action(async options => {
    options.output ??= './output.' + options.type;
    const text = 'Lab 17 | Group 478 | ' + student.student;
    const formats = {
      html: '<!doctype html><meta charset="utf-8"><h1>' + text + '</h1>',
      csv: 'lab,group,student\n17,478,' + student.student + '\n',
      json: JSON.stringify(student, null, 2)
    };
    await save(options, async (file, flag) => {
      if (options.type !== 'pdf') return fs.writeFile(file, formats[options.type], { flag });
      const PDFDocument = require('pdfkit');
      const doc = new PDFDocument();
      const font = process.env.REPORT_FONT || 'C:/Windows/Fonts/arial.ttf';
      doc.font(font).fontSize(16).text(text);
      const stream = createWriteStream(file, { flags: flag });
      doc.pipe(stream);
      doc.end();
      await finished(stream);
    });
  });
cli.command('convert').description('Convert a text file to a JSON array of lines')
  .requiredOption('-i, --input <path>').requiredOption('-o, --output <path>')
  .option('-f, --force').option('--dry-run')
  .action(options => save(options, async (file, flag) => {
    const lines = (await fs.readFile(options.input, 'utf8')).split(/\r?\n/);
    await fs.writeFile(file, JSON.stringify(lines, null, 2), { flag });
  }));
cli.parseAsync().catch(error => { console.error(error.message); process.exitCode = 1; });
