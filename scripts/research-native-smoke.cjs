// Run against the real packaged application, including its custom origin/worker.
async function openLabLauncher(page,{allowResume=true}={}){
 await page.locator('[data-workspace=research-lab]').click();
 const prompt=page.locator('#research-cohort-prompt');
 if(allowResume){
  const activeTopic=page.locator('[data-r-action=close-lab-topic]').or(page.locator('#research-question'));
  await prompt.or(activeTopic).first().waitFor();
  if(!await prompt.isVisible()){
   const close=page.locator('[data-r-action=close-lab-topic]');
   if(await close.isVisible())await close.click();
   else{
    const collapsed=page.locator('#research-lab-topics-toggle[aria-expanded=false]');
    if(await collapsed.isVisible())await collapsed.click();
    await page.locator('#research-lab-new-topic').click();
   }
  }
 }
 await prompt.waitFor();
 await page.locator('#research-lab-topics').waitFor();
}

// Exercise the installed Electron renderer at both its full workspace size
// and a narrow desktop window. Restore its original viewport for later checks.
async function verifyResearchWidth(page,surface){
 const original=page.viewportSize();
 const display=original||await page.evaluate(()=>({width:innerWidth,height:innerHeight}));
 const styleErrors=await page.evaluate(()=>[...document.querySelectorAll('link[rel=stylesheet]')]
  .filter(link=>!link.sheet?.cssRules.length).map(link=>link.getAttribute('href')));
 if(styleErrors.length)throw Error('The desktop app could not load '+styleErrors.join(', '));
 const samples=[];
 try{
  for(const width of [1440,800]){
   await page.setViewportSize({width,height:900});
   const sample=await page.evaluate(async()=>{
    await document.fonts.ready;
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    return {width:innerWidth,document:document.documentElement.scrollWidth};
   });
   samples.push(sample);
   if(sample.document>sample.width+1)throw Error(surface+' overflows the desktop window: '+JSON.stringify(sample));
  }
 }finally{await page.setViewportSize(display);}
 console.log(JSON.stringify({nativeResearchWidth:true,surface,samples}));
}

async function verifyLabTopicPanels(page,topicId,{notes,verifyPresentation=false}){
 const tabs=page.getByRole('tablist',{name:/research lab|topic views/i}).filter({has:page.getByRole('tab',{name:'Main',exact:true})});
 const main=page.getByRole('tab',{name:'Main',exact:true});
 const notesTab=page.getByRole('tab',{name:'Notes',exact:true});
 const addData=page.locator('.research-members #research-add-data');
 const right=page.locator('.research-lab-toolbar-right');
 const close=page.locator('[data-r-action=close-lab-topic]');
 await main.waitFor();
 if(await tabs.count()!==1||await main.getAttribute('aria-selected')!=='true')throw Error('The Research Lab topic did not open on Main');
 await addData.waitFor();
 await right.locator('[data-r-action=edit-topic-notes]').waitFor();
 for(const action of ['topic-settings','import-backup','export-project'])await right.locator(`[data-r-action=${action}]`).waitFor();
 const [leftBox,rightBox,windowWidth]=await Promise.all([addData.boundingBox(),right.boundingBox(),page.evaluate(()=>innerWidth)]);
 // The full desktop has a left roster and right-aligned topic toolbar. In
 // compact windows the toolbar wraps above the roster and current results.
 if(!leftBox||!rightBox||rightBox.y+rightBox.height>leftBox.y+1||
    (windowWidth>=1100&&leftBox.x+leftBox.width>=rightBox.x)){
  throw Error('Research Lab topic controls are misplaced: '+JSON.stringify({windowWidth,leftBox,rightBox}));
 }
 await notesTab.click();
 if(await notesTab.getAttribute('aria-selected')!=='true')throw Error('Notes tab did not become active');
 const textarea=page.locator('#research-topic-notes');
 await textarea.waitFor();
 if(await textarea.inputValue()!==notes)throw Error('Research Lab did not preserve topic notes');
 await page.locator('#research-question').waitFor({state:'hidden'});
 await main.click();
 await page.locator('#research-question').waitFor();
 await textarea.waitFor({state:'hidden'});
 await close.click();
 await page.getByRole('heading',{name:'JyotishGPT',exact:true}).waitFor();
 if(verifyPresentation)await verifyResearchWidth(page,'Launchpad');
 if(!page.url().endsWith('#research-lab'))throw Error('Closing the topic left Research Lab');
 await page.locator('#research-question').waitFor({state:'hidden'});
 await page.locator(`[data-r-lab-topic="${topicId}"]`).click();
 await page.locator('#research-question').waitFor();
}

async function runClassicResearchNative(page,{reopen=false,legacy=false,expectExisting=false}={}){
 const original=await page.evaluate(()=>({saved:localStorage.getItem('jyotish-studio.saved.v1'),history:localStorage.getItem('jyotish-studio.history.v1'),tabs:JyotishStateDiagnostics().workspace.length}));
 const topic=await page.evaluate(async({reopen,expectExisting})=>{
  const {createResearchStore,addResearchMembers}=await import('/research-storage.mjs'),store=await createResearchStore();
  try{
   let summary=(await store.listProjects()).find(p=>p.name==='Native Research Smoke'),project=summary?await store.getProject(summary.id):null;
   if(reopen||expectExisting){if(!project||project.notes!=='Retained native Research notes'||project.pins.length!==1)throw Error('Research topic/pin did not survive app upgrade or restart');const pin=await store.getPin(project.pins[0].id);if(pin.notes!=='Frozen native Research evidence')throw Error('Pinned notes were not retained');}
   if(!project){
    project=await store.createProject('Native Research Smoke');const library=JSON.parse(localStorage.getItem('jyotish-studio.saved.v1')),source=library.charts.find(c=>c.kind==='natal');if(!source)throw Error('Native Research test needs a saved chart');
    const next=addResearchMembers(project,[source]);next.notes='Retained native Research notes';project=await store.saveProject(next,{expectedRevision:project.revision});
   }
   return {id:project.id,pins:project.pins.length};
  }finally{store.close();}
 },{reopen,expectExisting});
 await page.locator(legacy?'[data-nav=research]':'[data-workspace=research]').click();
 await page.locator('#research-topic').waitFor();await page.locator('#research-topic').selectOption(topic.id);
 await page.waitForFunction(()=>document.querySelector('#research-workspace')?.dataset.analysisState==='complete',null,{timeout:60000});
 if(!legacy){
  if(await page.locator('[data-workspace=research]').getAttribute('aria-pressed')!=='true')throw Error('Research is not the selected primary workspace');
  if(await page.locator('[data-chart-document],.document-tabs').count())throw Error('Chart navigation leaked into the Research workspace');
  await page.locator('#research-toolbar-slot [data-r-action=new-topic]').waitFor();
  await page.locator(`#research-topic-tabs-slot [data-r-topic-tab="${topic.id}"][aria-selected=true]`).waitFor();
 }
 await page.locator('#research-question').fill('Distribution of Moon signs');await page.locator('#research-query-form button[type=submit]').click();await page.locator('[data-r-action=run-review]').click();
 await page.waitForFunction(()=>!document.querySelector('.research-progress')&&document.querySelector('.research-results')&&document.querySelector('#research-workspace')?.dataset.analysisState==='complete',null,{timeout:60000});
 const errors=await page.locator('.research-error').allTextContents();if(errors.length)throw Error('Native Research failed: '+errors.join('; '));
 const summary=await page.locator('.research-results .research-summary').first().innerText(),eligible=await page.locator('.research-results .research-summary strong').first().innerText();if(Number(eligible)!==1)throw Error('Native Research denominator is wrong: '+JSON.stringify({summary,eligible}));
 if(await page.locator('.research-results [data-r-finding]').count()!==12)throw Error('Native Moon-sign distribution did not produce twelve categories');
 await page.locator('[data-r-finding]').first().click();await page.locator('.research-evidence [data-r-inspect]').first().click();await page.locator('.research-inspector svg').waitFor();
 await page.locator('[data-r-inspector-division="9"]').click();if((await page.locator('.research-inspector svg').getAttribute('aria-label'))!=='D9 South Indian chart')throw Error('Native Research division inspector failed');
 await page.locator('[data-r-action=close-inspector]').click();
 if(!topic.pins){
  await page.locator('[data-r-action=pin][data-r-result=main]').click();await page.locator('#research-dialog-name').fill('Native Moon sign result');await page.locator('#research-dialog-form textarea').fill('Frozen native Research evidence');await page.locator('#research-dialog-form button[type=submit]').click();await page.waitForFunction(()=>!document.querySelector('.research-dialog'));
 }
 if(!legacy){
  await page.locator(`[data-r-close-topic="${topic.id}"]`).click();
  if(await page.locator(`[data-r-topic-tab="${topic.id}"]`).count())throw Error('Research topic tab did not close');
  await page.locator('#research-topic').selectOption(topic.id);
  await page.waitForFunction(()=>document.querySelector('#research-workspace')?.dataset.analysisState==='complete',null,{timeout:60000});
  await page.locator(`[data-r-topic-tab="${topic.id}"][aria-selected=true]`).waitFor();
  const preserved=await page.evaluate(async id=>{const {createResearchStore}=await import('/research-storage.mjs'),store=await createResearchStore();try{const project=await store.getProject(id);return project?.notes==='Retained native Research notes'&&project.pins.length===1;}finally{store.close();}},topic.id);
  if(!preserved)throw Error('Closing a Research topic tab changed its saved project');
 }
 await page.locator(legacy?'[data-nav=chart]':'[data-workspace=charts]').click();
 const after=await page.evaluate(()=>({saved:localStorage.getItem('jyotish-studio.saved.v1'),history:localStorage.getItem('jyotish-studio.history.v1'),tabs:JyotishStateDiagnostics().workspace.length,worker:JyotishStateDiagnostics().research.engine,retainedEvidence:JyotishStateDiagnostics().research.workspace.retainedEvidenceCharts,retainedMembers:JyotishStateDiagnostics().research.workspace.retainedMemberSnapshots}));
 if(after.saved!==original.saved||after.history!==original.history||after.tabs!==original.tabs)throw Error('Research changed Saved, History or main chart tabs');
 if(after.worker.worker||after.worker.pending||after.retainedEvidence!==0||after.retainedMembers!==0)throw Error('Research worker or evidence was retained after leaving the workspace');
 console.log(JSON.stringify({nativeResearch:true,reopen,legacy,expectExisting,customOrigin:page.url(),numericWorker:true,inspectorD9:true,pinned:true,primaryWorkspace:!legacy,topicTabs:!legacy,isolatedLibraries:true,releasedWorker:true}));
}

async function verifyConsoleLayouts(page,{reopen,expectExisting}){
 const lab=page.locator('#research-workspace'), expected=reopen?'classic':expectExisting?'board':'eclipse';
 await lab.locator('.research-lab-layout,.station-bench,.ec-overview').waitFor();
 const layoutMenu=page.locator('.ec-tools details:has([data-layout-choice]) summary');
 if(expected==='eclipse')await layoutMenu.click();
 await page.locator(`[data-layout-choice="${expected}"][aria-pressed=true]`).waitFor();
 const composer=lab.locator('#research-question'),initial=await composer.inputValue();
 await composer.fill('Retain this console draft');
 for(const layout of ['vector','board','reference','classic']){
  if(await layoutMenu.isVisible()&&!await page.locator(`[data-layout-choice="${layout}"]`).isVisible())await layoutMenu.click();
  await page.locator(`[data-layout-choice="${layout}"]`).click();
  await page.locator(`#research-workspace[data-lab-layout="${layout}"]`).waitFor();
  await lab.locator('.research-members #research-member-search').waitFor();
  await lab.locator('.research-lab-history').waitFor();
  if(await composer.inputValue()!=='Retain this console draft')throw Error('Layout switch lost the question');
  const desk=await lab.locator('.is-subject-composer').boundingBox();
  if(layout==='reference'){
   const overview=await lab.locator('.research-subject-overview').boundingBox();
   if(!desk||!overview||Math.abs(desk.width-overview.width)>1||Math.abs(desk.x-overview.x)>1||desk.width>861||desk.y+desk.height>overview.y)
    throw Error('Reference Desk composer and overview do not align: '+JSON.stringify({desk,overview}));
   const calendar=lab.locator('.vector-calendar-details');
   if(await calendar.getAttribute('open')===null)await calendar.locator('summary').click();
  }else if(!desk||desk.width>321||Math.abs(desk.width-desk.height)>2)throw Error('Expected square subject composer: '+layout+' '+JSON.stringify(desk));
  if(layout==='classic')continue;
  const bench=lab.locator(layout==='board'?'.board-bench':'.vector-bench');
  const scope=await bench.locator('.station-calendar').boundingBox();
  const people=await bench.locator('.research-members').boundingBox();
  if(!scope||!people||(layout==='board'?scope.y+scope.height>people.y+1:scope.x+scope.width>people.x+1))throw Error('Console workstation geometry missing: '+layout);
  const font=layout==='reference'?'Barlow Condensed':layout==='vector'?'Station Mono':'Board Type';
  if(layout==='reference'){
   if(!(await composer.evaluate(el=>getComputedStyle(el).fontFamily)).includes(font))throw Error('Reference Desk writing font is missing');
   const rim=await lab.locator('.is-subject-composer').evaluate(el=>getComputedStyle(el).backgroundImage);
   if(!rim.includes('gradient'))throw Error('Reference Desk copper border is missing');
  }
  const loaded=await page.evaluate(async name=>(await document.fonts.load(`14px "${name}"`)).some(face=>face.status==='loaded'),font);
  if(!loaded)throw Error('Bundled console font unavailable: '+font);
  await lab.locator('#research-add-data').click();
  const panel=lab.getByRole('region',{name:'Add data'});
  await panel.waitFor();
  if(await panel.evaluate(el=>getComputedStyle(el.parentElement).position)==='fixed')throw Error('Console data editor is floating');
  await panel.getByRole('button',{name:'Close Add data'}).click();
 }
 await page.locator('[data-layout-choice="eclipse"]').click();
 await lab.locator('.ec-overview').waitFor();
 await lab.locator('.ec-side .research-members').waitFor();
 if(await composer.inputValue()!=='Retain this console draft')throw Error('Eclipse lost the question draft');
 await layoutMenu.click();
 await page.locator('[data-layout-choice="classic"]').click();
 await composer.fill(initial);
 console.log(JSON.stringify({nativeConsoles:true,reopen,initialLayout:expected,fiveLayouts:true,distinctWorkstations:true,alignedReferenceDesk:true,bundledFonts:true,inlineData:true,retainedDraft:true}));
}

async function runLabResearchNative(page,{reopen=false,expectExisting=false,expectLegacyPin=false,expectLauncher=false,expectTopicPanels=false,verifyPresentation=false,consoleLayoutsSupported=true}={}){
 const title='Native Research Smoke',datasetTitle='Native CSV evidence';
 const question='Distribution of Moon signs where Minutes played >= 10';
 const original=await page.evaluate(()=>({
  saved:localStorage.getItem('jyotish-studio.saved.v1'),
  history:localStorage.getItem('jyotish-studio.history.v1'),tabs:JyotishStateDiagnostics().workspace.length
 }));
 const topic=await page.evaluate(async({title,question,reopen,expectExisting,expectLegacyPin})=>{
  const {createResearchStore,addResearchMembers}=await import('/research-storage.mjs');
  const store=await createResearchStore();
  try{
   const summary=(await store.listProjects()).find(project=>project.name===title);
   let project=summary?await store.getProject(summary.id):null;
   if((reopen||expectExisting)&&!project)throw Error('Research topic did not survive startup');
   if(!project){
    const library=JSON.parse(localStorage.getItem('jyotish-studio.saved.v1'));
    const source=library.charts.find(chart=>chart.kind==='natal');
    if(!source)throw Error('Native Research test needs a saved chart');
    project=await store.createProject(title);
    const next=addResearchMembers(project,[source]);
    next.notes='Retained native Research notes';
    project=await store.saveProject(next,{expectedRevision:project.revision});
   }
   if(project.notes!=='Retained native Research notes'||project.members.length!==1)throw Error('Research topic data changed');
   if(expectLegacyPin){
    if(project.pins.length!==1)throw Error('Previous installer pin was not retained');
    const pin=await store.getPin(project.pins[0].id);
    if(pin.notes!=='Frozen native Research evidence')throw Error('Pinned evidence was not retained');
   }
   const priorResult=(await store.listPromptResults(project.id)).find(prompt=>prompt.query===question);
   if((reopen||expectExisting&&!expectLegacyPin)&&!priorResult)throw Error('Saved Research Lab result did not survive startup');
   return {id:project.id,memberId:project.members[0].id,priorResultId:priorResult?.id};
  }finally{store.close();}
 },{title,question,reopen,expectExisting,expectLegacyPin});

 await page.locator('[data-workspace=research]').click();
 await page.locator(`[data-r-library-topic="${topic.id}"]`).click();
 await page.locator('#continue-research').waitFor();
 if(verifyPresentation){
  await verifyResearchWidth(page,'Research library');
  const cover=page.locator('.research-library-layout > .research-topic-summary.research-observatory-cover');
  const art=await cover.evaluate(async el=>{
   const loaded=new Image();loaded.src='/assets/research/brass-observatory.webp';await loaded.decode();
   const backdrop=getComputedStyle(el.closest('.research-page')).backgroundColor;
   return {width:loaded.naturalWidth,backdrop,painted:getComputedStyle(el,'::before').backgroundImage.includes('brass-observatory.webp')};
  });
  if(!art.painted||art.width<1000||art.backdrop!=='rgb(10, 9, 11)')throw Error('The Observatory library cover did not load');
  console.log(JSON.stringify({nativeObservatoryArtwork:true,...art}));
 }
 if(await page.locator('#research-question').count())throw Error('Research Library exposed the Lab prompt');
 if(expectLegacyPin){
  await page.locator('[data-r-library-view=analyses]').click();
  await page.getByRole('button',{name:'Native Moon sign result'}).click();
  await page.getByText('Frozen native Research evidence',{exact:true}).waitFor();
 }
 await page.locator('#continue-research').click();
 await page.locator('#research-question').waitFor();
 if(consoleLayoutsSupported)await verifyConsoleLayouts(page,{reopen,expectExisting});
 else if(await page.locator('[data-layout-choice="classic"]').count())await page.locator('[data-layout-choice="classic"]').click();
 const labTopic=page.locator(`[data-r-lab-topic="${topic.id}"]`);
 const hasLauncher=await page.locator('#research-lab-topics').count()>0;
 if(expectLauncher&&!hasLauncher)throw Error('Expected native Research Lab launcher and topic list');
 if(hasLauncher)await page.locator('#research-lab-topics-toggle[aria-expanded=false]').waitFor();
 else{
  await page.locator(`#research-topic-tabs-slot [data-r-topic-tab="${topic.id}"][aria-selected=true]`).waitFor();
 }
 await page.locator('[data-workspace=research-lab][aria-pressed=true]').waitFor();
 await page.locator('#research-question').waitFor();
 if(await page.locator('[data-chart-document],.document-tabs').count())throw Error('Chart navigation leaked into Research Lab');

 if(!topic.priorResultId){
  await page.locator('#research-add-data').click();
  const dialog=page.getByRole('dialog',{name:'Add data'});
  await dialog.locator('#research-data-csv').setInputFiles({
   name:'native-csv-evidence.csv',mimeType:'text/csv',buffer:Buffer.from(`person_id,Minutes played\n${topic.memberId},42\n`)
  });
  await dialog.locator('#research-data-title').fill(datasetTitle);
  await dialog.getByRole('button',{name:'Review matches'}).click();
  await dialog.getByRole('button',{name:'Attach dataset'}).click();
  await dialog.locator('.research-data-attached strong').filter({hasText:datasetTitle}).waitFor();
  await dialog.getByRole('button',{name:'Close Add data'}).click();
  await page.locator('#research-question').fill(question);
  await page.locator('#research-query-form button[type=submit]').click();
  await page.locator('.research-data-review').waitFor();
  await page.locator('[data-r-action=run-review]').click();
 }
 const savedQuestion=page.locator('.research-prompt-history [data-r-prompt]').filter({hasText:question});
 if(!topic.priorResultId){
  await page.locator('.research-result-heading h2').filter({hasText:question}).waitFor({timeout:60000});
  await page.getByRole('button',{name:'Close topic',exact:true}).click();
 }
 await savedQuestion.waitFor({timeout:60000});
 const savedId=await savedQuestion.getAttribute('data-r-prompt');
 if(topic.priorResultId&&savedId!==topic.priorResultId)throw Error('Research Lab replaced the saved result during upgrade');
 await savedQuestion.click();
 await page.locator('.research-results-data').waitFor();
 const evidence=await page.evaluate(async({topicId,savedId,datasetTitle})=>{
  const {createResearchStore}=await import('/research-storage.mjs'),store=await createResearchStore();
  try{
   const report=await store.getPromptResult(topicId,savedId);
   const datasets=await store.listResearchDatasets(topicId);
   const source=report.result.context.data.sources[0];
   return {
    eligible:report.result.eligible,matched:report.result.context.data.matched,
    dataset:datasets.some(dataset=>dataset.title===datasetTitle&&dataset.id===source.id&&dataset.version===source.version)
   };
  }finally{store.close();}
 },{topicId:topic.id,savedId,datasetTitle});
 if(evidence.eligible!==1||evidence.matched!==1||!evidence.dataset)throw Error('Native CSV evidence did not persist: '+JSON.stringify(evidence));
 if(await page.locator('.research-results [data-r-finding]').count()!==12)throw Error('Native Moon-sign distribution did not produce twelve categories');
 if(verifyPresentation){
  await verifyResearchWidth(page,'Research Lab results');
  await page.locator('[data-layout-choice="eclipse"]').click();
  await page.locator('.ec-wheel').waitFor();
  const ranks=page.locator('button.ec-frequency');
  if(await ranks.count()!==12)throw Error('Eclipse must retain all twelve signs');
  await page.locator('[data-ec-style="bars"]').click();
  await page.locator('.ec-register .ec-meter').first().waitFor();
  await page.locator('button.ec-frequency:enabled').first().press('Enter');
  await page.locator('.ec-scope[data-r-followup-count="1"]').waitFor();
  await page.locator('.ec-side [data-r-action="clear-evidence"]').click();
  await page.locator('.ec-tools details:has([data-layout-choice]) summary').click();
  await page.locator('[data-layout-choice="classic"]').click();
  await page.locator('.research-graph').first().waitFor();
  console.log(JSON.stringify({nativeEclipse:true,restoredDataset:true,wheelAndBars:true,keyboardScope:true}));
  const plot=page.locator('.research-graph').first(),firstBar=plot.locator('.research-column').first();
  if(await plot.evaluate(el=>getComputedStyle(el).backgroundColor)!=='rgb(18, 17, 21)'||
     await firstBar.evaluate(el=>el.getBoundingClientRect().width)!==76)throw Error('Research graph defaults are not compact Observatory');
  await page.locator('[data-action=app-settings]').click();
  const settings=page.getByRole('dialog',{name:'App settings'});
  await settings.getByLabel('Graph background').selectOption('ivory');
  await settings.getByLabel('Graph spacing').selectOption('wide');
  if(await plot.evaluate(el=>getComputedStyle(el).backgroundColor)!=='rgb(255, 254, 250)'||
     await firstBar.evaluate(el=>el.getBoundingClientRect().width)!==112)throw Error('Graph settings did not update the installed app');
  await settings.getByRole('button',{name:'Reset appearance'}).click();
  await settings.getByRole('button',{name:'Done'}).click();
  console.log(JSON.stringify({nativeGraphAppearance:true,defaultPaper:'observatory',compactWidth:76,liveSettings:true}));
  const datum=page.locator('.research-results [data-r-finding]').first();
  const id=await datum.getAttribute('data-r-finding');
  await datum.focus();
  await page.keyboard.press('Enter');
  const evidencePanel=page.locator('.research-evidence');
  await evidencePanel.waitFor();
  await evidencePanel.getByRole('button',{name:'Close evidence'}).click();
  await evidencePanel.waitFor({state:'hidden'});
  console.log(JSON.stringify({nativeResearchKeyboard:true,activatedFinding:id}));
  const scope=page.locator('[data-r-followup-scope][data-r-followup-count="1"]');
  await page.getByRole('heading',{name:'Ask about this result'}).waitFor();
  await scope.waitFor();
  await page.getByRole('heading',{name:'Previous topics'}).waitFor({state:'detached'});
  const followupBox=await page.locator('.research-lab-followup').boundingBox();
  const resultBox=await page.locator('.research-result-heading').boundingBox();
  if(!followupBox||!resultBox||followupBox.x<=resultBox.x+resultBox.width)throw Error('The follow-up composer is not beside the result');
  await page.locator('[data-layout-choice="vector"]').click();
  const desk=await page.locator('.station-logbook .research-lab-followup').boundingBox();
  const monitor=await page.locator('.station-monitor').boundingBox();
  if(!desk||desk.width>400||!monitor||desk.x<monitor.x+monitor.width-1)throw Error('Vector follow-up exceeds its side desk or overlaps the result');
  await page.locator('#research-question').fill('which nakshatra has the highest frequency here');
  await page.locator('#research-query-form button[type=submit]').click();
  await page.locator('.research-review-question').filter({hasText:'Show how often Moon nakshatras occur.'}).waitFor();
  await page.getByRole('button',{name:'Close interpretation'}).click();
  await page.locator('[data-layout-choice="classic"]').click();
  console.log(JSON.stringify({nativeContextualFrequency:true,sidebarWidth:desk.width}));
  const followup="What nakshatras are most common among these guys, any planet doesn't matter.";
  const composer=page.locator('#research-question');
  await composer.fill(followup);
  await page.locator('#research-query-form button[type=submit]').click();
  await page.locator('.research-review-question').filter({hasText:'Show how often nakshatras occur.'}).waitFor();
  if(!(await page.locator('[data-r-followup-review]').innerText()).includes('1 chart'))throw Error('The query left its saved chart scope');
  await page.getByRole('button',{name:'Run analysis'}).click();
  const subtopic=page.locator('.research-subtopic-list [data-r-prompt]').filter({hasText:followup});
  await subtopic.waitFor({timeout:60000});
  const subtopicId=await subtopic.getAttribute('data-r-prompt');
  const sequence=await page.locator('[data-r-thread-step]').evaluateAll(steps=>steps.map(step=>step.dataset.rThreadStep));
  if(sequence.length!==2||sequence[0]!==savedId||sequence[1]!==subtopicId)throw Error('The saved follow-up did not stay below its parent');
  await page.locator('[data-layout-choice="reference"]').click();
  const caption=page.locator('.console-result-caption');
  await caption.getByRole('heading',{name:followup}).waitFor();
  const previousSize=page.viewportSize()||await page.evaluate(()=>({width:innerWidth,height:innerHeight}));
  let headingSizes;
  try{
   await page.setViewportSize({width:1440,height:900});
   headingSizes=await page.evaluate(async()=>{
    await document.fonts.ready;
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    function measure(selector,container){
     const rect=document.querySelector(selector).getBoundingClientRect();
     const region=document.querySelector(container),style=getComputedStyle(region);
     const start=parseFloat(style.paddingLeft),end=parseFloat(style.paddingRight);
     const available=region.clientWidth-start-end;
     const center=region.getBoundingClientRect().left+region.clientLeft+start+available/2;
     return {selector,width:rect.width,height:rect.height,available,centerError:Math.abs(rect.x+rect.width/2-center)};
    }
    return [measure('.console-subject-bar [role=tablist]','.console-subject-bar'),measure('.console-result-caption','.research-results')];
   });
   for(const size of headingSizes){
    if(size.width>=size.available-20||size.centerError>2)
     throw Error('Research heading geometry: '+JSON.stringify(size));
   }
  }finally{await page.setViewportSize(previousSize);}
  await page.locator('.console-result-details summary').click();
  await page.locator('.console-result-details [data-r-followup-origin] button').waitFor();
  await page.locator('.console-result-details summary').click();
  if(await caption.getByRole('button',{name:'Parent topic'}).getAttribute('data-r-prompt')!==savedId)
   throw Error('Compact result header lost its parent topic');
  console.log(JSON.stringify({nativeCompactHeadings:true,reopen,subjectTabsWidth:headingSizes[0].width,captionHeight:headingSizes[1].height}));
  await page.locator('[data-layout-choice="classic"]').click();
  await page.getByRole('tab',{name:'Search topics'}).click();
  await page.getByRole('searchbox',{name:'Search topics in this subject'}).fill('planet doesn');
  await page.locator(`.research-topic-search-panel [data-r-prompt="${subtopicId}"]`).click();
  await page.locator(`[data-r-thread-step="${subtopicId}"].is-active`).waitFor();
  await page.getByRole('button',{name:'Close topic',exact:true}).click();
  await page.getByRole('heading',{name:'Subject overview'}).waitFor();
  const promptBox=await page.locator('.research-lab-prompt').boundingBox();
  const overviewBox=await page.locator('.research-subject-overview').boundingBox();
  if(!promptBox||!overviewBox||Math.abs(promptBox.x+promptBox.width/2-overviewBox.x-overviewBox.width/2)>2||promptBox.y+promptBox.height>overviewBox.y+1)throw Error('Ask Jyotish is not above the subject overview');
  await savedQuestion.click();
  await scope.waitFor();
  console.log(JSON.stringify({nativeResearchTopicNavigation:true,scopedCharts:1,overviewOnClose:true,savedResultReopened:true,centeredComposer:true,
   localContextualQuery:true,sideFollowup:true,threadOrder:true,topicSearch:true}));
 }
 const errors=await page.locator('.research-error').allTextContents();
 if(errors.length)throw Error('Native Research failed: '+errors.join(' · '));

 await page.locator(`.research-members [data-r-inspect="${topic.memberId}"]`).click();
 await page.locator('.research-inspector svg').waitFor();
 await page.locator('[data-r-inspector-division="9"]').click();
 await page.locator('.research-inspector svg[aria-label="D9 South Indian chart"]').waitFor();
 await page.locator('.research-inspector-positions').waitFor();
 await page.locator('[data-r-action=close-inspector]').click();
 if(expectTopicPanels)await verifyLabTopicPanels(page,topic.id,{notes:'Retained native Research notes',verifyPresentation});
 else if(hasLauncher){
  await page.locator('#research-lab-topics-toggle').click();
  await labTopic.waitFor();
  await labTopic.click();
  await page.locator('#research-lab-topics-toggle[aria-expanded=false]').waitFor();
 }else{
  await page.locator(`[data-r-close-topic="${topic.id}"]`).click();
  await page.locator(`[data-r-topic-tab="${topic.id}"]`).waitFor({state:'detached'});
  await page.locator('#research-topic').selectOption(topic.id);
  await page.locator(`[data-r-topic-tab="${topic.id}"][aria-selected=true]`).waitFor();
 }
 await savedQuestion.waitFor();

 await page.locator('[data-workspace=charts]').click();
 const after=await page.evaluate(()=>({
  saved:localStorage.getItem('jyotish-studio.saved.v1'),
  history:localStorage.getItem('jyotish-studio.history.v1'),tabs:JyotishStateDiagnostics().workspace.length,
  worker:JyotishStateDiagnostics().research.engine,retainedEvidence:JyotishStateDiagnostics().research.workspace.retainedEvidenceCharts,
  retainedMembers:JyotishStateDiagnostics().research.workspace.retainedMemberSnapshots
 }));
 if(after.saved!==original.saved||after.history!==original.history||after.tabs!==original.tabs)throw Error('Research changed Saved, History or main chart tabs');
 if(after.worker.worker||after.worker.pending||after.retainedEvidence!==0||after.retainedMembers!==0)throw Error('Research retained the worker or chart evidence on exit');
 console.log(JSON.stringify({nativeResearchLab:true,reopen,numericWorker:true,customOrigin:page.url(),
  csvFilter:true,datasetVersionRetained:true,inspectorD9:true,savedQuestionRetained:!!topic.priorResultId,
  legacyPinRetained:expectLegacyPin,desktopLauncher:hasLauncher,topicPanels:expectTopicPanels,releasedWorker:true}));
}

async function runResearchNative(page,options={}){
 return await page.locator('[data-workspace=research-lab]').count()
  ?runLabResearchNative(page,options)
  :runClassicResearchNative(page,options);
}
module.exports={runResearchNative,openLabLauncher,verifyLabTopicPanels};
