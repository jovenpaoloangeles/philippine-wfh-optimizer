# Philippine WFH Optimizer 🇵🇭

Plan your work-from-home days and leave around Philippine holidays, so you spend as much time as possible **out of the office**.

**Use it here:** https://jovenpaoloangeles.github.io/philippine-wfh-optimizer/

![The planner showing a calendar, settings and suggested breaks](docs/screenshot.png)

## What it optimizes

Out-of-office time is everything that isn't a day on site: rest days, holidays, leave **and WFH**. A WFH day counts exactly as much as a leave day.

WFH days reset every week, so they are always spent first. Leave credits cover what WFH can't. You choose the goal:

- **Longest break:** the longest possible run of out-of-office days, then more long weekends with whatever is left.
- **More long weekends:** favors separate breaks of 4 days or more.
- **Spread out:** long weekends, with leave shared evenly across the months.

## Features

- Plans of 1 to 12 months from any start date, by month or as a whole
- Best breaks around holidays, ranked by cost, that you can pin in one tap
- Pin any date as WFH, leave, half-day leave, custom holiday or on site, with undo
- Work rules: rest days, office days without WFH, required WFH days, a monthly leave limit, and Quezon City holidays
- Share links and calendar export (`.ics`)
- English and Filipino, dark mode, and works offline
- Plans are saved in your browser only

## Holiday data

The dates are in [`src/utils/philippineHolidays.ts`](src/utils/philippineHolidays.ts).

| Year | Source |
| --- | --- |
| 2025 | Proclamations 727, 839, 878 and 911 |
| 2026 | Proclamations 1006, 1189 and 1264 |
| 2027 | Proclamation 1427. Eid dates are still tentative. |
| 2028 onward | Estimates, marked as tentative |

February 25 (EDSA anniversary) is a special *working* day in 2025 to 2027, so it isn't treated as a day off.

When a new proclamation comes out, update the dates, add the year to `PROCLAIMED_YEARS` (or `PROCLAIMED_EID`), and extend the tests.

## Development

Needs Node.js 22.

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm test` | Unit tests |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run build` | Production build in `dist` |
| `npm run preview` | Serve the production build |

Every pull request runs all the checks. Pushing to `main` deploys to GitHub Pages, but only if they pass.

Built with React, TypeScript, Vite, Tailwind CSS and shadcn/ui. The optimizer is in [`src/utils/planner.ts`](src/utils/planner.ts).
