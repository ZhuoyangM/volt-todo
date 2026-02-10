# Volt Todo

A one-page React to-do list app with a bold, focused UI. Now with persistent database storage powered by SQLite.

## Features
- Add, complete, and delete tasks
- Filter by All, Active, Done
- Clear completed or reset the list
- Persistent storage in SQLite database
- Automatic migration from localStorage

## Setup

### Install Dependencies
```bash
npm install
```

### Run the Server
```bash
npm start
```

The server will start on port 3000 by default. Open http://localhost:3000 in your browser.

### Development Mode
For development with auto-restart on file changes:
```bash
npm run dev
```

## Configuration

The application can be configured using environment variables:

- `PORT` - Server port (default: 3000)
- `DB_PATH` - SQLite database file path (default: ./data/todos.db)

Example:
```bash
PORT=8080 DB_PATH=/custom/path/todos.db npm start
```

## Tech
- React 18 (CDN)
- Babel (in-browser)
- Vanilla CSS
- Node.js + Express (backend)
- SQLite (database)
- better-sqlite3 (database driver)

## Data Storage
Tasks are stored in a SQLite database at `./data/todos.db`. The database is created automatically on first run.

If you have existing tasks in localStorage (key: `volt_todo_v1`), they will be automatically migrated to the database on first load.
