# Leaderboard setup

One leaderboard for everyone, in a Google Sheet of its own. Only its owner
does this, once. Timo, Shay and Demo are on it by logging in to the site;
anyone else joins on their Profile page, with a password you give them.

Use a **new** spreadsheet, not a tab in a personal one. If people you don't
know may join, create it from a separate free Google account: Google's limits
count per account, so a rush on the leaderboard then can't slow down your own
sync.

## 1. Create the sheet and paste the code

1. Create a [new sheet](https://sheets.new) and name it, e.g. `leaderboard`.
2. **Extensions → Apps Script**. Delete what's in `Code.gs` and paste all of
   [`Code.gs`](./Code.gs), including the `@OnlyCurrentDoc` line at the top.
3. Save (⌘S / Ctrl+S).

## 2. Run `setup` once

1. In the toolbar, pick **`setup`** in the function list and click **Run**.
2. Google asks for permission to see and manage **the spreadsheet this
   application is installed in**, and to **connect to an external service**
   (to read members' public profiles). If it says the app isn't verified:
   **Advanced → Go to … (unsafe)**. It is your own script.

   If it asks for *all* your spreadsheets, stop: the `@OnlyCurrentDoc` line is
   missing.
3. The sheet now has a `members` tab with a header row.

## 3. Set the password for joining

**Project Settings (gear) → Script Properties → Add script property**: name
`JOIN_PWD_HASH`, value the password's SHA-256 hash:

```sh
printf '%s' 'the password' | shasum -a 256
```

Use at least 12 characters, and not a password you use elsewhere, as you will
hand it out. Without this property nobody new can join.

It is needed once per person. Changing it affects only those who join later.

## 4. Deploy

1. **Deploy → New deployment**, gear icon → **Web app**.
2. **Execute as:** Me. **Who has access:** Anyone. **Deploy**.
3. Copy the Web app URL (`https://script.google.com/macros/s/…/exec`).

Check it in a browser:

- `<url>?action=version` shows `{"ok":true,"data":{"version":"leaderboard-2"}}`
- `<url>?action=list` shows `{"ok":true,"data":[]}`

## 5. Use it from the site

Put the URL in `.env` as `VITE_LEADERBOARD_URL`. It isn't secret.

Every member's own backend must have the current
[`apps-script/Code.gs`](../apps-script/Code.gs) and a `data` column.

## Looking after it

In the `members` tab:

- **Hide someone:** type `TRUE` in their `hidden` cell. They aren't shown,
  their name stays reserved, and their Profile page tells them. Clear the cell
  to undo.
- **Remove someone:** delete the whole row. That frees the name. They need the
  password to join again, except the profiles in `NO_PASSWORD` in `Code.gs`:
  those come back when they next study, so hide them instead.
- Don't edit the other columns: they are overwritten at the next refresh.

After changing `Code.gs`: **Deploy → Manage deployments → ✏️ → New version**.
The URL stays the same.

Limits, at the top of `Code.gs`: 1000 members, five refreshes of a member in
five minutes, and 30 an hour for everything from non-members together: joining
and tries of the password.
