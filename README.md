# Loading Schedule

A React loading schedule table built with Vite and a Neon PostgreSQL backend.

## Run locally

Set `DATABASE_URL` in `.env` using the connection string from Neon, with
`sslmode=verify-full` in its query parameters. This keeps the current full
certificate and hostname verification behavior explicit and avoids the
`pg-connection-string` SSL mode warning. Do not commit `.env` or expose this
value in client-side code.

```sh
npm install
npm run dev
```

The development command starts both the Vite app and API server. The first run
creates the schedule tables in the configured database. The latest saved
schedule loads automatically when the app opens.

Create a production build with `npm run build`, then run `npm start`.

## Deploy to Vercel

The Vercel CLI is available as a project development dependency. Set
`DATABASE_URL` in the Vercel project's Environment Variables for each
environment you plan to use. The API function creates the schedule tables on
its first request, just like the local server.

```sh
npx vercel
npx vercel --prod
```

The first command links the project and creates a preview deployment. The
second deploys to production. Never put the database connection string in
client-side code or commit it to the repository.