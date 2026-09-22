import test from 'node:test';
import assert from 'node:assert/strict';
import {money,dateISO,parseCSV,importRows,prepareImport,validateBackup,parseReceipt,csvExport,validateEntry,saveState,loadState} from '../dist/core.mjs';
test('money uses pennies, accepts UK grouping and rejects ambiguous or invalid amounts',()=>{
 assert.equal(money('£1,234.56'),123456);assert.equal(money('0.29'),29);assert.equal(money('-12.50'),-1250);
 for(const v of ['1.234','1,23','Infinity','1e3','',0,'-0.00'])assert.throws(()=>money(v));
});
test('dates distinguish UK and US and reject rollover',()=>{
 assert.equal(dateISO('04/09/2026'),'2026-09-04');assert.equal(dateISO('04/09/2026','mdy'),'2026-04-09');
 assert.equal(dateISO('2026-09-04'),'2026-09-04');assert.throws(()=>dateISO('31/02/2026'));
});
test('CSV preserves commas, quotes, newlines and BOM',()=>{
 assert.deepEqual(parseCSV('\ufeffDate,Amount,Notes\r\n18/09/2026,3.50,"Tea, \"\"large\"\"\nsize"\r\n'),[['Date','Amount','Notes'],['18/09/2026','3.50','Tea, "large"\nsize']]);
 assert.deepEqual(parseCSV('Date;Amount\n18/09/2026;3.50'),[['Date','Amount'],['18/09/2026','3.50']]);
 assert.throws(()=>parseCSV('a,b\n"unfinished'));
});
const entry={id:'a',date:'2026-09-18',pence:350,kind:'expense',category:'外食',note:'Coffee'};
test('import reports bad rows and currencies; signed bank amounts are configurable',()=>{
 const rows=[['18/09/2026','-3.50','Coffee','GBP'],['31/02/2026','-4','bad','GBP'],['18/09/2026','4','bad','USD']];
 const r=importRows(rows,{date:0,amount:1,note:2,currency:3},{sign:'negative',dateOrder:'dmy'});
 assert.equal(r.entries.length,1);assert.equal(r.entries[0].kind,'expense');assert.equal(r.issues.length,2);
});
test('income skipped when type column mapped; refunds retained',()=>{
 const r=importRows([['18/09/2026','12','收入'],['18/09/2026','3','退款']],{date:0,amount:1,kind:2},{});
 assert.equal(r.entries.length,1);assert.equal(r.entries[0].kind,'refund');assert.equal(r.issues.length,1);
});
test('import deduplicates existing entries and repeated rows without overwriting',()=>{
 const fresh={...entry,id:'b',note:'Tea'};
 const r=prepareImport([entry,fresh,{...fresh,id:'c'}],[entry],true);
 assert.equal(r.entries.length,1);assert.equal(r.duplicates,2);
 assert.equal(prepareImport([entry,fresh],[entry],false).entries.length,2);
});
test('backup validates every row and budget instead of silently corrupting local data',()=>{
 const data={app:'uk-pocket-ledger',version:1,entries:[entry],budgets:{'2026-09':100000}};
 assert.deepEqual(validateBackup(JSON.parse(JSON.stringify(data))),{entries:[entry],budgets:{'2026-09':100000}});
 assert.throws(()=>validateBackup({...data,entries:[{...entry,pence:3.5}]}));
 assert.throws(()=>validateBackup({...data,budgets:{'2026-13':1}}));
 assert.throws(()=>validateEntry({...entry,date:'bad'}));
});
test('CSV export escapes formula injection and preserves explicit expense/refund type',()=>{
 const text=csvExport([{...entry,note:'=1+1'},{...entry,id:'b',kind:'refund'}]);
 assert.ok(text.includes("'=1+1"));assert.ok(text.includes('退款'));assert.ok(text.includes('GBP'));
});
test('receipt separates item lines from totals, payment and tax lines',()=>{
 const r=parseReceipt('TESCO EXPRESS\n18/09/2026 14:32\nMILK 1.65\nBREAD 1.20\nCOFFEE 3.50\nSUBTOTAL 6.35\nTOTAL GBP 6.35\nVISA 6.35\nVAT 0.50\nCHANGE 0.00');
 assert.equal(r.date,'2026-09-18');assert.equal(r.totalPence,635);assert.equal(r.items.length,3);assert.equal(r.merchant,'TESCO EXPRESS');
 assert.equal(r.items.reduce((s,x)=>s+x.pence,0),635);
});
test('receipt total includes receipt discounts; negative lines never become positive expense',()=>{
 const r=parseReceipt('SAINSBURYS\nApples 3.00\nNectar saving -0.50\nTOTAL 2.50\nCARD 2.50');
 assert.equal(r.totalPence,250);assert.equal(r.items[1].kind,'refund');assert.equal(r.items[1].pence,50);
});
test('local save/load roundtrip and storage denial leave original bytes intact',()=>{
 let raw=null;const storage={getItem:()=>raw,setItem:(k,v)=>{raw=v;}};
 const state={entries:[entry],budgets:{'2026-09':10000},lastBackup:null};saveState(storage,'test',state);
 assert.deepEqual(loadState(storage,'test'),state);const before=raw;
 assert.throws(()=>saveState({setItem:()=>{throw Error('Quota exceeded');}},'test',{...state,entries:[]}));
 assert.equal(raw,before);assert.throws(()=>loadState({getItem:()=>'{broken'},'test'));
});
test('JSON restore preserves two identical purchases with distinct IDs and repeated restores are safe',()=>{
 const second={...entry,id:'another-purchase'};
 const restored=prepareImport([entry,second],[],true,'identity');assert.equal(restored.entries.length,2);
 assert.equal(prepareImport([entry,second],restored.entries,true,'identity').entries.length,0);
});
