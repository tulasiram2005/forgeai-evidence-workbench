import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';

const url=process.argv[2];
const browser=await chromium.launch();
try {
  const page=await browser.newPage({viewport:{width:360,height:800}});
  async function capture(name,selector){
    for(const width of [360,1280]){
      await page.setViewportSize({width,height:800});
      await page.locator(selector).first().evaluate(el=>el.scrollIntoView({block:'start'}));
      await page.screenshot({path:'/tmp/view-'+name+'-'+width+'.png'});
    }
  }
  const external=[];
  page.on('request',request=>{
    if(request.url().startsWith('http') && new URL(request.url()).origin!==new URL(url).origin)external.push(request.url());
  });
  await page.addInitScript({path:new URL('./node_modules/axe-core/axe.min.js',import.meta.url).pathname});
  await page.goto(url);
  await page.locator('#cases .case').first().waitFor();
  for(const width of [360,1280]){
    await page.setViewportSize({width,height:800});
    await page.locator('#open-failures').click();
    assert.equal(await page.locator('#case-filter').inputValue(),'fail');
    assert.equal(await page.locator('#cases .tag.pass').count(),0);
    const row=page.locator('#cases .case summary').first();
    await row.focus();
    await page.keyboard.press('Enter');
    await page.locator('#cases .case[open]').first().waitFor();
    await page.locator('#evidence h2').first().scrollIntoViewIfNeeded();
    await page.screenshot({path:'/tmp/ledger-'+width+'.png'});
    const violations=await page.evaluate(async()=>(await axe.run('.evidence-layout>section')).violations.map(v=>v.id));
    assert.deepEqual(violations,[]);
    await page.locator('#case-search').fill('no-matching-ledger-case');
    assert.match(await page.locator('#case-count').textContent(),/^0 of /);
    await page.locator('#reset-cases').click();
    assert.ok(await page.locator('#case-search').evaluate(el=>el===document.activeElement));
    assert.ok(await page.locator('#cases .case').count()>0);
  }
  await capture('overview','.mast');
  await page.locator('#tab-definition').click();
  await capture('blueprint','#definition');
  await page.locator('#tab-impact').click();
  await page.locator('#impact-demo').click();
  await page.locator('#impact-results summary').first().click();
  await capture('impact','#impact');
  await page.locator('#new-run').click();
  for(const width of [360,1280]){
    await page.setViewportSize({width,height:800});
    await page.locator('#paste-block').evaluate(el=>el.open=true);
    const button=await page.locator('#compile').boundingBox();
    assert.ok(button && button.x>=0 && button.x+button.width<=width && button.y+button.height<=800);
    assert.equal(await page.locator('.intake-body').evaluate(el=>el.scrollWidth<=el.clientWidth),true);
    const violations=await page.evaluate(async()=>(await axe.run('#builder')).violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})));
    assert.deepEqual(violations,[]);
    await page.screenshot({path:'/tmp/intake-'+width+'.png'});
  }
  await page.setViewportSize({width:360,height:800});
  await page.locator('#brief').fill(readFileSync('examples/repair-desk/brief.txt','utf8'));
  await page.locator('#files').setInputFiles(['stock.csv','handover.md'].map(file=>'examples/repair-desk/docs/'+file));
  await page.locator('#staged-list li').nth(1).waitFor();
  assert.equal(await page.locator('#source-count').textContent(),'2 sources staged');
  await page.locator('#compile').click();
  await page.locator('#builder').waitFor({state:'hidden'});
  await page.locator('#tab-runner').click();
  await page.locator('#query').fill('What is the drawer for BX-017?');
  await page.locator('#ask').click();
  await page.locator('#response').getByText('West, upper',{exact:true}).waitFor();
  await capture('runner','#runner');
  await page.locator('#source-dependency').click();
  await page.getByRole('heading',{name:'Source-removal audit'}).waitFor();
  await page.getByText('Without stock.csv',{exact:true}).waitFor();
  await page.locator('#response').getByText('Outcome refused',{exact:true}).waitFor();
  await capture('audit','#response');
  await page.setViewportSize({width:1280,height:800});
  await page.locator('#query').fill('Who inspects worn seals on a Sunday?');
  await page.locator('#ask').click();
  await page.locator('#response').getByText('Why withheld',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Search passages by meaning'}).click();
  await page.getByRole('heading',{name:'Passages to inspect'}).waitFor({timeout:90000});
  const semantic=page.getByRole('heading',{name:'Passages to inspect'}).locator('..');
  const disclosures=semantic.locator('details.related-source');
  const first=disclosures.first();
  const toggle=first.locator('summary');
  for(const width of [360,1280]){
    await page.setViewportSize({width,height:800});
    await toggle.focus();
    await page.keyboard.press('Enter');
    await first.locator('blockquote p').first().waitFor();
    await first.evaluate(el=>el.scrollIntoView({block:'center'}));
    await page.screenshot({path:'/tmp/view-passages-'+width+'.png'});
    assert.match(await toggle.innerText(),/Related, not confirmed/);
    assert.equal(await first.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
    await page.keyboard.press('Escape');
    assert.equal(await first.evaluate(el=>el.open),false);
    assert.ok(await toggle.evaluate(el=>el===document.activeElement));
  }
  const sources=await semantic.locator('blockquote strong').allTextContents();
  assert.ok(sources.length>=3);
  assert.equal(new Set(sources).size,sources.length);
  const names=await page.locator('#response .related-source summary strong').allTextContents();
  assert.equal(new Set(names).size,names.length);
  await page.getByText('Passage search complete.',{exact:true}).waitFor();
  assert.ok(sources.some(source=>source.includes('handover.md')));
  await page.locator('#tab-review').click();
  await page.locator('#review-question').fill('What is the drawer for BX-017?');
  await page.locator('#review-facts').fill('West, upper');
  await page.locator('#review-source').fill('stock.csv');
  await page.locator('#review-form button').click();
  await page.locator('#review-run').click();
  await page.locator('#review-summary').getByText('1 / 1 passed').waitFor();
  await capture('blind-review','#review');
  await capture('blind-result','#review-summary');
  const download=page.waitForEvent('download');
  await page.locator('#review-download').click();
  const receipt=JSON.parse(readFileSync(await (await download).path(),'utf8'));
  assert.equal(receipt.results[0].outcome,'pass');
  assert.equal(receipt.suiteSha256.length,64);
  for(const width of [360,1280]){
    await page.setViewportSize({width,height:800});
    const violations=await page.evaluate(async()=>(await axe.run('#review')).violations.map(v=>v.id));
    assert.deepEqual(violations,[]);
  }
  assert.deepEqual(external,[]);
  console.log(JSON.stringify({record:'West, upper',status:await page.locator('#response .kicker').first().textContent(),sources,external},null,2));
}finally{await browser.close();}
