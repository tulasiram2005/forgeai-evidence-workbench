import {localToolAnswer} from './engine.mjs';

const clean = text => text.normalize('NFKC').toLowerCase().replace(/[’]/g,"'").replace(/\s+/g,' ').trim();
const singular = text => clean(text).split(' ').map(word =>
  word.endsWith('ies') ? word.slice(0,-3)+'y' : word.replace(/(?<!s)s$/,'')).join(' ');
// The shared conservation index has one entry per original line or CSV record.
const cited = ({id,source,text,row}) => ({id,source,text, ...(row ? {csvRecord:Number(id.split('.')[1])} : {line:Number(id.split('.')[1])})});
const decline = part => ({status:'refused',text:'The supplied documents do not establish “'+part+'”. Check with the supervisor or responsible source.',citations:[]});
const clarification = (text,rows=[]) => ({status:'clarify',text,citations:rows.map(cited)});
const quote = (chunk,tool) => ({status:'answered',text:chunk.text,citations:[cited(chunk)],...(tool?{tool}:{})});

function catalogueRecord(chunk){
  const fields=['code','material','pack_quantity','unit'];
  // Older definitions retained the labelled citation and row without a header array.
  const headers=chunk.columns ?? fields;
  if(headers.length!==chunk.row.length || new Set(headers.map(clean)).size!==headers.length)return [];
  if(!chunk.columns && chunk.text!==fields.map((h,i)=>h+' = '+chunk.row[i]).join(' · '))return [];
  const indexes=fields.map(field=>headers.findIndex(h=>clean(h)===field));
  if(indexes.includes(-1))return [];
  return [{...chunk,row:indexes.map(i=>chunk.row[i])}];
}

function lookup(def,part,rows){
  const q=clean(part).replace(/[?.!]$/,'');
  const pack=q.match(/^how many packs (?:do i need |are (?:needed|required) )?for (\d{1,12}) (.+)$/);
  const target=pack ? pack[2] : q.replace(/^(?:what (?:is|are) (?:the )?(?:pack quantity|unit|material|code|details)(?: for| of)? |what are the details for |look up |show (?:me )?|describe |explain )/,'');
  const rowName=target.replace(/^the /,'');
  const exact=rows.filter(chunk=>{
    const [code,name,,unit]=chunk.row;
    if(clean(code)===rowName || singular(name)===singular(rowName) || clean(code+' '+name)===rowName)return true;
    return pack && [unit+' of '+code,unit+' of '+name].some(x=>singular(x)===singular(rowName));
  });
  if(!exact.length){
    const words=singular(rowName).split(' ');
    const overlapping=rows.filter(c=>words.every(w=>singular(c.row[1]).split(' ').includes(w)));
    if(overlapping.length>1)return clarification('Several material names match. Specify the catalogue code.',overlapping);
    return null;
  }
  if(exact.length>1)return clarification('Several catalogue rows match. Specify the intended row before dispatch.',exact);
  const row=exact[0];
  if(!pack)return quote(row,'csv_lookup');
  const count=Number(pack[1]), size=Number(row.row[2]);
  if(!def.tools.includes('calculator') || !/^\d{1,12}$/.test(row.row[2]) || size<=0)return decline(part);
  const quotient=localToolAnswer(def,count+' / '+size);
  if(quotient?.status!=='answered')return decline(part);
  const packs=Math.ceil(Number(quotient.text));
  return {status:'answered',text:packs+' whole packs for '+count+' '+row.row[3]+' at '+size+' '+row.row[3]+' per pack.',tool:'calculator',citations:[cited(row)],calculation:{count,perPack:size,wholePacks:packs}};
}

function single(def,part){
  const q=clean(part).replace(/[?.!]$/,'');
  if(/\b(?:insurance|valuation|worth|cover|prices?|pricing|costs?|stock|order(?:ing)?|purchase)\b/.test(q))return decline(part);
  if(['which one','what about it'].includes(q))return clarification('Which catalogue material or handling procedure do you mean?');
  if(def.tools.includes('csv_lookup')){
    const rows=def.chunks.filter(c=>c.source===def.catalogue && Array.isArray(c.row)).flatMap(catalogueRecord);
    const response=lookup(def,part,rows);
    if(response)return response;
  }
  const label=q.replace(/^(?:what are the details for |what is (?:the )?|describe |explain |give the source wording for )/,'');
  const notes=def.chunks.filter(c=>c.source===def.dispatchNote && clean(c.topic)===label);
  if(new Set(notes.map(c=>c.text)).size>1)return clarification('The dispatch note gives conflicting instructions. Resolve these entries with the supervisor before dispatch.',notes);
  return notes.length ? quote(notes[0]) : decline(part);
}

export function conservationDesk(def,question){
  if(typeof question!=='string'||!question.trim()||question.length>2000)throw Error('Supply a question of 1 to 2,000 characters.');
  const clauses=question.trim().split(/\?\s+(?=\S)|\s+(?:and also|and|as well as)\s+|,\s*(?=(?:who|what|when|how)\b)/i);
  const parts=clauses.map((clause,i)=>single(def,i>0?clause.replace(/^also,?\s+/i,''):clause));
  if(parts.length===1)return parts[0];
  const citations=[...new Map(parts.flatMap(p=>p.citations).map(c=>[c.id,c])).values()];
  const statuses=new Set(parts.map(p=>p.status));
  return {status:statuses.size===1?parts[0].status:statuses.has('answered')?'partial':'clarify',text:parts.map(p=>p.text).join('\n'),citations,parts};
}
