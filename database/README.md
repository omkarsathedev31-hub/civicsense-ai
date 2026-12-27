# Database

CivicSense AI uses PostgreSQL. The schema has one source: `backend/prisma/schema.prisma`. Changes are applied through the migrations in `backend/prisma/migrations`.

| File | Purpose |
|---|---|
| `create-database.sql` | Creates the login role and two databases: `civicsense` and `civicsense_test` |
| `schema.sql` | The complete SQL for reading and for the report. Do not run it by hand; use the migrations |

Useful commands, from the `backend` folder:

| Command | Effect |
|---|---|
| `npm run db:migrate` | Applies all migrations |
| `npm run db:seed` | Adds demonstration accounts and 15 sample complaints, only when no complaint exists |
| `npm run db:create-admin` | Creates the first administrator of a real installation, without demonstration data |
| `npx prisma studio` | Opens a table viewer in the browser |
| `npx prisma migrate reset` | **Deletes all data**, then applies the migrations again |

The backend tests erase `civicsense_test` on every run. They refuse to start when the test address equals the main address.

Backup and restore:

```bash
pg_dump -U civicsense -Fc -f civicsense.dump civicsense
```

```bash
pg_restore -U civicsense -d civicsense --clean civicsense.dump
```

Photos are not in the database. Back up the `backend/uploads` folder together with it.
