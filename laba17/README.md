# Lab 17 · Command-line applications

**Волчёк Елизавета Дмитриевна · Group 478**

Use Node.js 24 and run `npm ci` in this directory. The examples below use Git Bash. Run each initialization command in a directory where the target project does not already exist.

## Tasks 1–4

```bash
node task1.js
node task1.js greet Елизавета
node task1.js info
node task1.js unknown
echo $?
node task2.js generate --help
node task2.js generate --type pdf --output report.pdf --verbose
node task2.js generate --dry-run
node task2.js convert -i README.md -o lines.json
node task3.js init
node task3.js init --name example --type cli --typescript --git
echo pipeline | node task3.js init --type web
node task4.js process --files README.md student.js
node task4.js process --files README.md missing.txt > result.json
cat result.json
```

PDF output uses Windows Arial by default. Set `REPORT_FONT` to a Cyrillic-capable TrueType font on other systems. Task 3 records project preferences in a configuration file. Enter a dummy value at the masked prompt. Task 4 writes JSON to stdout when redirected and reports errors on stderr.

## Task 5

Run `npm link` from this directory to register the local command. Alternatively, substitute `node task5-app/bin/cli.js` for `my-cli`.

```bash
my-cli init --name sample --type cli
my-cli build -c sample/config.json --dry-run
my-cli build -c sample/config.json
my-cli test -c sample/config.json
my-cli deploy -c sample/config.json --env staging
npm test
npm run package:win
./dist/my-cli.exe --version
```

Deployment copies the verified build into the project's local `.deploy` directory after confirmation. The Windows build uses esbuild, Node.js single-executable applications and postject. Generated executables and dependency directories are excluded from Git.

[Local execution screenshots](screenshots)
