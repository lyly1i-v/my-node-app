function report(error) {
  console.error(process.env.NODE_ENV === 'development' ? error.stack || error : error.message || String(error));
  process.exitCode = 1;
}
module.exports = { report };
