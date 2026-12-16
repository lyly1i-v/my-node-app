# Lab 24 for group 478

See the [screenshots](screenshots) for captured local verification output.

From `laba24`, run `npm ci` and copy `.env.example` to `.env`. Use the replica set from lab 23 and generate a local value for `JWT_SECRET`.

```bash
node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))'
npm start
```

The API listens on port 3024. Open `/api-docs` for the OpenAPI interface. Run `npm run coverage` with the replica set available. Integration tests create an isolated database and remove it after the run. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the local `.env` before running `npm run seed-admin`. For the container setup, run `docker compose up --build` with `JWT_SECRET` set in `.env`.

The screenshots use a local MongoDB instance. The GitHub workflow defines the integration and image-build steps for lab 24. Registry and staging deployment require an environment and destination.
