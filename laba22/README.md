# Lab 22 for group 478

See the [screenshots](screenshots) for captured local verification output.

Create a local MySQL database named `group_478` and give a dedicated account privileges on it. The lab also works with MariaDB. From `laba22`, copy `.env.example` to `.env` and enter the database credentials.

```bash
npm ci
npm run demo
npm start
```

Migrations run before the demo or API uses the database. Use `npm run migrate` to apply them explicitly. `npm run migrate:rollback` drops the table created by the most recent migration, including its data. The API listens on port 3022. Try `/api/students?limit=5&offset=0`, `/api/students/stats` and `/api/metrics`. Submit a JSON array to `POST /api/students/batch` to test an atomic insert. Each valid item needs a `name`, `course` from 1 to 6, and `grade` from 0 to 5.
