export const CATEGORIES=[['超市','🛒','#456ce0'],['外食','☕','#ec9a44'],['交通','🚇','#32a4ba'],['房租','🏠','#8071cc'],['账单','💡','#d6ae38'],['购物','🛍️','#d77298'],['旅行','✈️','#598daa'],['娱乐','🎟️','#87914b'],['其他','📌','#8290a5']];
export const MAX_PENCE=999999999;
export const uid=()=>globalThis.crypto.randomUUID();
export function money(input){
 let s=String(input??'').trim().replace(/^GBP\s*/i,'').replace(/£\s*/,'');
 if(/^\(.*\)$/.test(s))s='-'+s.slice(1,-1);
 if(!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s))throw Error('金额格式不正确，请使用 12.50 这样的格式。');
 s=s.replaceAll(',','');const negative=s.startsWith('-');s=s.replace(/^[+-]/,'');
 const [whole,fraction='']=s.split('.');const p=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 if(!Number.isSafeInteger(p)||p<=0||p>MAX_PENCE)throw Error('金额须大于 0，且不超过 £9,999,999.99。');
 return negative?-p:p;
}
export function dateISO(input,order='dmy'){
 const s=String(input??'').trim();let y,m,d,match;
 if((match=s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/))){[,y,m,d]=match;}
 else if((match=s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2}|\d{4})(?:\s.*)?$/))){y=match[3];[d,m]=order==='mdy'?[match[2],match[1]]:[match[1],match[2]];if(y.length===2)y='20'+y;}
 else throw Error('日期无法识别，请用 DD/MM/YYYY 或 YYYY-MM-DD。');
 y=Number(y);m=Number(m);d=Number(d);const dt=new Date(Date.UTC(y,m-1,d));
 if(y<1900||y>2100||dt.getUTCFullYear()!==y||dt.getUTCMonth()+1!==m||dt.getUTCDate()!==d)throw Error('日期不存在或超出 1900–2100 年。');
 return `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}
export function today(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
export function validateEntry(e){
 if(!e||typeof e!=='object'||typeof e.id!=='string'||!e.id||e.id.length>100)throw Error('记录编号无效。');
 if(dateISO(e.date)!==e.date)throw Error('记录日期无效。');
 if(!Number.isSafeInteger(e.pence)||e.pence<=0||e.pence>MAX_PENCE)throw Error('记录金额无效。');
 if(!['expense','refund'].includes(e.kind))throw Error('收支类型无效。');
 if(typeof e.category!=='string'||!e.category.trim()||e.category.length>32)throw Error('分类须为 1–32 个字符。');
 if(typeof e.note!=='string'||e.note.length>200)throw Error('备注不能超过 200 个字符。');
 return {id:e.id,date:e.date,pence:e.pence,kind:e.kind,category:e.category,note:e.note};
}
export function parseCSV(text){
 text=text.replace(/^\ufeff/,'');if(!text.trim())throw Error('文件是空的。');
 let quoted=false;const counts={',':0,';':0,'\t':0};for(let i=0;i<text.length;i++){const c=text[i];if(c==='"')quoted=!quoted;else if(!quoted&&c==='\n')break;else if(!quoted&&c in counts)counts[c]++;}
 const delim=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0][0];
 const rows=[];let row=[],cell='',inQuote=false,closed=false;
 const push=()=>{row.push(cell);cell='';closed=false;};
 for(let i=0;i<text.length;i++){
  const c=text[i];if(inQuote){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{inQuote=false;closed=true;}}else cell+=c;}
  else if(c==='"'){if(cell.trim()||closed)throw Error('CSV 引号格式不正确。');cell='';inQuote=true;}
  else if(c===delim){push();}
  else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;push();if(row.some(x=>x.trim()))rows.push(row);row=[];if(rows.length>20001)throw Error('一次最多导入 20,000 条记录。');}
  else{if(closed&&c.trim())throw Error('CSV 引号后存在额外内容。');if(!closed)cell+=c;}
 }
 if(inQuote)throw Error('CSV 引号未闭合。');push();if(row.some(x=>x.trim()))rows.push(row);
 if(rows.length>20001)throw Error('一次最多导入 20,000 条记录。');return rows;
}
export function guessMapping(headers){
 const aliases={date:['date','transactiondate','completeddate','starteddate','日期','交易日期','交易时间','时间'],amount:['amount','amountgbp','金额','金额英镑','交易金额','支出金额'],category:['category','分类','类别','交易分类'],note:['note','notes','description','merchant','备注','说明','商品','交易对方','描述'],kind:['kind','type','收支','类型','收支类型','收支分类'],currency:['currency','币种','货币']};
 const result={};for(const [key,values] of Object.entries(aliases)){result[key]=headers.findIndex(h=>values.includes(h.toLowerCase().replace(/[\s()（）/£_-]/g,'')));}return result;
}
export function importRows(rows,map,options={}){
 if(map.date<0||map.date==null||map.amount<0||map.amount==null)throw Error('请先选择日期列和金额列。');
 const entries=[],issues=[];
 rows.forEach((row,i)=>{try{
  const get=k=>map[k]>=0?String(row[map[k]]??'').trim():'';
  const currency=get('currency').toUpperCase();if(currency&&!['GBP','£','英镑'].includes(currency))throw Error(`跳过非英镑记录（${currency.slice(0,20)}）。`);
  const raw=money(get('amount'));let kind=(options.sign==='negative'?raw<0:raw>0)?'expense':'refund';
  const k=get('kind').toLowerCase();
  if(map.kind>=0){if(['支出','expense','debit','payment','out','消费'].includes(k))kind='expense';else if(['退款','返现','退款 / 返现','refund','cashback'].includes(k))kind='refund';else if(['收入','income','credit','transfer','转账','不计收支'].includes(k))throw Error('已跳过收入或转账。');else throw Error('无法判断收支类型，请检查列映射或使用金额正负判断。');}
  entries.push(validateEntry({id:uid(),date:dateISO(get('date'),options.dateOrder),pence:Math.abs(raw),kind,category:get('category')||'其他',note:get('note')}));
 }catch(e){issues.push({row:i+2,message:e.message});}});
 return {entries,issues};
}
const fingerprint=e=>JSON.stringify([e.date,e.pence,e.kind,e.category.trim(),e.note.trim()]);
export function prepareImport(incoming,existing,skip=true,mode='content'){
 const fingerprints=new Set(existing.map(fingerprint)),ids=new Set(existing.map(e=>e.id));let duplicates=0;const entries=[];
 for(const item of incoming){const key=fingerprint(item);if(mode==='identity'?ids.has(item.id):fingerprints.has(key)){duplicates++;if(skip)continue;}fingerprints.add(key);const e={...item};if(ids.has(e.id))e.id=uid();ids.add(e.id);entries.push(e);}
 return {entries,duplicates};
}
export function validateBackup(data){
 if(!data||data.app!=='uk-pocket-ledger'||data.version!==1||!Array.isArray(data.entries))throw Error('这不是本程序支持的 JSON 备份。');
 if(data.entries.length>50000)throw Error('备份最多支持 50,000 条记录。');
 const entries=data.entries.map(validateEntry);const ids=new Set(entries.map(e=>e.id));if(ids.size!==entries.length)throw Error('备份中有重复的记录编号。');
 if(!data.budgets||typeof data.budgets!=='object'||Array.isArray(data.budgets))throw Error('预算格式无效。');
 const budgets={};for(const [k,v] of Object.entries(data.budgets)){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(k)||dateISO(k+'-01').slice(0,7)!==k||!Number.isSafeInteger(v)||v<=0||v>MAX_PENCE)throw Error('备份中的预算无效。');budgets[k]=v;}
 return {entries,budgets};
}
export function csvExport(entries){
 const protect=v=>{let s=String(v);if(/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const rows=[['日期','金额','分类','备注','收支类型','币种'],...entries.map(e=>[e.date,(e.pence/100).toFixed(2),e.category,e.note,e.kind==='expense'?'支出':'退款','GBP'])];return '\ufeff'+rows.map(r=>r.map(protect).join(',')).join('\r\n');
}
export function parseReceipt(text){
 const lines=text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);let totalPence=null,date=null;const items=[];
 const currency=/(?:€|\bEUR\b|\bUSD\b|\bAUD\b|\$)/i.test(text)?'other':'GBP';
 for(const line of lines){const d=line.match(/\b(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[/.\-]\d{1,2}[/.\-](?:\d{4}|\d{2}))\b/);if(d&&!date){try{date=dateISO(d[0]);}catch{}}
  const m=line.match(/(?:£\s*)?(-?\d{1,7}(?:,\d{3})*[.,]\d{2})\s*(?:[A-Z*])?\s*$/);if(!m)continue;
  let p;try{p=money(m[1].replace(/,(\d{2})$/,'.$1'));}catch{continue;}
  const label=line.slice(0,m.index).replace(/(?:GBP|£)\s*$/i,'').trim();if(!label)continue;
  if(/^(?:grand\s+total|total(?:\s+(?:to\s+pay|due|amount|gbp))?|amount\s+due|balance\s+due)\s*[:：]?$/i.test(label)){if(p>0)totalPence=p;continue;}
  if(/\b(?:sub\s?total|total|vat|tax|change|cash|card|visa|mastercard|amex|debit|credit|tender|balance|payment|paid|saving[s]?)\b/i.test(label)&&!(/(?:saving|discount|coupon)/i.test(label)&&p<0))continue;
  if(/(?:\d\s*[xX@]\s*£?\d|\b(?:kg|per\s+kg)\b)/i.test(label)||!/[a-z\u4e00-\u9fff]/i.test(label))continue;
  items.push({name:label.slice(0,160),pence:Math.abs(p),kind:p<0?'refund':'expense'});
 }
 const merchant=(lines.find(l=>/[a-z]/i.test(l)&&!/(?:receipt|welcome|thank|tel|www\.|http)/i.test(l)&&!/^\d/.test(l))||'小票消费').slice(0,70);
 return {merchant,date,totalPence,items,currency};
}
export function loadState(storage,key){const raw=storage.getItem(key);if(!raw)return {entries:[],budgets:{},lastBackup:null};const d=JSON.parse(raw);return {...validateBackup(d),lastBackup:typeof d.lastBackup==='string'?d.lastBackup:null};}
export function saveState(storage,key,state){if(state.entries.length>50000)throw Error('本机记录已达 50,000 条，请先备份整理。');validateBackup({app:'uk-pocket-ledger',version:1,...state});storage.setItem(key,JSON.stringify({app:'uk-pocket-ledger',version:1,...state}));return state;}
