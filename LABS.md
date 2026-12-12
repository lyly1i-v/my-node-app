# Node.js labs 19–24

Group 478. Run the examples with Node.js 24 from Git Bash.

Screenshots of local checks are available for [19](laba19/screenshots), [20](laba20/screenshots), [21](laba21/screenshots), [22](laba22/screenshots), [23](laba23/screenshots), and [24](laba24/screenshots).

| Lab | Topic | Entry point |
| --- | --- | --- |
| [19](laba19) | EventEmitter and EventBus | `node task1.js` through `node task5.js` |
| [20](laba20) | HTTP requests and routing | `node server.js` |
| [21](laba21) | Node.js streams | `node task1.js` through `node task5.js` |
| [22](laba22) | MySQL and Koa | `npm run demo`, `npm start` |
| [23](laba23) | MongoDB and Koa | `npm run demo`, `npm start` |
| [24](laba24) | Users REST API | `npm start`, `npm run coverage` |

## Lab 19

Run the scripts from `laba19`. Run `node task3.js --unhandled` for the expected nonzero exit. With task 5 running, use `curl -i http://127.0.0.1:3019/metrics`.

## Lab 20

From `laba20`, run `node server.js` and send requests to port 3020. Use `curl -i` to see headers, `curl -N http://localhost:3020/stream` for streamed chunks and `curl --path-as-is` if checking traversal rejection. Static output is available at `/static/index.html`.

For HTTPS on port 3443, create a local development certificate and pass it to the server.

```bash
openssl req -x509 -newkey rsa:2048 -nodes -days 7 -subj '/CN=localhost' \
  -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1' -keyout tls-key.pem -out tls-cert.pem
TLS_KEY=tls-key.pem TLS_CERT=tls-cert.pem node server.js
```

From another terminal, run `curl --cacert tls-cert.pem https://localhost:3443/about`. Press Ctrl+C to stop the servers.

## Lab 21

Run the scripts from `laba21`. Run `TIMEOUT_MS=5 node task5.js` to demonstrate cancellation before running `node task5.js` again to produce the complete CSV and error log.

## Lab 22

Create a local MySQL database named `group_478` and give a dedicated account privileges on it. The lab also works with MariaDB. From `laba22`, copy `.env.example` to `.env` and enter the database credentials.

```bash
npm ci
npm run demo
npm start
```

Migrations run before the demo or API uses the database. Use `npm run migrate` to apply them explicitly. `npm run migrate:rollback` drops the table created by the most recent migration, including its data. The API listens on port 3022. Try `/api/students?limit=5&offset=0`, `/api/students/stats` and `/api/metrics`. Submit a JSON array to `POST /api/students/batch` to test an atomic insert. Each valid item needs a `name`, `course` from 1 to 6, and `grade` from 0 to 5.

## Lab 23

Start a local single-node MongoDB replica set named `rs0`, then copy `.env.example` to `.env` inside `laba23`. Adjust `MONGO_URI` if the server is on another port. To initialize a local instance started with `mongod --replSet rs0`, run the following in `mongosh`.

```javascript
rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27017" }] })
```

Run `npm ci`, `npm run demo`, and `npm start`. The API listens on port 3023. The WebSocket endpoint is `ws://127.0.0.1:3023/ws`. Keep it connected while creating, updating, or deleting a student to receive a notification.

## Lab 24

From `laba24`, run `npm ci` and copy `.env.example` to `.env`. Use the replica set from lab 23 and generate a local value for `JWT_SECRET`.

```bash
node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))'
npm start
```

The API listens on port 3024. Open `/api-docs` for the OpenAPI interface. Run `npm run coverage` with the replica set available. Integration tests create an isolated database and remove it after the run. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the local `.env` before running `npm run seed-admin`. For the container setup, run `docker compose up --build` with `JWT_SECRET` set in `.env`.

The screenshots for labs 22–24 use local database instances. The GitHub workflow defines the integration and image-build steps for lab 24. Registry and staging deployment require an environment and destination.
