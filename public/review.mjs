import {documentEvidence} from './citation-check.mjs';
import { answer, localToolAnswer } from './engine.mjs';

const words = text => text.normalize('NFKC').toLowerCase().match(/[+-]?\d+(?:[.,]\d+)*|[\p{L}\p{N}]+/gu) ?? [];

function containsPhrase(text, phrase) {
  const tokens = words(text);
  const expected = words(phrase);
  return tokens.some((_, index) => expected.every((word, offset) => tokens[index + offset] === word));
}

export function validateCase(entry) {
  if (!entry || typeof entry.question !== 'string' || !entry.question.trim() || entry.question.length > 2000)
    throw Error('Enter a question of up to 2,000 characters.');
  if (!['answered', 'refused', 'clarify'].includes(entry.status)) throw Error('Choose an expected outcome.');
  const facts = entry.facts ?? [];
  if (!Array.isArray(facts) || facts.length > 12 || facts.some(f => typeof f !== 'string' || !words(f).length || f.length > 300))
    throw Error('Use up to 12 expected phrases, each 1–300 characters.');
  if (entry.status === 'answered' && !facts.length) throw Error('Enter at least one phrase the answer must contain.');
  if (entry.status !== 'answered' && facts.length) throw Error('Only answered cases can require answer phrases.');
  const source = entry.source ?? '';
  if (typeof source !== 'string' || source.length > 300) throw Error('The expected filename is too long.');
  return {question:entry.question.trim(), status:entry.status, facts:facts.map(f => f.trim()), source:source.trim()};
}

async function fingerprint(value) {
  const bytes=new TextEncoder().encode(JSON.stringify(value));
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(hash), byte=>byte.toString(16).padStart(2,'0')).join('');
}

export async function runReview(definition, cases, runner=answer) {
  if (!Array.isArray(cases) || !cases.length || cases.length > 50) throw Error('Add between 1 and 50 questions.');
  const validated = cases.map(validateCase);
  if (new Set(validated.map(c => c.question.toLowerCase())).size !== validated.length) throw Error('Each review question must be distinct.');
  const definitionSha256=await fingerprint(definition);
  const suiteSha256=await fingerprint(validated);
  const byExpected=Object.fromEntries(['answered','refused','clarify'].map(status=>[status,{total:0,passed:0,errors:0}]));
  const results = [];
  for (const entry of validated) {
    const counts=byExpected[entry.status];
    counts.total++;
    let actual;
    try {
      actual=await runner(definition,entry.question);
      if(typeof actual?.text!=='string' || !Array.isArray(actual.citations) || typeof actual.status!=='string')
        throw Error('Runner returned an incomplete response.');
    } catch(error) {
      counts.errors++;
      results.push({passed:false,actual:null,issues:[String(error?.message ?? error)],outcome:'error'});
      continue;
    }
    const {evidence,problems:issues}=documentEvidence(definition.chunks,actual);
    const deterministicTool=['current_date','calculator'].includes(actual.tool) && !actual.citations?.length
      ? localToolAnswer(definition,entry.question) : null;
    const verifiedTool=deterministicTool?.status==='answered' && deterministicTool.tool===actual.tool && deterministicTool.text===actual.text;
    if (actual.status !== entry.status) issues.push('Expected '+entry.status+'; observed '+actual.status+'.');
    for (const fact of entry.facts) {
      if (!containsPhrase(actual.text, fact)) issues.push('Missing phrase: '+fact);
    }
    const relevant=entry.source ? evidence.filter(c=>c.source===entry.source) : evidence;
    if(entry.source && !relevant.length) issues.push('Missing source: '+entry.source);
    else if(!verifiedTool) {
      for(const fact of entry.facts){
        if(!relevant.some(c=>containsPhrase(c.text,fact))) issues.push('Source does not support phrase: '+fact);
      }
    }
    if(!issues.length)counts.passed++;
    results.push({passed:issues.length === 0, issues, actual,outcome:issues.length?'mismatch':'pass'});
  }
  return {version:2, definitionSha256, suiteSha256, byExpected,
    passed:results.filter(r => r.passed).length, total:results.length, cases:validated, results};
}
