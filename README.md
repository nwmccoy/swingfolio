# Swingfolio — equity swing journal

Static, browser-only trading journal inspired by the workflow of David Rozier's MIT-licensed Trading Journal (https://github.com/d-rozier/d-rozier.github.io). This is an independent implementation for stocks and ETFs, not a copy of the upstream source or an official Schwab product.

## Run or deploy

Open index.html with the other files in the same directory, or run `python3 -m http.server 8000` and visit http://localhost:8000. For reliable browser storage, use a web server. For GitHub Pages, create a repository, upload these files to its root, then select Settings → Pages → Deploy from a branch → main / (root). Pages can be public: only the source is served; no trading data is sent to GitHub. Do not commit your actual statements or backups.

## thinkorswim workflow

1. In the desktop application, select Monitor → Account Statement and set the date range to cover every opening execution for any included position.
2. Include Account Trade History, not merely Order History. Show Exec Time, Spread, Side, Qty, Pos Effect, Symbol, Type and Price. Include Order ID/Execution ID if available; keep columns consistent across uploads. If possible, include fees per execution. In Equities include Symbol, Qty, Trade Price, Mark, P/L Open.
3. Export to file as CSV from the section/page menu. The standalone Trade History CSV is also supported: it uses Execution Time, signed Qty (positive buys, negative sells), OPENING/CLOSING and UTC timestamps. It does not include open-position marks. Stick to one export format across imports to avoid duplicate fills caused by differences in timestamps/IDs.
4. Press Import thinkorswim and choose the file. Use the same account label every time; choose different labels for paper/live accounts.
5. The journal merges repeated fill signatures (including occurrence count for identical fills within a file), reconstructs flat-to-flat position episodes using FIFO, updates snapshot rows and recalculates analytics. Re-export a consistent overlapping history to update. Use the latest statement for snapshots.

### Important limitations

- CSV parsing tested with synthetic representative statements and verified against a standalone Trade History export. Reconcile results with your broker before relying on them. Only stocks and ETFs are supported; options and futures are intentionally excluded.
- The matching engine handles long/short shares, partial exits, scaling and repeat imports. Exact deduplication of indistinguishable fills spread across nonoverlapping files is not guaranteed absent distinct execution IDs. Changing optional columns can change signatures. Missing opening history will cause unmatched closes; position snapshot rows do not fabricate entries.
- Realized performance uses FIFO and fees only when present in execution rows. Fees in a separate cash ledger, dividends, splits, transfers, wash sales and corporate actions are not processed; broker tax/P&L data can differ. Snapshot prices are not live.
- Closed trade results and realized proceeds on partial exits are shown separately. Trade R uses average entry versus recorded stop times total entered shares; scaled entries with different initial stops require manual interpretation.
- Notes, screenshots and data are retained locally using browser localStorage. It has a storage limit; export JSON backups regularly. Clearing browser data will remove the journal. No account or broker credentials are required. No analytics or outside dependencies.
- Manually entered trades are separate from imported executions; importing the same trade will not automatically match a manual record.
- No recommendations, order execution or live market data are provided.

Run `node test.js` to run the importer/matching tests.
