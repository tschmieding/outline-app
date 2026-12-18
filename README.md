# Outline

A personal outliner (like Workflowy) that works **offline on iPhone and iPad** and **syncs between them** through your own private GitHub repository. Free to run. No accounts, servers or subscriptions.

- Nested bullets, indent/outdent, collapse, zoom into any bullet, drag to reorder
- Bold and highlight, icons, templates, search, mark finished, move finished items to Logs
- Opens and edits with no internet; syncs automatically when you're back online
- If the same item was changed on two devices, it shows both versions and asks which to keep (Keep this device / Keep the other / Keep both)
- Every sync is saved in your GitHub history, so you can restore any earlier version

## Make your own copy (about 15 minutes)

You need a free GitHub account. Do steps 1–4 on a computer or in Safari (request the desktop site if a setting is hidden). The GitHub phone app doesn't have all these settings.

**1. Copy the app.** On this page, tap **Fork** → **Create fork**. You now have your own `outline-app` that only you can change. (Changes made here later don't reach your copy unless you choose **Sync fork**.)

**2. Turn on free hosting.** In your fork: **Settings → Pages** → Source: **Deploy from a branch**, Branch: **main**, folder **/ (root)** → **Save**. After a minute or two your app is at `https://YOUR-GITHUB-NAME.github.io/outline-app/`.

**3. Make a private place for your data.** **+ → New repository** → name it `outline-data`, choose **Private**, tick **Add a README** → **Create**. Your outline is stored here as one file, `outline.json`. Never make this repository public.

**4. Create a sync key.** Go to **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**:
- Name: `Outline sync`, Expiration: 1 year
- Repository access: **Only select repositories** → `outline-data` (only that one)
- Permissions → Repository permissions → **Contents: Read and write**
- **Generate token**, copy it, and save it in your password manager. GitHub shows it only once. Treat it like a password: anyone with it can read and change your outline.

**5. Install on your iPhone.** In **Safari**, open your app link → **Share → Add to Home Screen** → **Add**. Then *open it from the home screen* (the home-screen app keeps its own storage, separate from Safari). Tap the **Sync** badge at the top and fill in:
- GitHub user name: your user name (type it; gray text is only a hint)
- Private data repository: `outline-data`
- File name: `outline.json`
- Name of this device: `iPhone`
- Sync key: paste it → **Save and sync**. It should say *Connected and synced*.

**6. Install on your iPad.** Same as step 5, with device name `iPad`. It downloads your outline on the first sync.

**7. Try it.** Add an item on the iPhone and see it on the iPad. Turn on airplane mode, make changes on both, turn it off, and watch them merge. Edit the same item on both while offline to see the "needs your choice" picker.

## Bringing in an existing list

- **From Workflowy or any indented text:** Menu (☰) → **Paste in a list**.
- **From an Outline backup:** Menu → **Load a backup file**.
- Menu → **Export a backup file** saves a full copy any time.

## How sync works

Each device keeps its own copy. When online, it downloads `outline.json`, merges it with its own changes (three-way merge in `merge.js`), and saves the result back. Changes to different items merge silently; the same item changed in two ways, edited on one device and deleted on the other, or moved to two places, is kept and queued for you to decide. Nothing is lost while it waits.

## Files

| File | What it is |
|---|---|
| `index.html` | The whole app (no build step, no libraries) |
| `merge.js` | The sync merge logic |
| `sw.js` | Service worker that keeps the app on the device for offline use |
| `manifest.webmanifest`, `icon-*.png` | Home-screen name and icon |

To change the app, edit these files in your fork; devices pick up the new version the second time they open online.
