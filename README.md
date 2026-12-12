# Loading Schedule

A React loading schedule table built with Vite and a Neon PostgreSQL backend.

## Run locally

Set `DATABASE_URL` in `.env` using the connection string from Neon. Do not commit
`.env` or expose this value in client-side code.

```sh
npm install
npm run dev
```

The development command starts both the Vite app and API server. The first run
creates the schedule tables in the configured database. The latest saved
schedule loads automatically when the app opens.

Create a production build with `npm run build`, then run `npm start`.