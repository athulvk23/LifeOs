# LifeOS

A life-tracking dashboard for habits, goals, finance, fitness, nutrition,
learning, relationships, memories, tasks and journaling. The web app is React,
Vite and Tailwind; an Express and SQLite backend handles accounts and sync, and
Capacitor packages it for Android.

## What it is for

Most people track habits, money, tasks and health in separate apps. LifeOS keeps
them in one place, turns them into a daily score, and syncs them between a
browser and an Android phone.

## Features

- **Dashboard**: daily score, budget left, hydration, priorities and insights, with widgets you can arrange
- **Habits**: weekly grid, streaks and an impact score
- **Tasks**: an urgent/important matrix with a focus timer
- **Goals, Finance, Nutrition, Learning, Network, Memories, Journal and Earn** modules
- **Accounts and sync**: sign in on another device and your data is there; changes made on two devices are merged
- **AI assistant** (optional) that can answer from your own data
- **Backup**: export and restore everything as JSON

## Screenshots

**Dashboard**

![Dashboard](docs/screenshots/lifeos-2-dashboard.png)

**Habits**

![Habits](docs/screenshots/lifeos-3-habits.png)

**Task matrix**

![Task matrix](docs/screenshots/lifeos-4-tasks.png)

**Finance**

![Finance](docs/screenshots/lifeos-5-finance.png)

**Phone layout**

![Phone layout](docs/screenshots/lifeos-6-phone-size.png)

All names and figures in the screenshots are made up.

## Run it

```bash
npm install
cp .env.example .env    # optional: add GEMINI_API_KEY for the AI assistant
npm run dev:full        # web app and API together
```

Open the URL Vite prints (usually `http://localhost:5173`) and create an account.

## How to use it

1. Choose **Create one** on the sign-in screen and make an account.
2. Use **Quick Add**, or the buttons on the dashboard, to log a meal, habit, expense or task.
3. Open a module from the sidebar to see its history and charts.
4. Set your daily budget, calorie and water goals in **Settings**.
5. Sign in with the same account elsewhere to carry on there.

## Tests

```bash
npm test
```

## Build for production

```bash
npm run build
npm start        # serves the built app and the API on port 3001
```

Set `APP_ORIGIN` to your public HTTPS address; session cookies are then marked `Secure`.

## Project structure

```
server/index.js      # accounts, data sync, AI assistant proxy
src/App.jsx          # app shell, dashboard and assistant
src/auth/            # sign-in screen and API clients
src/features/        # one folder per module (finance, habits, goals...)
src/shared/          # UI primitives, hooks and data models
tests/               # app and server tests
android/             # Capacitor Android project
```

## AI used

**Inside the app:** Google Gemini powers the optional assistant (`GEMINI_API_KEY`). Everything else works without it.

**To build it:** [Claude Code](https://claude.com/claude-code) with Claude Opus 5.6 was used to review and fix the code, rework account security and syncing, write the server tests and prepare this documentation.

## Notes

- Data is saved in `localStorage` and synced to your account, so signing in on
  another device restores it. If two devices change things at once, their changes
  are merged; when both change the same item, the later save wins.
- Use the in-app **Settings → Export backup** button to download a JSON
  snapshot, and **Restore from backup** to reload it later or on another
  browser.

## Authentication backend

Run the API alongside Vite with `node server/index.js`. Accounts use SQLite,
`scrypt` password hashing, and HTTP-only session cookies. Set `AUTH_DB_PATH`
to choose the database location and `APP_ORIGIN` in production. Set
`COOKIE_CROSS_SITE=true` only if the web app and API are on different sites
(HTTPS required).

Password reset email delivery requires the `SMTP_HOST`, `SMTP_PORT`,
`SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` variables shown in `.env.example`.

## Android app

LifeOS uses Capacitor with application ID `com.lifeos.app`. Install Android
Studio and its Android SDK, then set `VITE_API_URL` to the deployed HTTPS Express
backend URL before building the app. Run `npm run android:sync`, open the
project with `npm run android:open`, and use Android Studio to build or install
the debug APK. The debug APK is generated under
`android/app/build/outputs/apk/debug/app-debug.apk`.

For USB-connected physical-device testing, the debug build uses
`http://127.0.0.1:3001` with `adb reverse tcp:3001 tcp:3001`, which routes the
phone's requests to the development machine. For Wi-Fi testing, set
`VITE_API_URL` to the development machine's LAN address and allow port 3001
through Windows Firewall. Release builds require an HTTPS backend URL.
