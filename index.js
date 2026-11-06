const http = require('http');
function calculatePi() {
let pi = 0;
let sign = 1;
let denominator = 1;

for (let i=0; i<2000; i++) {
pi += sign * (4/denominator);
sign = -sign;
denominator += 2;
}
return pi.toFixed(3);
}
 
const server = http.createServer((req, res) => {
res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });

const fio = "Волчёк Елизавета Дмитриевна";
const group = '478';
const piValue = calculatePi();

res.end('
<h1>${fio}</h1>
<h1>${group}<h1>
<h1>${piValue}<h1>
');
});
const PORT = 3000;
server.listen(PORT, () => {
console.log(`Сервер запущен на http://localhost:${PORT}`);
});
