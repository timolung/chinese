# Google Sheets + Apps Script setup

One-time setup. After this, writes from the site land in your sheet.

## 1. Create the spreadsheet

1. Go to [Google Sheets](https://sheets.new) and create a new sheet.
2. Name it something like `chinese-sync` (name doesn't matter).
3. You'll see one tab called `Sheet1`. Rename it to **`progress`**.
   (Enrichment lives in the repo as `data/enrichment.json`, not here.)

## 2. Add header rows

In **`progress`** (row 1):

| A | B | C | D | E | F | G | H | I | J | K |
|---|---|---|---|---|---|---|---|---|---|---|
| id | starred | status | ease | interval_days | reps | due | last_reviewed | review_count | correct_count | updated_at |

Also add these optional headers anywhere in row 1 (the script maps
columns by name; a missing header just drops that field on write):
`story_seen_count`, `story_last_seen`, `cards_done`, `sentences_done`,
`data`.
`data` syncs unfinished lessons, your place in a story, the words you
looked up and your game times. Without it they stay on the device, and you
can't be on the leaderboard.
`cards_done` / `sentences_done` hold daily activity counts on
`day:YYYY-MM-DD` rows (streaks and the Profile charts); they stay blank
on every other row.

Exact column names matter — the script reads them to map fields.

If you set this up before the `updated_at` column was added, add
`updated_at` in cell **K1** now. The server stamps it on every write
once the column exists, and the client uses it to resolve
newest-wins during sync.

## 3. Bind Apps Script and paste the code

1. From the spreadsheet: **Extensions → Apps Script**.
2. Delete whatever's in the `Code.gs` scaffold.
3. Paste the entire contents of
   [`Code.gs`](./Code.gs) from this repo.
4. **File → Save** (or ⌘S / Ctrl+S).

## 4. Store your password hash as a script property

1. In the Apps Script editor, click the ⚙️ **Project Settings** icon
   in the left sidebar.
2. Scroll to **Script properties**.
3. Click **Add script property**.
4. Property: `WRITE_PWD_HASH`
5. Value: the SHA-256 hex of your chosen write password. Compute it
   locally — never paste the raw password into this repo, chat, or
   any shared log. One way:
   ```bash
   python3 -c "import hashlib,sys; print(hashlib.sha256(sys.stdin.read().rstrip().encode()).hexdigest())" <<< "your-password"
   ```
6. **Save**.

If you ever change the password, recompute with:
```bash
python3 -c "import hashlib,sys; print(hashlib.sha256(sys.stdin.read().rstrip().encode()).hexdigest())" <<< "your-new-password"
```
and update the script property. Any device with the old password
gets the login popup again on its next sync.

**Demo backend:** its password is `demo` (shown in the login popup), so
`WRITE_PWD_HASH` is
`2a97516c354b68848cdbd8f54a226a0a55b21ed138e207ad6c5cbb9c00aa5aea`
(`printf 'demo' | shasum -a 256`). Leaving the property unset rejects
every write.

## 5. Deploy as a web app

1. In Apps Script, click **Deploy → New deployment**.
2. **Select type** (gear icon) → **Web app**.
3. Config:
   - **Description:** `chinese v1` (anything)
   - **Execute as:** `Me (<your email>)`
   - **Who has access:** `Anyone`
4. Click **Deploy**.
5. First time only: Google will prompt for authorization. Allow it.
6. Copy the **Web app URL** — something like
   `https://script.google.com/macros/s/AKf.../exec`.

## 6. Use it from the site

Either add it as a named profile in `src/login/profiles.ts`, or pick
**Custom URL** in the login popup and paste it.

## 7. Verify

Open `<url>?action=version` in a browser and expect
`{"ok":true,"data":{"version":"..."}}`, matching `VERSION` in `Code.gs`.
`<url>?action=profile` also works without the password. It shows what the
leaderboard can read: `{"ok":true,"data":null}` until you have a
name there, then that name and your totals, and nothing else.
Everything else needs the password: POSTs with a JSON body
`{ action, password, data? }` (`auth`, `read`, `progress`).
Check the password from a terminal:

```bash
curl -sL -H 'Content-Type: text/plain' \
  -d '{"action":"auth","password":"your-password"}' \
  https://script.google.com/macros/s/AKf.../exec
```

`{"ok":true,"data":{}}` means reachable and the password matches;
`"code":"unauthorized"` means wrong password. An HTML page, 404 or
redirect error means the deployment isn't set to "Anyone" access.

## 8. Feed refresh (Timo's backend only)

The feed job reads which videos are saved, so it never removes them. Give
it the password once; it prompts, so nothing lands in shell history:

```bash
gh secret set SHEETS_PASSWORD
```

Without it the job still adds videos but removes no old ones. Update it
whenever the password changes.

## Rotating the deployment

If you edit `Code.gs`, click **Deploy → Manage deployments → ✏️ Edit**
and pick **New version** from the version dropdown. The URL stays
the same; code updates propagate immediately. Do this for every
deployment (Timo, Shay, Demo) whenever `Code.gs` changes: the site and
the script must speak the same protocol.

Don't use **New deployment** for this: it makes a new URL, and the leaderboard
would see you as someone else, with your username taken by your old row. If
the URL has to change, ask the leaderboard's owner to delete your old row, then
join again.
