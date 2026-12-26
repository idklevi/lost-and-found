# Campus Lost & Found

A website where students report things they lost or found, see likely matches, and message each other without sharing an email address.

Live site: https://campuslostandfound-f09d7.web.app/ (add `?demo` to the address to try version 2 with sample data once it is deployed)

## What it does

- Lists lost and found items, updated live, with search and filters for category, colour and date.
- Compares every lost report with every found report and shows likely matches with the reasons.
- Uses Gemini to fill in a report from a photo, compare close matches, and turn a sentence like "black umbrella near the library last week" into filters.
- Opens a private conversation when someone claims an item. The person who found it can save a detail that only the owner would know and check it against each claim.
- Lets anyone signed in report a bad listing. Moderators can delete it.

Matching and search run in the browser with ordinary code, so they keep working when Gemini is unavailable or over its limit.

There are no email or push alerts. Matches and unread messages appear on the site.

## Run it

You need Node 22 or newer.

```bash
npm install
npm run dev
```

With no configuration the site opens in demo mode: sample data, two pretend users, nothing leaves your browser. To use a real Firebase project locally, copy `.env.example` to `.env.local` and fill it in.

## Set up Firebase

Everything here runs on the free Spark plan.

1. In the [Firebase console](https://console.firebase.google.com/), open **Authentication** and turn on Google and Email/Password.
2. Open **Firestore Database** and create a database if there isn't one.
3. Open **AI Logic**, click **Get started**, and choose the Gemini Developer API. Firebase keeps the Gemini key on its servers. Never put it in this repository or in a `VITE_` variable.
4. Open **App Check** and register the web app with reCAPTCHA Enterprise. Gemini requests are refused without it. Put the site key in `VITE_RECAPTCHA_SITE_KEY`: in `.env.production.local` if you deploy from your computer, or as a GitHub Actions repository variable if GitHub deploys for you.
5. Deploy the site and the database rules:

```bash
npx firebase-tools login
npm run deploy
```

The GitHub workflow deploys the site only. After changing `firestore.rules`, run `npm run deploy` yourself.

To make someone a moderator, create a document in the `admins` collection whose ID is their user ID from the Authentication page.

On Firebase Hosting the site reads its Firebase settings from `/__/firebase/init.json`, so there is nothing to copy into the code. The `apiKey` in that file identifies the project and is public by design. `firestore.rules` is what protects the data.

## Tests

```bash
npm test
```

This covers matching, search, and the checks on Gemini's replies. The database rules have their own tests, which need Java 21 and Node 24:

```bash
npm run test:rules
```

GitHub Actions runs both on every pull request.

## Where things are

| Path | Contents |
|---|---|
| `src/lib/match.ts` | Matching and search |
| `src/lib/ai.ts` | Gemini prompts and validation of its replies |
| `src/store/firebase.ts` | Sign-in and database access |
| `src/store/demo.ts` | The in-browser demo |
| `src/pages/`, `src/ui/` | Screens and shared components |
| `firestore.rules` | Who can read and write what |
