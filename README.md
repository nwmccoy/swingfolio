# Swingfolio — options swing journal

A browser-only swing-trading journal for single-leg equity and index options, inspired by David Rozier's open-source Trading Journal. Independent implementation, not affiliated with thinkorswim/Schwab.

## Import

1. In thinkorswim desktop, go to Monitor → Account Statement, select a date range covering every opening execution, and export Trade History as CSV. Standalone Trade History CSV is supported, as is the Account Trade History block of the statement.
2. Preserve Execution Time (or Exec Time), Spread, Qty, Pos Effect, Symbol, Exp, Strike, Type and Price. Include execution IDs and per-execution fees if available. The standalone export uses positive buy quantities, negative sell quantities, OPENING/CLOSING and UTC timestamps.
3. Upload the CSV through Import thinkorswim. Use a consistent account label and export format when updating. Overlapping executions with identical signatures are merged.
4. Inspect unmatched closes and unresolved expired positions. Expand the export period or reconcile with your broker where needed.

## Calculation and limitations

- Only single-leg CALL and PUT records are imported; stocks, futures, multi-leg spread records and unsupported instruments are excluded. The underlying, expiration, strike, call/put and contract multiplier define the position key. The default multiplier is 100, as for standard US equity/index options, unless a multiplier is supplied. Adjusted deliverables and nonstandard contracts require broker verification.
- Position episodes run from flat to flat. FIFO matches partial exits; dollar P&L is (exit premium minus entry premium) × signed direction × contracts × multiplier, less execution fees when supplied. Trade History may omit fees, so totals can be before commissions. Premium return is P&L divided by premium paid/received, not return on margin or capital at risk for short options.
- DTE and holding duration use calendar days. Planned R is based on recorded premium stops and total contracts entered; stop execution, max loss and short-option margin are not inferred. The calculator estimates planned stop-based sizing for purchased standard options only.
- Assignment, exercise, expiration worthlessness, corporate actions and transfers are not automatically inferred; missing closes or expired unresolved records are not assumed to have zero value. Multi-leg strategies are not grouped.
- Trade History does not include live quotes. A position snapshot with explicit expiration, strike, option type, quantity, trade price and mark columns can be read, but has not been verified against a real account snapshot.
- Existing equity records and reviews remain in browser storage; the options analytics exclude them. Export a JSON backup regularly. No trading data is transmitted or committed to GitHub.
- Exact deduplication is impossible for otherwise indistinguishable fills across nonoverlapping files without distinct execution IDs. Mixing export formats may create duplicate fills due to different timestamp representations.
- The engine has been tested on representative and real standalone Trade History exports. Reconcile results against broker statements before relying on them.

## Run

Serve the repository root using a static HTTP server or GitHub Pages. Open `index.html`. No external dependencies or server-side data storage. Run `node test.js` for the synthetic importer and matching tests.

## Dashboard (v2.2)

The Dashboard replaces the Overview screen while retaining the existing URL fragment and browser storage key. It shows closed-trade P&L, win-rate gauges, profit factor, day win rate, average win/loss, a six-factor edge radar, daily and cumulative P&L charts, a monthly calendar with weekly totals, and recent completed swings. Filters apply to all of these; the USD/R selector changes P&L chart and calendar units, while outcome statistics and the edge score remain USD-based. R totals exclude trades without initial stops. All daily P&L is attributed to the final exit date of each completed flat-to-flat episode, not the date of each partial fill. Calendar days with trades open the journal; click a recent contract to review it. The edge score is an original equal-weight diagnostic, not a prediction: win rates and adherence use percentages; profit factor, payoff and daily recovery are normalized to 100 at 2.0. Missing factors are omitted and coverage is displayed. Fees are included only when supplied or entered. The older standalone filename remains compatible.
