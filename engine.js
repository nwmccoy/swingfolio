(function(root){
'use strict';
const norm=s=>String(s??'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
const closing=s=>/clos/.test(norm(s));
const opening=s=>/open/.test(norm(s));
const number=s=>{let v=String(s??'').trim();if(!v||v==='--'||v==='N/A')return null;v=v.replace(/[$,%\s]/g,'').replace(/^\((.*)\)$/,'-$1');return Number.isFinite(+v)?+v:null};
function csv(text){const out=[];let row=[],cell='',q=false;for(let i=0;i<text.length;i++){let c=text[i];if(c==='"'){if(q&&text[i+1]==='"'){cell+='"';i++}else q=!q}else if(c===','&&!q){row.push(cell);cell=''}else if((c==='\n'||c==='\r')&&!q){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);out.push(row);row=[];cell=''}else cell+=c}if(cell||row.length){row.push(cell);out.push(row)}return out}
function timestamp(s){s=String(s||'').trim();let m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?/i);if(m){let [,mo,d,y,h='0',mi='00',sec='00',amp]=m;let hr=+h;if(amp)hr=hr%12+(amp.toUpperCase()==='PM'?12:0);return (y.length===2?'20'+y:y)+'-'+mo.padStart(2,'0')+'-'+d.padStart(2,'0')+'T'+String(hr).padStart(2,'0')+':'+mi+':'+sec}if(/^\d{4}-\d{2}-\d{2}/.test(s))return s.replace(' ','T');return ''}
function expiration(s){s=String(s??'').trim();const m=s.match(/^(\d{1,2})[ -]([A-Za-z]{3})[ -](\d{2}|\d{4})$/);if(m){const month=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'].indexOf(m[2].toUpperCase())+1;if(!month)return '';return (m[3].length===2?'20'+m[3]:m[3])+'-'+String(month).padStart(2,'0')+'-'+m[1].padStart(2,'0')}return timestamp(s).slice(0,10)}
const contractKey=(symbol,expiry,strike,optionType,multiplier=100)=>JSON.stringify([symbol,expiry,strike,optionType,multiplier]);
const contractLabel=t=>t.optionType?t.symbol+' '+t.expiry+' '+t.strike+' '+t.optionType:t.symbol;
function parseStatement(text,account='Thinkorswim',mode='options'){
 const rows=csv(text.replace(/^\uFEFF/,''));let section='',head=null,kind='',fills=[],positions=[],warnings=[],counts={},nonEquity=0,invalid=0,hasPositionTable=false;
 for(let row of rows){row=row.map(x=>x.trim());let non=row.filter(Boolean);if(!non.length){head=null;continue}if(non.length===1){section=norm(non[0]);head=null;continue}
 let h=row.map(norm),get=(...names)=>names.map(n=>h.indexOf(norm(n))).find(i=>i>=0)??-1;
 let sym=get('Symbol','Ticker'),qty=get('Qty','Quantity','Shares','Contracts'),time=get('Exec Time','Execution Time','Date/Time','Date Time','Time'),price=get('Price','Execution Price','Fill Price'),tradeprice=get('Trade Price','Average Price','Avg Price','Cost Basis Price');
 if(sym>=0&&qty>=0&&time>=0&&price>=0&&!section.includes('orderhistory')){head=h;kind='fills';continue}
 if(sym>=0&&qty>=0&&tradeprice>=0){head=h;kind='positions';if(mode==='options'?(get('Exp','Expiration','Expiration Date')>=0&&get('Strike','Strike Price')>=0&&get('Type','Security Type','Option Type')>=0):(!section.includes('options')&&!section.includes('futures')&&!section.includes('forex')))hasPositionTable=true;continue}
 if(!head)continue;
 const idx=(...names)=>names.map(n=>head.indexOf(norm(n))).find(i=>i>=0)??-1;
 const qi=idx('Qty','Quantity','Shares','Contracts');
 // Some exports split an unquoted quantity such as +1,000 into two columns.
 if(row.length>head.length&&qi>=0&&/^[+-]?\d{1,3}$/.test(row[qi])&&/^\d{3}$/.test(row[qi+1])){while(row.length>head.length&&/^\d{3}$/.test(row[qi+1]||''))row.splice(qi,2,row[qi]+row[qi+1])}
 const val=(...names)=>row[idx(...names)]??'';
 const symbol=val('Symbol','Ticker').toUpperCase(),q=number(val('Qty','Quantity','Shares','Contracts')),type=norm(val('Type','Security Type','Option Type')),spread=norm(val('Spread'));
 const isOption=['call','put','c','p'].includes(type);
 if(mode==='options'?!isOption||spread&&spread!=='single'||section.includes('futures')||section.includes('forex'):type&&!['stock','equity','etf','etn','commonstock','stk'].includes(type)||spread&&!['stock','single','equity','etf'].includes(spread)||section.includes('options')||section.includes('futures')||section.includes('forex')){nonEquity++;continue}
 if(!/^[A-Z][A-Z0-9.\-]{0,11}$/.test(symbol)||!q){invalid++;continue}
 let info={multiplier:1};
 if(isOption){
  const expiry=expiration(val('Exp','Expiration','Expiration Date')),strike=number(val('Strike','Strike Price')),optionType=type==='call'||type==='c'?'CALL':'PUT',multiplier=number(val('Multiplier','Contract Multiplier'))??100;
  if(!expiry||strike===null||strike<=0||!Number.isInteger(q)||multiplier<=0){invalid++;continue}
  info={expiry,strike,optionType,multiplier,contractKey:contractKey(symbol,expiry,strike,optionType,multiplier)};
 }
 if(kind==='fills'){
 const date=timestamp(val('Exec Time','Execution Time','Date/Time','Date Time','Time')),p=number(val('Price','Execution Price','Fill Price')),side=norm(val('Side','Action')),signed=side.startsWith('buy')?Math.abs(q):side.startsWith('sell')?-Math.abs(q):q;
 const rawEffect=val('Pos Effect','Position Effect');
 // Standalone TOS Trade History uses signed numeric Qty, often with no + on buys.
 const standalone=head.includes('executiontime')&&head.includes('qty')&&(opening(rawEffect)||closing(rawEffect));
 if(!date||p===null||p<0||(!isOption&&p===0)||(!side&&!/^[+-]/.test(val('Qty','Quantity','Shares','Contracts'))&&q>0&&!standalone)){invalid++;continue}
 const effect=closing(rawEffect)?'toclose':opening(rawEffect)?'toopen':norm(rawEffect),fee= Math.abs(number(val('Commission','Commissions & Fees','Fees'))||0);
 const base=JSON.stringify([account,info.contractKey||symbol,date,signed,p,effect,val('Order ID','Execution ID','Trade ID')]);let n=counts[base]=(counts[base]||0)+1;fills.push({id:base+'#'+n,account,symbol,date,qty:signed,price:p,effect,fee,...info});
 }else{const p=number(val('Trade Price','Average Price','Avg Price','Cost Basis Price'));if(p===null||p<=0){invalid++;continue}positions.push({account,symbol,qty:q,price:p,mark:number(val('Mark','Market Price')),reportedPL:number(val('P/L Open','Open P/L','Unrealized P/L')),...info})}
 }
 if(nonEquity)warnings.push(nonEquity+(mode==='options'?' non-option or unsupported strategy rows excluded (stocks, futures, multi-leg spreads, etc.).':' non-equity rows excluded (options, futures, etc.).'));
 if(invalid)warnings.push(invalid+' unrecognized or invalid '+(mode==='options'?'option':'equity')+' rows skipped.');
 if(!fills.length&&!positions.length)warnings.push('No supported executions or positions found. Use Trade History with execution time, symbol, quantity, price and, for options, expiration, strike and call/put type.');
 return {fills,positions,warnings,hasPositionTable,nonEquity,invalid};
}
function merge(old,next){const m=new Map(old.map(x=>[x.id,x]));for(let x of next)m.set(x.id,x);return [...m.values()]}
function derive(fills){let books=new Map(),trades=[],warnings=[];const sorted=[...fills].sort((a,b)=>a.date.localeCompare(b.date)||Number(closing(a.effect))-Number(closing(b.effect)));
 for(const f of sorted){let key=JSON.stringify([f.account,f.contractKey||f.symbol]),book=books.get(key),remaining=Math.abs(f.qty),direction=Math.sign(f.qty),feeRate=f.fee/remaining;
 if(!book&&closing(f.effect)){warnings.push('Unmatched closing fill: '+contractLabel(f)+' '+f.date+'. Import earlier opening history.');continue}
 if(book&&book.dir!==direction){while(remaining>1e-9&&book.lots.length){let lot=book.lots[0],n=Math.min(remaining,lot.qty);book.realized+=(f.price-lot.price)*book.dir*n*book.multiplier;book.exitValue+=f.price*n;book.exited+=n;book.fees+=(lot.feeRate+feeRate)*n;book.lastExit=f.date;lot.qty-=n;remaining-=n;book.openQty-=n;if(lot.qty<1e-9)book.lots.shift()}
 if(book.openQty<1e-9){book.exitDate=f.date;books.delete(key);book=null}
 }
 if(remaining>1e-9){if(closing(f.effect)){warnings.push('Unmatched closing quantity: '+contractLabel(f)+' '+f.date);continue}
 if(!book){book={id:f.id,account:f.account,symbol:f.symbol,contractKey:f.contractKey,expiry:f.expiry,strike:f.strike,optionType:f.optionType,multiplier:f.multiplier||1,dir:direction,entryDate:f.date,exitDate:'',lots:[],entered:0,exited:0,openQty:0,entryValue:0,exitValue:0,realized:0,fees:0,lastExit:''};books.set(key,book);trades.push(book)}
 book.lots.push({qty:remaining,price:f.price,feeRate});book.entered+=remaining;book.entryValue+=f.price*remaining;book.openQty+=remaining;
 }}
 return {trades:trades.map(t=>({...t,side:t.dir===1?'Long':'Short',shares:t.entered,entry:t.entryValue/t.entered,exit:t.exited?t.exitValue/t.exited:null,net:t.realized-t.fees,contracts:t.optionType?t.entered:null,openCost:t.lots.reduce((s,l)=>s+l.qty*l.price,0),openFee:t.lots.reduce((s,l)=>s+l.qty*l.feeRate,0)})),warnings};
}
function metrics(t,a={}){const stop=number(a.stop),risk=stop!==null&&(t.dir===1?stop<t.entry:stop>t.entry)?Math.abs(t.entry-stop)*t.shares*(t.multiplier||1):null,days=Math.max(0,Math.round((Date.parse((t.exitDate||new Date().toISOString()).slice(0,10))-Date.parse(t.entryDate.slice(0,10)))/86400000));const entryDte=t.expiry?Math.round((Date.parse(t.expiry)-Date.parse(t.entryDate.slice(0,10)))/86400000):null;return {...t,...a,risk,r:risk?t.net/risk:null,days,entryDte,ret:t.entryValue?t.net/(t.entryValue*(t.multiplier||1))*100:null}}
const api={csv,parseStatement,merge,derive,metrics,number,timestamp,expiration,contractKey,contractLabel};if(typeof module!=='undefined')module.exports=api;else root.Engine=api;
})(typeof window!=='undefined'?window:globalThis);
