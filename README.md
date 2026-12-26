# Projects

Each project has its own folder, setup instructions and dependencies.

## [Ange La Nail Studio](./ange-la-nail/)

Clients can browse designs, request quotes, book studio or home visits and review completed appointments. The owner dashboard manages the salon, and Steward’s website enquiry form saves requests to a separate inbox.

To run the studio locally with Node.js 24, start in this repository’s top folder.

```sh
cd ange-la-nail
npm start
```

Open the [salon](http://127.0.0.1:4173/), [dashboard](http://127.0.0.1:4173/admin) or [Steward’s form](http://127.0.0.1:4173/steward). A fresh checkout creates a separate local database. See the [owner guide](./ange-la-nail/README.md) for first sign-in and the [hosting guide](./ange-la-nail/HOSTING.md) for deployment.

Use `ange-la-nail` as the Vercel **Root Directory** for this project. Keep credentials, customer records and backups out of Git.
