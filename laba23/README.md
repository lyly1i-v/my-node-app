# Lab 23 for group 478

See the [screenshots](screenshots) for captured local verification output.

Start a local single-node MongoDB replica set named `rs0`, then copy `.env.example` to `.env` inside `laba23`. Adjust `MONGO_URI` if the server is on another port. To initialize a local instance started with `mongod --replSet rs0`, run the following in `mongosh`.

```javascript
rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27017" }] })
```

Run `npm ci`, `npm run demo`, and `npm start`. The API listens on port 3023. The WebSocket endpoint is `ws://127.0.0.1:3023/ws`. Keep it connected while creating, updating, or deleting a student to receive a notification.
