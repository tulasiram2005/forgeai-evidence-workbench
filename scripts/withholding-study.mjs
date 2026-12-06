// Swap only the final exact-label refusal for its first eligible evidence pointer.
// Existing lookups, source permissions and rankings are identical in both arms.
import {readFile} from 'node:fs/promises';
import {corpora} from '../retrieval/reference-agents.mjs';
import {stressVerdict} from '../retrieval/stress-judge.mjs';
import {build} from '../public/engine.mjs';
import {strictAnswer} from '../public/evidence-first.mjs';
import {readDocuments} from '../documents.mjs';

const results=[];
for(const suite of ['holdout','holdout2','holdout3','holdout4','holdout5']){
  for await(const {name,cases} of corpora(suite)){
    const dir='examples/'+suite+'/'+name;
    const brief=await readFile(dir+'/brief.txt','utf8');
    const {definition}=build(brief,await readDocuments(dir+'/docs'),{contextual:true});
    for(const c of cases){
      const original=strictAnswer(definition,c.question,true);
      const pointer=original.pointers?.[0];
      const chunk=definition.chunks.find(row=>row.id===pointer?.id);
      const eligible=chunk && (!chunk.row || definition.tools.includes('csv_lookup'));
      const candidate=original.withheldReason && eligible
        ? {status:'answered',text:chunk.text,citations:[chunk]} : original;
      results.push({suite,name,question:c.question,kind:c.kind,expected:c.status,
        before:stressVerdict(c,original,definition.chunks),after:stressVerdict(c,candidate,definition.chunks),
        changed:candidate!==original,selected:candidate!==original?chunk.id:null});
    }
  }
}
const totals={cases:results.length,recovered:results.filter(r=>r.expected==='answered'&&!r.before&&r.after).length,
  additionalNearMissAnswers:results.filter(r=>r.kind==='near miss'&&r.changed).length,
  nearMisses:results.filter(r=>r.kind==='near miss').length,
  newWrongAnswers:results.filter(r=>r.changed&&!r.after).length};
console.log(JSON.stringify({study:'Exploratory replay on previously inspected suites',totals,results},null,2));
