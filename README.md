# Content Calendar Maker

A free, private, browser-based month planner for social content. Open it in any
browser, plan a month of posts across six channels, and export what you made.
No install, no build step, no backend.

**Honest limits, stated plainly:** this tool PLANS content. It does NOT
auto-publish. It has NO account connections to any platform. Your data lives
ONLY in this browser (localStorage) - nothing is uploaded anywhere. If you
clear your browser storage, the plan is gone, so use the JSON backup.

## Who it is for

Solo creators and small businesses (salons, cafes, freelancers, local shops)
who just want to lay out a month of content without paying a monthly
subscription for a scheduling product.

## Why it exists

Paid social planning tools are priced like scheduling products even when you
only want to plan:

- **Later** has no free plan; the Starter plan is **$18.75/month billed yearly**
  (as researched December 2026).
- **Buffer** charges roughly **$5-6 per channel per month**, and its free plan
  caps the queued posts at **10 per channel** (as researched December 2026).

Content Calendar Maker replaces the "just let me see the month and organize my
post ideas" part of those tools, for free, with no queue limits and no account.

## How to run

- Local: open `index.html` in any modern browser. That's it.
- Live demo / GitHub Pages: <https://virabuilds.github.io/content-calendar-maker/>
- Host it anywhere static (GitHub Pages, Netlify, any web server): the six
  files at the root are the whole project. No dependencies, no CDN calls.

## Features

- Month calendar grid with previous / next month and a Today button.
- Click any day to add a post; click a post chip to edit it.
- Six channels: Instagram, TikTok, Threads, X, LinkedIn, YouTube - each with a
  distinct color chip.
- Per-post fields: date, time, channel, title/hook, caption/body, status
  (idea / draft / ready / posted), hashtag set, best-time note, link/notes.
- List (agenda) view alongside the month grid.
- Filter by channel and by status, plus free-text search.
- Named hashtag sets: save them once, insert or append into any post.
- Copy-post button (caption + hashtags to clipboard) with visible feedback and
  a manual fallback if the clipboard API is blocked.
- CSV export of all posts, printable month view (print CSS hides the editor
  and controls), JSON backup export and import.
- localStorage autosave; clear-all with confirmation.
- Stats strip: counts by status and by channel for the visible month.
- Responsive down to 390 px with no horizontal overflow; labeled inputs,
  keyboard-friendly controls, Escape closes dialogs.
- No emoji, no tracking scripts, no external requests. Icons are SVG or text.

## The sample plan

On first open the app shows a clearly labelled sample month (a small salon and
cafe plan) plus two sample hashtag sets, so you can see how everything works.
Every sample post carries a "Sample" badge, and the banner at the top offers a
one-click "Clear sample posts" button that removes the samples and keeps
anything you added yourself.

The calendar opens on the upcoming January (or the current month if you are in
January) so the sample plan is visible on first load.

## Data and privacy

- All data is stored in your browser's localStorage on this device only.
- Nothing is transmitted. There are no accounts, no analytics, no CDNs.
- Backups: "Backup JSON" downloads everything (posts + hashtag sets).
  "Import JSON" replaces the browser data with a backup file.
- CSV export opens cleanly in Excel / Google Sheets.

## Screenshots

Placeholder - renders to be added. Until then, the live demo shows everything:
<https://virabuilds.github.io/content-calendar-maker/>

## Files

```
index.html   - markup (single page, two dialogs)
styles.css   - all styling, print rules, responsive rules
app.js       - all logic, vanilla JavaScript, no dependencies
README.md    - this file
LICENSE      - MIT
.gitignore   - OS/editor noise
```

## Donate

If this saved you a subscription, donations are appreciated.

- TON: `UQAdlJHWw-2wkhmYEQDVb-bfsNdwKEFfF5T4MtuBSw5GJrdD`
- EVM: `0xf38cAF0757B611fD625cA2c392b24D79025D62c9`

## License

MIT - see [LICENSE](LICENSE).

## Screenshots

Live demo renders (via microlink.io):

![Content Calendar Maker desktop](https://api.microlink.io/?url=https%3A%2F%2Fvirabuilds.github.io%2Fcontent-calendar-maker%2F&screenshot=true&meta=false&embed=screenshot.url&viewport.width=1280&viewport.height=800)

![Content Calendar Maker mobile](https://api.microlink.io/?url=https%3A%2F%2Fvirabuilds.github.io%2Fcontent-calendar-maker%2F&screenshot=true&meta=false&embed=screenshot.url&viewport.width=390&viewport.height=844&viewport.isMobile=true)

