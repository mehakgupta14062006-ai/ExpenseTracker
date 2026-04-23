# Personal Finance Snapshot

A lightweight, local-first finance tracker for logging income and spending, then turning the current week into:

- a quick cash-flow snapshot
- week-over-week insights
- simple budgeting suggestions based on recent habits

## What it does

- Log `income` and `expense` entries with amount, category, date, and note
- Save everything in browser `localStorage`
- Show this week's totals for income, spending, net cash flow, and budget pace
- Compare this week's spending against last week
- Visualize weekly spending split with a category pie chart
- Highlight the top expense category and current savings rate
- Suggest a weekly spending cap and a few concrete budgeting nudges
- Switch between currency display options (USD, INR, EUR, GBP, CAD, AUD, JPY)
- Keep a recent activity feed with delete actions

## Run locally

From this folder, start a simple static server:

```powershell
python -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

## Files

- `index.html` - app layout
- `styles.css` - visual design and responsive styling
- `app.js` - transaction storage, weekly insight logic, and rendering

## Notes

- The app uses the browser's current date to decide what counts as "this week".
- Data stays local to the browser you use.
- Currency is display-only, so switching it does not convert historical amounts.
