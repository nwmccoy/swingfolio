const assert=require('node:assert/strict'),E=require('./engine');
const equity=(text,account)=>E.parseStatement(text,account,'equity');
const statement=`Account Statement
Account Trade History
Exec Time,Spread,Side,Qty,Pos Effect,Symbol,Exp,Strike,Type,Price,Net Price,Order ID
12/01/26 09:45:01,STOCK,BUY,+100,TO OPEN,AAPL,,,STOCK,100,100,001
12/04/26 10:05:00,STOCK,SELL,-40,TO CLOSE,AAPL,,,STOCK,110,110,002
12/10/26 13:10:00,STOCK,SELL,-60,TO CLOSE,AAPL,,,STOCK,95,95,003
12/11/26 11:00:00,STOCK,SELL,-50,TO OPEN,AMD,,,STOCK,200,200,004
12/15/26 15:30:00,STOCK,BUY,+50,TO CLOSE,AMD,,,STOCK,190,190,005
12/17/26 09:30:00,STOCK,BUY,+1,000,TO OPEN,PLTR,,,STOCK,50,50,006
12/17/26 09:40:00,SINGLE,BUY,+1,TO OPEN,SPY,12/20/26,500,CALL,2,2,007
Equities
Symbol,Description,Qty,Trade Price,Mark,P/L Open
PLTR,Palantir,1000,50,55,"$5,000"
`;
let imp=equity(statement);assert.equal(imp.fills.length,6);assert.equal(imp.positions.length,1);assert.equal(imp.fills[5].qty,1000);assert.equal(E.merge(imp.fills,equity(statement).fills).length,6);
let d=E.derive(imp.fills);assert.equal(d.trades.length,3);assert.equal(d.trades[0].net,100);assert.equal(d.trades[1].net,500);assert.equal(d.trades[2].openQty,1000);assert.equal(d.trades[0].exitDate,'2026-12-10T13:10:00');assert.equal(E.metrics(d.trades[0],{stop:98}).r,.5);assert.equal(E.metrics(d.trades[1],{stop:205}).r,2);
let partial=E.derive(imp.fills.slice(0,2)).trades[0];assert.equal(partial.openQty,60);assert.equal(partial.net,400);assert.equal(partial.exitDate,'');assert.equal(partial.id,d.trades[0].id);
let orphan=E.derive([imp.fills[2]]);assert.equal(orphan.trades.length,0);assert.equal(orphan.warnings.length,1);
let repeated=equity('Exec Time,Spread,Side,Qty,Pos Effect,Symbol,Type,Price\n12/01/26 09:45:01,STOCK,BUY,+10,TO OPEN,ABC,STOCK,20\n12/01/26 09:45:01,STOCK,BUY,+10,TO OPEN,ABC,STOCK,20');assert.equal(repeated.fills.length,2);assert.notEqual(repeated.fills[0].id,repeated.fills[1].id);
console.log('Passed: statement parsing, options exclusion, thousand-share quantities, repeated uploads, partial exits, FIFO, shorts, R, incomplete history, duplicate fill multiplicity.');
// Synthetic standalone thinkorswim Trade History export: buys are unsigned positive,
// sells are negative, OPENING/CLOSING rather than TO OPEN/TO CLOSE, UTC timestamps.
const standalone=`Execution Time,Spread,Qty,Pos Effect,Symbol,Exp,Strike,Type,Price,Net Price,Order Type,Price Improvement
2026-01-05T14:30:00.000Z,STOCK,20,OPENING,TEST,,,STOCK,50,50,LMT,
2026-01-08T14:30:00.000Z,STOCK,-20,CLOSING,TEST,,,STOCK,55,55,LMT,
2026-01-09T14:30:00.000Z,STOCK,-10,OPENING,DEMO,,,STOCK,100,100,LMT,
2026-01-12T14:30:00.000Z,STOCK,10,CLOSING,DEMO,,,STOCK,90,90,LMT,
2026-01-13T14:30:00.000Z,STOCK,10,CLOSING,ORPHAN,,,STOCK,20,20,LMT,
2026-01-13T14:30:00.000Z,SINGLE,2,OPENING,DEMO,01/20/26,100,CALL,2,2,LMT,
2026-01-13T14:30:00.000Z,FUTURE,-1,OPENING,/NQ,,,FUTURE,1000,1000,LMT,
`;
let a=equity(standalone);assert.equal(a.fills.length,5);assert.equal(a.nonEquity,2);assert.equal(a.invalid,0);assert.equal(a.fills[0].qty,20);assert.equal(a.fills[3].effect,'toclose');let b=E.derive(a.fills);assert.equal(b.trades.length,2);assert.equal(b.trades[0].net,100);assert.equal(b.trades[1].net,100);assert.equal(b.warnings.length,1);assert.equal(E.merge(a.fills,equity(standalone).fills).length,5);
console.log('Passed: standalone Trade History format, unsigned positive buys, UTC, OPENING/CLOSING, long/short P&L, orphan close and excluded derivatives.');
// Invented single-leg options; identical underlying, distinct expirations/strikes/types.
const opts=`Execution Time,Spread,Qty,Pos Effect,Symbol,Exp,Strike,Type,Price,Net Price,Order Type,Price Improvement
2026-01-05T14:30:00.000Z,SINGLE,3,OPENING,TEST,20 FEB 26,50,CALL,2.00,2.00,LMT,
2026-01-05T14:31:00.000Z,SINGLE,1,OPENING,TEST,20 FEB 26,50,PUT,3.00,3.00,LMT,
2026-01-05T14:32:00.000Z,SINGLE,1,OPENING,TEST,20 MAR 26,50,CALL,4.00,4.00,LMT,
2026-01-05T14:33:00.000Z,SINGLE,1,OPENING,TEST,20 FEB 26,55,CALL,1.00,1.00,LMT,
2026-01-06T14:30:00.000Z,SINGLE,-1,CLOSING,TEST,20 FEB 26,50,CALL,3.00,3.00,LMT,
2026-01-07T14:30:00.000Z,SINGLE,-2,CLOSING,TEST,20 FEB 26,50,CALL,1.50,1.50,LMT,
2026-01-08T14:30:00.000Z,SINGLE,-1,CLOSING,TEST,20 FEB 26,50,PUT,5.00,5.00,LMT,
2026-01-08T14:31:00.000Z,SINGLE,-1,CLOSING,TEST,20 MAR 26,50,CALL,6.00,6.00,LMT,
2026-01-08T14:32:00.000Z,SINGLE,-1,CLOSING,TEST,20 FEB 26,55,CALL,0.00,0.00,LMT,
2026-01-08T14:33:00.000Z,SINGLE,-2,OPENING,DEMO,20 FEB 26,100,PUT,4.00,4.00,LMT,
2026-01-09T14:33:00.000Z,SINGLE,2,CLOSING,DEMO,20 FEB 26,100,PUT,3.00,3.00,LMT,
2026-01-09T14:34:00.000Z,SINGLE,-1,CLOSING,ORPHAN,20 FEB 26,50,CALL,2,2,LMT,
2026-01-09T14:35:00.000Z,FUTURE,-1,OPENING,/NQ,,,FUTURE,1000,1000,LMT,
2026-01-09T14:36:00.000Z,STOCK,20,OPENING,TEST,,,STOCK,50,50,LMT,
2026-01-09T14:37:00.000Z,VERTICAL,1,OPENING,TEST,20 FEB 26,50,CALL,2,2,LMT,
`;
let o=E.parseStatement(opts);assert.equal(o.fills.length,12);assert.equal(o.nonEquity,3);assert.equal(o.invalid,0);assert.equal(E.merge(o.fills,E.parseStatement(opts).fills).length,12);let oo=E.derive(o.fills);assert.equal(oo.trades.length,5);assert.equal(oo.warnings.length,1);assert.equal(oo.trades[0].net,0);assert.equal(oo.trades[0].contracts,3);assert.equal(oo.trades[0].expiry,'2026-02-20');assert.equal(oo.trades[1].net,200);assert.equal(oo.trades[2].net,200);assert.equal(oo.trades[3].net,-100);assert.equal(oo.trades[4].net,200);assert.equal(E.metrics(oo.trades[1],{stop:2}).risk,100);assert.equal(E.metrics(oo.trades[1],{stop:2}).r,2);assert.equal(E.metrics(oo.trades[4],{stop:5}).r,1);assert.equal(E.metrics(oo.trades[1],{}).entryDte,46);assert.equal(E.derive(o.fills.slice(0,5)).trades[0].net,100);assert.equal(E.derive(o.fills.slice(0,5)).trades[0].openQty,2);
console.log('Passed: single-leg option contract identity, expiration parsing, strike/type separation, 100 multiplier, partial closes, zero exit, short options, DTE, dollar risk, duplicates, and unsupported row exclusion.');

// Run dashboard and app in a minimal browser-like context; no external dependencies.
const vm=require('node:vm'),fs=require('node:fs');
const nodes=new Map(),node=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',classList:{toggle(){}}});return nodes.get(id)};
const ctx=vm.createContext({Engine:E,document:{getElementById:node,body:{classList:{toggle(){}}}},localStorage:{getItem(){return null},setItem(){}},window:{addEventListener(){}},location:{hash:''},console});
vm.runInContext(fs.readFileSync(__dirname+'/dashboard.js','utf8'),ctx);
vm.runInContext(fs.readFileSync(__dirname+'/app.js','utf8'),ctx);
assert.match(node('content').innerHTML,/Start your swing journal/);
assert.match(node('content').innerHTML,/Trading edge/);
vm.runInContext('sample()',ctx);
assert.match(node('content').innerHTML,/\$460\.00/);
assert.match(node('content').innerHTML,/66\.7%/);
assert.match(node('content').innerHTML,/Cumulative closed P/);
assert.match(node('content').innerHTML,/Performance calendar/);
assert.match(node('content').innerHTML,/Recent closed swings/);
assert.equal(vm.runInContext('dashboardData(all().trades.filter(t=>t.exitDate)).daily.length',ctx),3);
assert.equal(vm.runInContext('dashboardData(all().trades.filter(t=>t.exitDate)).dd',ctx),300);
vm.runInContext('setUnit("R")',ctx);assert.match(node('content').innerHTML,/Closed P&amp;L|Closed P&L|Closed P&amp;L/);assert.match(node('content').innerHTML,/R multiples/);
vm.runInContext('setSymbol("AMD")',ctx);assert.match(node('content').innerHTML,/1 completed swings/);assert.match(node('content').innerHTML,/100\.0%/);
vm.runInContext('setSymbol("NO_MATCH")',ctx);assert.match(node('content').innerHTML,/Record initial stops/);assert.doesNotMatch(node('content').innerHTML,/NaN|Infinity/);
vm.runInContext('setSymbol("");setUnit("$");setRange("month");setRange("all");go("Trade log")',ctx);assert.match(node('content').innerHTML,/Entry DTE/);
vm.runInContext('go("Overview");shiftMonth(-1);shiftMonth(1)',ctx);assert.match(node('content').innerHTML,/Performance calendar/);
console.log('Passed: dashboard sample P&L, win rate, day grouping, drawdown, filters, R mode, empty states, calendar, trade log navigation.');
