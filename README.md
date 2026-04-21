# gator

A command-line RSS feed aggregator. Add feeds, follow them, let the background
aggregator fetch new posts on a schedule, then browse the latest entries
without ever leaving your terminal.

Built in TypeScript on top of [Drizzle ORM](https://orm.drizzle.team/) and
PostgreSQL.

## Features

- Multi-user: each person has their own follow list
- Add any RSS 2.0 feed by URL
- A polite, single-at-a-time aggregator that respects a user-defined interval
- Posts are deduplicated by URL, so re-scraping is idempotent
- A `browse` command that joins the posts from feeds you follow, newest first

## Prerequisites

You'll need the following installed locally:

- **[Node.js](https://nodejs.org/) 20+** (a `.nvmrc` is included)
- **[PostgreSQL](https://www.postgresql.org/) 14+** running somewhere you can
  reach (local, Docker, a managed service — whatever works)

## Installation

```bash
git clone https://github.com/aarontaylor/blogagg.git
cd blogagg
npm install
```

## Configuration

gator reads its configuration from `~/.gatorconfig.json` (in your home
directory). Create it by hand before you run any command:

```json
{
  "db_url": "postgres://USER:PASSWORD@localhost:5432/gator?sslmode=disable",
  "current_user_name": "placeholder"
}
```

Notes:

- `db_url` is the full Postgres connection string pointing at the database
  you want gator to use. Create an empty database first
  (`createdb gator` works if you have `psql`).
- `current_user_name` has to be a non-empty string, but the value doesn't
  matter on first run — it gets overwritten the moment you `register` or
  `login`.

## Database setup

gator uses Drizzle migrations. Apply them once before running anything else:

```bash
npm run migrate
```

If you change `src/lib/db/schema.ts` later, regenerate the migration with
`npm run generate`, then run `npm run migrate` again.

## Usage

Every command is invoked via `npm start`:

```bash
npm start <command> [args...]
```

### Command reference

| Command | Args | Description |
| --- | --- | --- |
| `register` | `<name>` | Create a new user and log in as them |
| `login` | `<name>` | Switch to an existing user |
| `users` | — | List all users; the current one is marked `(current)` |
| `reset` | — | Delete all users (and, via cascades, everything else). Useful for testing |
| `addfeed` | `<name> <url>` | Create a feed **and** follow it. Requires being logged in |
| `feeds` | — | List every feed in the database with its owner |
| `follow` | `<url>` | Follow an existing feed you don't own |
| `unfollow` | `<url>` | Stop following a feed |
| `following` | — | Show the feeds the current user follows |
| `agg` | `<interval>` | Run the aggregator forever, fetching the oldest feed every `<interval>`. Ctrl-C to stop |
| `browse` | `[limit]` | Show the latest posts from feeds you follow. `limit` defaults to `2` |

The `<interval>` for `agg` accepts units: `30s`, `5m`, `1h`, `500ms`.

### Example session

```bash
# First-time setup
npm start register alice
npm start addfeed "Hacker News" https://hnrss.org/frontpage
npm start addfeed "TechCrunch" https://techcrunch.com/feed/

# Start collecting (runs until Ctrl-C). One feed per tick, oldest-first.
npm start agg 40s

# In another terminal, see what's been collected
npm start browse        # last 2 posts
npm start browse 20     # last 20 posts

# A second user can share feeds without re-adding them
npm start register bob
npm start follow https://hnrss.org/frontpage
npm start browse 5
```

## How it works

- **Aggregator**: `agg` runs on an interval. Each tick calls
  `getNextFeedToFetch`, which orders feeds by `last_fetched_at asc nulls first`
  — so feeds that have never been fetched go first, and after that the oldest
  fetch wins. Only one feed is fetched per tick on purpose, so multiple feeds
  stagger naturally.
- **Deduplication**: `posts.url` is `UNIQUE`. `createPost` uses
  `ON CONFLICT DO NOTHING`, so re-scraping is safe and silent. The aggregator
  reports "N new posts saved" vs. total seen.
- **Date parsing**: RSS `pubDate` is usually RFC 822 but sometimes ISO 8601
  or missing. gator accepts any format `new Date()` understands and falls
  back to `NULL` otherwise — a broken `pubDate` never costs you the post.
- **browse**: joins `posts → feeds → feed_follows` and filters by the current
  user, so you only see posts from feeds you actually follow.

## Development

```
src/
├── commands/        # One file per top-level CLI command
├── lib/
│   ├── db/
│   │   ├── schema.ts           # Drizzle table definitions
│   │   ├── migrations/         # Generated SQL (check these in)
│   │   └── queries/            # Typed DB access layer
│   ├── rss.ts                  # RSS fetch + parse
│   └── time.ts                 # Duration parsing (`5m`, `1h`, ...)
├── config.ts        # ~/.gatorconfig.json reader/writer
├── middleware.ts    # middlewareLoggedIn wraps per-user handlers
└── index.ts         # Command registry + entry point
```

### Scripts

| Script | What it does |
| --- | --- |
| `npm start` | Run the CLI via `tsx` |
| `npm run generate` | Generate a new Drizzle migration from schema changes |
| `npm run migrate` | Apply pending migrations |

## License

MIT
