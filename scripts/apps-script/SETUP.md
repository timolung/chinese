# Google Sheets + Apps Script setup

One-time setup. After this, writes from the site land in your sheet.

## 1. Create the spreadsheet

1. Go to [Google Sheets](https://sheets.new) and create a new sheet.
2. Name it something like `chinese-sync` (name doesn't matter).
3. You'll see one tab called `Sheet1`. Rename it to **`enrichment`**.
4. Click the `+` at the bottom to add a second sheet. Rename it to
   **`progress`**.

## 2. Add header rows

In **`enrichment`** (row 1):

| A | B | C |
|---|---|---|
| id | breakdown_json | updated_at |

In **`progress`** (row 1):

| A | B | C | D | E | F | G | H | I | J | K |
|---|---|---|---|---|---|---|---|---|---|---|
| id | starred | status | ease | interval_days | reps | due | last_reviewed | review_count | correct_count | updated_at |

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
and update the script property. Any cached password on your devices
will 401 and the client will re-prompt.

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

## 6. Give the URL to the site

In the repo root, create `.env.local` (git-ignored) with:

```
VITE_SHEETS_URL=https://script.google.com/macros/s/AKf.../exec
```

That URL does not need to be secret — it's required anyway to reach
the script — but keeping it out of the public repo is still polite.

## 7. Verify

Open the deployment URL in a new browser tab, adding `?action=enrichment`:

```
https://script.google.com/macros/s/AKf.../exec?action=enrichment
```

You should see raw JSON: `{"ok":true,"data":{}}`. If so, the backend
is reachable and the two sheets exist.

Then hit the same URL with `?action=progress` to verify the second
sheet. Again expect `{"ok":true,"data":{}}`.

Any other response — HTML login page, 404, redirect — means the
deployment isn't set to "Anyone" access, or one of the sheet tab
names is mistyped. Fix and redeploy (New version in **Manage
deployments**).

Writes get tested from the app once you wire the URL into the UI;
don't try to POST manually (needs the password in the body).

## Rotating the deployment

If you edit `Code.gs`, click **Deploy → Manage deployments → ✏️ Edit**
and pick **New version** from the version dropdown. The URL stays
the same; code updates propagate immediately.
