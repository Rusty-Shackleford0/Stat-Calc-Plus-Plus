/* StatCalc ++ app. Wiring: the composition root of StatCalc ++. bundle.py places this file inside the shell
   script at its APP SLOT line, where the template's demo app stood, so it shares the shell's scope ($, S, APP,
   LMC, log, tm, refreshStrip, setTab). It carries the original main.js flow (Run, Bootstrap or Continue,
   results, report, export, Start over) onto five tabs, and adds the Data card sections, saved data sets,
   the status strip and the fork keys. Owns no math of its own: every number comes from the carried modules. */
const SC=window.StatCalc2,SCC=SC.Contracts,SDC=SC.SavedDataCheck,FMT=SC.TraceValueFormat;

let fileDataset=null;   /* last file parsed, or the saved data set loaded */
let loadedName=null;    /* the saved data set's name while one is loaded */
let mode="file";        /* which entry is active on Import: "file" or "grid" */
let analysis=null;      /* the current Run */
let running=null;       /* bootstrap handle while a run is going */
let boot={done:0,total:0,seed:0};
let resultsReady=false; /* Bootstrap or Continue has finished for this Run */
let stale=false;        /* the data changed after the last Run */
let preset=SCC.ConfidenceLevels.defaultPercent;

/* kept data: settings and saved data sets (savedData contract) */
let DATA={settings:null,datasets:[]};
try{const raw=JSON.parse(localStorage.getItem(APP.dataStore)||"{}");
  try{DATA.settings=raw.settings?SDC.checkSettings(raw.settings):null}catch(x){DATA.settings=null}
  DATA.datasets=(Array.isArray(raw.datasets)?raw.datasets:[]).map(e=>{try{return SDC.checkDataset(e)}catch(x){return null}}).filter(Boolean)}catch(e){}
function saveData(){try{localStorage.setItem(APP.dataStore,JSON.stringify(DATA));return true}catch(e){return false}}

const level=SC.ConfidenceLevel.attach($("levelGroup"),$("levelCustom"),settingsChanged);
SC.ChartDraw.installTooltip($("vizTip"));
const grid=SC.DataGrid.attach($("dataGrid"),{addRow:$("gridAddRow"),addColumn:$("gridAddColumn"),clear:$("gridClear")},updateSummary);
function utcNow(){return new Date().toISOString().replace(/\.\d{3}Z$/,"Z")}

/* Problems: the original's message, in the tool message form, beside its step and in the log */
function showProblem(box,what,problem){const m=tm(what,"stopped",problem.message,"");box.textContent=m;box.hidden=false;log(m);
  const field=$(problem.field);if(field&&field.focus&&field.tagName!=="TABLE")field.focus()}
function clearProblem(box){box.hidden=true;box.textContent=""}

/* settings: confidence level and bootstrap fields, kept between visits */
document.querySelectorAll("#levelGroup [data-level]").forEach(b=>b.addEventListener("click",()=>{preset=Number(b.dataset.level)}));
function currentSettings(){const keep=DATA.settings||{resamples:SCC.BootstrapLimits.resamplesDefault,seed:SCC.BootstrapLimits.seedMin};
  const whole=(v,min,max,dflt)=>{const t=String(v).trim(),n=Number(t);return /^\d+$/.test(t)&&n>=min&&n<=max?n:dflt};
  const B=SCC.BootstrapLimits,lv=level.current();
  return {preset:preset,custom:lv.ok?$("levelCustom").value.trim():"",resamples:whole($("bootResamples").value,B.resamplesMin,B.resamplesMax,keep.resamples),seed:whole($("bootSeed").value,B.seedMin,B.seedMax,keep.seed)}}
function settingsChanged(){try{DATA.settings=SDC.checkSettings(currentSettings());saveData()}catch(x){}refreshStrip()}
function applySettings(v){const b=document.querySelector('#levelGroup [data-level="'+v.preset+'"]');if(b)b.click();
  if(v.custom){$("levelCustom").value=v.custom;$("levelCustom").dispatchEvent(new Event("input"))}
  $("bootResamples").value=v.resamples;$("bootSeed").value=v.seed;refreshStrip()}
["bootResamples","bootSeed"].forEach(id=>$(id).addEventListener("change",settingsChanged));

/* the results tabs say plainly when there is nothing to show, or when what they show is out of date */
const STATES=[["breakdownState","Breakdown","breakdownCards"],["intervalState","Intervals","intervalCards"],["findingState","Findings","findingCards"],["reportState","Report","reportBody"]];
function paintState(){STATES.forEach(([id,what,box],i)=>{let m="";
    if(!analysis)m=tm(what,"empty","Nothing has been run yet","load data on Import and press Run");
    else if(stale)m=tm(what,"out of date","The data changed after the last Run","press Run on Import");
    else if(i>0&&!resultsReady)m=tm(what,"waiting","Bootstrap or Continue has not been chosen for this Run","choose one on Breakdown");
    $(id).textContent=m;$(id).classList.toggle("hide",!m);$(box).classList.toggle("hide",!!m)});
  const off=!analysis||stale;
  $("choiceState").textContent=off?$("breakdownState").textContent:"";$("choiceState").classList.toggle("hide",!off);
  $("nextChoice").classList.toggle("hide",off);if(off)$("bootSettings").hidden=true;
  $("reportSummary").classList.toggle("hide",!resultsReady||stale);$("reportMeta").classList.toggle("hide",!resultsReady||stale);
  refreshStrip()}

/* Import: entry, file, grid */
function setMode(next){mode=next;
  ["File","Grid"].forEach(k=>{const on=next===k.toLowerCase();$("tab"+k).setAttribute("aria-pressed",String(on));$("tab"+k).setAttribute("aria-selected",String(on))});
  $("panelFile").hidden=next!=="file";$("panelGrid").hidden=next!=="grid";updateSummary()}
function updateSummary(){let text;
  if(mode==="file")text=fileDataset?(fileDataset.fileName||loadedName)+" is ready: "+fileDataset.rowCount+" rows, "+fileDataset.columns.length+" columns.":"No file loaded yet.";
  else{const filled=grid.filledCount();text=filled?filled+" cells filled in the grid.":"The grid is empty."}
  $("runSummary").textContent=text;
  if(analysis&&!stale){stale=true;if(running)running.stop();paintState()}   /* data changed after a Run: results wait for the next Run */
  refreshStrip()}
$("tabFile").addEventListener("click",()=>setMode("file"));
$("tabGrid").addEventListener("click",()=>setMode("grid"));
function describe(ds,name){const kinds=ds.columns.map(c=>c.name+" ("+c.kind+")");
  return name+": "+ds.rowCount+" rows, "+ds.delimiter+" separated, "+(ds.hasHeader?"header found":"no header")+". Columns: "+kinds.join(", ")+"."}
SC.FileImport.attach($("dropZone"),$("fileInput"),(text,name)=>{clearProblem($("importProblem"));
  const parsed=SC.Parser.parseFile(text,name);loadedName=null;
  if(!parsed.ok){fileDataset=null;showProblem($("importProblem"),"Import",parsed.problem);updateSummary();return}
  fileDataset=parsed.value;$("fileMeta").textContent=describe(fileDataset,name);log("Import: "+name+" read, "+fileDataset.rowCount+" rows, "+fileDataset.columns.length+" columns");updateSummary()},
  problem=>showProblem($("importProblem"),"Import",problem));

/* Run: build the Analysis, breakdown and formula intervals (as the original main.js) */
function buildReports(dataset,lv){return dataset.columns.map((col,i)=>{let summary=null;const intervals=[];
  if(col.kind==="quantitative"){summary=SC.Quantitative.summarize(col);
    [SC.TInterval.run(summary,lv),summary.n>=1?SC.MedianInterval.run(col,summary,lv):null,SC.SdInterval.run(summary,lv)].forEach(iv=>{if(iv)intervals.push(iv)})}
  else if(col.kind==="qualitative"){summary=SC.Qualitative.summarize(col);summary.categories.forEach(c=>intervals.push(SC.Wilson.run(c.count,summary.n,lv,col.name,c.category)))}
  return {columnNumber:i+1,column:col,summary:summary,intervals:intervals,findings:null}})}
function run(){clearProblem($("importProblem"));if(running)running.stop();
  const lv=level.current();if(!lv.ok){showProblem($("importProblem"),"Run",lv.problem);return}
  const data=mode==="file"?(fileDataset?{ok:true,value:fileDataset}:{ok:false,problem:{field:"fileInput",code:SCC.InputProblemCodes.empty,message:"Load a .txt or .csv file first, or switch to Enter by hand."}}):grid.read();
  if(!data.ok){showProblem($("importProblem"),"Run",data.problem);return}
  analysis={version:SCC.ExportLayout.version,createdUtc:utcNow(),dataset:data.value,level:lv.value,bootstrap:null,reports:buildReports(data.value,lv.value)};
  stale=false;resultsReady=false;analysis.report=null;document.body.classList.remove("has-report");
  ["intervalCards","findingCards","reportBody","reportSummary","reportMeta"].forEach(id=>$(id).innerHTML="");
  SC.BreakdownView.render(analysis.reports,$("breakdownCards"));resetChoice();paintState();
  log("Run: "+analysis.reports.length+" columns at "+FMT.formatProse(lv.value.percent)+"%");setTab("breakdown")}
$("runButton").addEventListener("click",run);

/* Breakdown: Bootstrap or Continue */
function resetChoice(){$("chooseBootstrap").setAttribute("aria-pressed","false");$("chooseContinue").setAttribute("aria-pressed","false");
  $("bootSettings").hidden=true;$("bootStatus").textContent="ready";setProgress(0,false)}
function setProgress(fraction,on){$("bootProgressFill").style.width=Math.round(fraction*100)+"%";$("bootProgress").classList.toggle("running",on)}
function dropBootstrap(){analysis.bootstrap=null;analysis.reports.forEach(rep=>{rep.intervals=rep.intervals.filter(iv=>iv.method!=="bootstrap")})}
/* Intervals and Findings are built together; the report is built the first time Report opens (or prints) */
function showResults(){analysis.reports.forEach(rep=>{rep.findings=SC.Findings.write(rep,analysis.level)});
  analysis.report=null;document.body.classList.remove("has-report");["reportBody","reportSummary","reportMeta"].forEach(id=>$(id).innerHTML="");
  SC.IntervalView.render(analysis.reports,analysis.level,$("intervalCards"));SC.FindingsView.render(analysis.reports,$("findingCards"));
  $("exportStatus").textContent="Export .pdf opens the print dialog with the report laid out for paper. Choose Save as PDF. Ctrl+P does the same.";
  resultsReady=true;paintState();setTab("intervals")}
function reportReady(){return !!analysis&&resultsReady&&!stale}
function ensureReport(){if(!reportReady()||analysis.report)return;analysis.report=SC.ReportBuild.build(analysis);
  SC.ReportView.render(analysis,{meta:$("reportMeta"),summary:$("reportSummary"),body:$("reportBody")});document.body.classList.add("has-report")}
$("chooseBootstrap").addEventListener("click",()=>{if(!analysis||stale)return;$("chooseBootstrap").setAttribute("aria-pressed","true");$("chooseContinue").setAttribute("aria-pressed","false");
  $("bootSettings").hidden=false;$("bootResamples").focus()});
$("chooseContinue").addEventListener("click",()=>{if(!analysis||stale)return;if(running)running.stop();
  $("chooseContinue").setAttribute("aria-pressed","true");$("chooseBootstrap").setAttribute("aria-pressed","false");$("bootSettings").hidden=true;
  dropBootstrap();log("Continue: formula intervals only");showResults()});
function setRunning(on){["runBootstrap","chooseContinue","runButton"].forEach(id=>{$(id).disabled=on});$("stopBootstrap").disabled=!on}
$("runBootstrap").addEventListener("click",()=>{if(running||!analysis||stale)return;
  const settings=SC.Bootstrap.readSettings($("bootResamples").value,$("bootSeed").value);
  if(!settings.ok){const m=tm("Bootstrap","not started",settings.problem.message,"");$("bootStatus").textContent=m;log(m);$(settings.problem.field).focus();return}
  dropBootstrap();setRunning(true);setProgress(0,true);resultsReady=false;paintState();
  boot={done:0,total:settings.value.resamples,seed:settings.value.seed};const mine=analysis;
  running=SC.Bootstrap.start(analysis.reports,settings.value,analysis.level,(done,total)=>{setProgress(done/total,true);boot.done=done;
    $("bootStatus").textContent="resampling "+done.toLocaleString("en-US")+" of "+total.toLocaleString("en-US")+", seed "+settings.value.seed;refreshStrip()});
  log("Bootstrap: started, "+settings.value.resamples.toLocaleString("en-US")+" resamples, seed "+settings.value.seed);
  running.promise.then(out=>{running=null;setRunning(false);setProgress(out.ok?1:0,false);
    if(analysis!==mine||stale){paintState();return}
    if(!out.ok){const m=tm("Bootstrap","stopped",out.problem.message,"");$("bootStatus").textContent=m;log(m);paintState();return}
    analysis.bootstrap=settings.value;
    out.value.forEach(iv=>{const rep=analysis.reports.filter(r=>r.column.name===iv.columnName)[0];rep.intervals.push(iv)});
    $("bootStatus").textContent="done: "+out.value.length+" bootstrap intervals, seed "+settings.value.seed;log("Bootstrap: "+$("bootStatus").textContent);showResults()})});
$("stopBootstrap").addEventListener("click",()=>{if(running){running.stop();log("Bootstrap: Stop pressed")}});

/* Report: export, print, start over */
function exportAs(kind){if(!reportReady()){const m=tm("Export","not made","There are no finished results to export","Run, then Bootstrap or Continue");$("exportStatus").textContent=m;log(m);return}
  ensureReport();const when=new Date(),stamp=when.toISOString().replace(/\.\d{3}Z$/,"Z");
  const content=kind==="csv"?SC.ExportCsv.build(analysis,stamp):kind==="xlsx"?SC.ExportXlsx.build(analysis,stamp):SC.ExportTxt.build(analysis,stamp);
  const name=SC.FileDownload.save(content,kind,when);$("exportStatus").textContent="Saved "+name+".";log("Export: saved "+name)}
$("exportTxt").addEventListener("click",()=>exportAs("txt"));
$("exportCsv").addEventListener("click",()=>exportAs("csv"));
$("exportXlsx").addEventListener("click",()=>exportAs("xlsx"));
$("exportPdf").addEventListener("click",()=>{ensureReport();window.print()});
/* Printing: build the report if there is one, print in the Standard look and light theme with effects off, then put things back */
let printing=false;
window.addEventListener("beforeprint",()=>{ensureReport();printing=true;const r=document.documentElement;
  delete r.dataset.look;r.dataset.theme="light";fxStop();document.querySelectorAll("#reportBody details.table-fold").forEach(d=>{d.open=false})});
window.addEventListener("afterprint",()=>{if(!printing)return;printing=false;lookNow=null;applyLook();applyMode()});
$("startOver").addEventListener("click",()=>{if(running)running.stop();analysis=null;fileDataset=null;loadedName=null;resultsReady=false;stale=false;
  $("fileMeta").textContent="No file loaded.";grid.clear();clearProblem($("importProblem"));
  ["breakdownCards","intervalCards","findingCards","reportBody","reportSummary","reportMeta"].forEach(id=>{$(id).innerHTML=""});
  document.body.classList.remove("has-report");resetChoice();setMode("file");stale=false;paintState();log("Start over: cleared");setTab("import")});

/* Saved data sets: one list manager list on Import */
function storeSets(next){const before=DATA.datasets;DATA.datasets=next;
  if(!saveData()){DATA.datasets=before;const m=tm("Saved data sets","not saved","This browser's storage is full or blocked","remove a data set, or export everything first");$("saveNote").textContent=m;log(m)}
  lmDraw("datasets");refreshStrip()}
function currentData(){if(mode==="file")return fileDataset?{ok:true,value:fileDataset}:{ok:false,problem:{field:"fileInput",code:SCC.InputProblemCodes.empty,message:"Load a .txt or .csv file first, or switch to Enter by hand."}};return grid.read()}
$("saveData").addEventListener("click",()=>{$("saveNote").textContent="";const data=currentData();
  if(!data.ok){const m=tm("Save","not saved",data.problem.message,"");$("saveNote").textContent=m;log(m);return}
  const ds=data.value,name=($("saveName").value.trim()||ds.fileName||loadedName||"Hand entry "+utcNow().slice(0,16).replace("T"," ")).slice(0,SCC.SavedDataLimits.nameMax);
  if(DATA.datasets.some(d=>d.name.toLowerCase()===name.toLowerCase())){const m=tm("Save","not saved","A data set named "+name+" is saved already","pick another name, or remove the old one");$("saveNote").textContent=m;log(m);return}
  let kept;try{kept=SDC.fromDataset(ds,name)}catch(x){const m=tm("Save","not saved",x.message,"");$("saveNote").textContent=m;log(m);return}
  storeSets(DATA.datasets.concat([kept]));if(DATA.datasets.indexOf(kept)!==-1){$("saveName").value="";$("saveNow").textContent="Saved "+name;log("Saved data sets: saved "+name)}});
function loadSet(d){const r=SDC.toDataset(d);clearProblem($("importProblem"));
  if(!r.ok){showProblem($("importProblem"),"Load",r.problem);return}
  fileDataset=r.value;loadedName=d.name;setMode("file");$("fileMeta").textContent=describe(fileDataset,"Saved data set "+d.name);
  $("saveNow").textContent="Loaded "+d.name;log("Saved data sets: loaded "+d.name)}
LMC.datasets={tab:"import",box:"savedList",get:()=>DATA.datasets,store:storeSets,unit:"data sets",name:d=>d.name,
  sub:d=>(d.source==="file"?(d.fileName||"file"):"hand entry")+", "+d.rowCount+" rows by "+d.columns.length+" columns",
  val:d=>d.savedUtc?d.savedUtc.slice(0,10):"",num:d=>d.rowCount,group:d=>d.source==="file"?"File":"Hand entry",numLabel:"Rows",fav:true,act:"Load",go:loadSet,
  empty:tm("Saved data sets","empty","No data set has been saved yet","load or type data, name it, and press Save the current data")};

/* Data card sections */
APP.data=[
  {key:"settings",label:"Settings",shape:"object",get:()=>currentSettings(),set:v=>{DATA.settings=v;saveData();applySettings(v)},check:SDC.checkSettings},
  {key:"datasets",label:"Saved data sets",shape:"list",get:()=>DATA.datasets,set:v=>storeSets(v),check:SDC.checkDataset,id:e=>e.name.toLowerCase()}];

/* status strip: the same fields in the same order on every tab */
function stripData(){if(mode==="file")return fileDataset?(fileDataset.fileName||loadedName)+", "+fileDataset.rowCount+" rows by "+fileDataset.columns.length+" columns":"none";
  const n=grid.filledCount();return n?"hand entry, "+n+" cells":"none"}
function stripBoot(){if(running)return "running "+boot.done.toLocaleString("en-US")+" of "+boot.total.toLocaleString("en-US");
  return analysis&&analysis.bootstrap?"seed "+analysis.bootstrap.seed+", "+analysis.bootstrap.resamples.toLocaleString("en-US")+" resamples":"off"}
APP.strip=()=>{const lv=level.current();return [["Program",APP.name],["Tab",(APP.tabs.find(t=>t[0]===S.tab)||["",""])[1]],["Data",stripData()],
  ["Level",lv.ok?FMT.formatProse(lv.value.percent)+"%":"not valid"],["Bootstrap",stripBoot()],
  ["Run",analysis?analysis.createdUtc.replace("T"," ").replace("Z"," UTC")+(stale?", out of date":""):"not run"],["Local only","nothing leaves this machine","rx"]]};

/* fork keys, named in the keys panel */
APP.keys={r:()=>$("runButton").click(),b:()=>{if(!analysis||stale||running)return;$("chooseBootstrap").click();$("runBootstrap").click()},
  x:()=>$("stopBootstrap").click(),c:()=>$("chooseContinue").click(),p:()=>$("exportPdf").click()};
APP.keyNames={r:"Run",b:"Run the bootstrap with the settings on Breakdown",x:"Stop the bootstrap",c:"Continue without the bootstrap",p:"Print the report (Export .pdf)"};

/* the report is built the first time its tab opens, as the original built it when Stage 5 opened */
const shellTabBase=shellTab;
shellTab=function(v){shellTabBase(v);if(v==="report")ensureReport()};

/* defaults from the contracts, then the kept settings, so the page and the limits never drift apart */
$("bootResamples").value=SCC.BootstrapLimits.resamplesDefault;$("bootSeed").value=SCC.BootstrapLimits.seedMin;
if(DATA.settings)applySettings(DATA.settings);
setMode("file");resetChoice();paintState();
