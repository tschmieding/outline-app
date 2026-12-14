# Outline

Tim's personal outliner: works offline on iPhone and iPad, and syncs between them.

- **App code (this repository, public):** `index.html`, `merge.js`, `sw.js`, `manifest.webmanifest`, icons. No personal data lives here.
- **Outline data (separate private repository):** one file, `outline.json`. Every sync is a commit, so the repository history is a full backup.

## How it works

- Each device keeps its own copy and opens with no internet (service worker + local storage).
- When online, the device downloads `outline.json`, merges it with its own changes, and saves the result back.
- Changes to different items merge automatically. When the same item was changed on both devices, or edited on one and deleted on the other, or moved to different places, the app keeps everything and asks which version to keep (the sync button shows "! 1 to review").
- Restore: Menu → Restore an earlier version lists copies saved on the device and every save on GitHub.

## Updating the app

Changes pushed to this repository reach each device the next time it opens online (the update shows on the following launch).
