(function(){
"use strict";
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,"0");
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* APP: the one place a fork names itself and registers its parts. Everything below reads from it. */
const APP={
  name:"StatCalc ++",
  store:"statcalcplusplus.settings",
  dataStore:"statcalcplusplus.data",
  format:"statcalcplusplus-bundle",
  version:1,
  tabs:[["import","Import"],["breakdown","Breakdown"],["intervals","Intervals"],["findings","Findings"],["report","Report"]],
  blockedKeys:["password","token","secret"],
  strip:()=>[],
  keys:{},
  data:[]
};

/* page settings: look, effects, theme */
const DEF={look:"standard",fx:true,mode:"auto",tab:APP.tabs[0][0]};
let S=Object.assign({},DEF);try{Object.assign(S,JSON.parse(localStorage.getItem(APP.store)||"{}"))}catch(e){}
const saveS=()=>{try{localStorage.setItem(APP.store,JSON.stringify(S))}catch(e){}};
function effMode(){const t=(S.tabMode||{})[S.tab];return ["auto","light","dark"].includes(t)?t:S.mode}
function applyMode(){const r=document.documentElement,m=effMode();if(m==="auto")delete r.dataset.theme;else r.dataset.theme=m;$("theme").textContent="Theme: "+S.mode[0].toUpperCase()+S.mode.slice(1)}
$("theme").addEventListener("click",()=>{S.mode=S.mode==="auto"?"light":S.mode==="light"?"dark":"auto";applyMode();saveS()});
applyMode();
const LV=[0,95,135,175,215,255];
function tide(f){const p=Math.round(f*1000);let r,b;if(p<=500){r=5-Math.floor((2*p+250)/500);b=Math.floor((3*p+250)/500)}else{const q=p-500;r=3-Math.floor((3*q+250)/500);b=3+Math.floor((2*q+250)/500)}return "rgb("+LV[r]+",0,"+LV[b]+")"}
function renumber(){const n=[...document.querySelectorAll(".steps .pane:not(.hide) h2 .num")];n.forEach((e,i)=>{e.textContent=i+1;e.style.setProperty("--step",tide(n.length>1?i/(n.length-1):0))})}

/* looks: Standard plus four themed looks, each with a background effect */
const LOOKS=[["standard","Standard"],["alchemist","Alchemist's Laboratory"],["lovecraft","Lovecraftian Horror"],["matrix","Matrix Terminal"],["dos","DOS Terminal"]];
LOOKS.forEach(([v,n])=>{const o=document.createElement("option");o.value=v;o.textContent="Look: "+n;$("look").appendChild(o)});
function effLook(){const t=(S.tabLook||{})[S.tab];return LOOKS.some(x=>x[0]===t)?t:(LOOKS.some(x=>x[0]===S.look)?S.look:"standard")}
let lookNow=null;
function applyLook(){const r=document.documentElement,l=effLook();
  if(l==="standard")delete r.dataset.look;else r.dataset.look=l;$("look").value=LOOKS.some(x=>x[0]===S.look)?S.look:"standard";
  $("theme").classList.toggle("hide",l!=="standard");$("tabMode").classList.toggle("hide",l!=="standard");$("fxBtn").classList.toggle("hide",l==="standard");$("fxBtn").textContent="Effects: "+(S.fx===false?"off":"on");
  if(l!==lookNow){lookNow=l;fxStart()}}
$("look").addEventListener("change",e=>{S.look=e.target.value;saveS();applyLook()});
$("fxBtn").addEventListener("click",()=>{S.fx=S.fx===false;saveS();lookNow=null;applyLook()});
const FX={raf:0,kind:null,last:0,parts:[],cols:null,band:0,cv:$("fxCanvas"),ctx:null};FX.ctx=FX.cv.getContext("2d");
const GLY="アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン0123456789ABCDEFZ:<>=+*";
function fxSize(){FX.cv.width=innerWidth;FX.cv.height=innerHeight;FX.cols=null}
function fxStop(){cancelAnimationFrame(FX.raf);FX.raf=0;FX.ctx.clearRect(0,0,FX.cv.width,FX.cv.height)}
function fxStart(){fxStop();FX.kind=null;FX.parts=[];const l=effLook();
  if(l==="standard"||S.fx===false||matchMedia("(prefers-reduced-motion: reduce)").matches)return;FX.kind=l;fxSize();FX.last=0;FX.raf=requestAnimationFrame(fxTick)}
function fxTick(t){FX.raf=requestAnimationFrame(fxTick);if(document.hidden)return;const gap=FX.kind==="matrix"?70:40;if(t-FX.last<gap)return;FX.last=t;
  const c=FX.ctx,W=FX.cv.width,H=FX.cv.height,P=FX.parts;
  if(FX.kind==="matrix"){const step=18,n=Math.ceil(W/step);if(!FX.cols||FX.cols.length!==n)FX.cols=Array.from({length:n},()=>Math.floor(Math.random()*-60));
    c.globalCompositeOperation="destination-out";c.fillStyle="rgba(0,0,0,0.14)";c.fillRect(0,0,W,H);c.globalCompositeOperation="source-over";
    c.font="15px 'Share Tech Mono',monospace";FX.cols.forEach((y,i)=>{if(y>=0){const ch=GLY[Math.floor(Math.random()*GLY.length)];c.fillStyle="rgba(150,255,190,0.28)";c.fillText(ch,i*step,y*step);
        c.fillStyle="rgba(77,255,136,0.10)";c.fillText(GLY[Math.floor(Math.random()*GLY.length)],i*step,(y-1)*step)}
      FX.cols[i]=y*step>H&&Math.random()>0.97?Math.floor(Math.random()*-20):y+1})}
  else if(FX.kind==="lovecraft"){if(!P.length)for(let i=0;i<7;i++)P.push({x:Math.random()*W,y:Math.random()*H,r:180+Math.random()*260,vx:(Math.random()-.5)*.25,vy:(Math.random()-.5)*.12,h:i%3});
    c.clearRect(0,0,W,H);P.forEach(p=>{p.x+=p.vx;p.y+=p.vy;if(p.x<-p.r)p.x=W+p.r;if(p.x>W+p.r)p.x=-p.r;if(p.y<-p.r)p.y=H+p.r;if(p.y>H+p.r)p.y=-p.r;
      const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,p.r),col=p.h===0?"127,183,164":p.h===1?"110,74,126":"63,143,128";g.addColorStop(0,"rgba("+col+",0.10)");g.addColorStop(1,"rgba("+col+",0)");c.fillStyle=g;c.fillRect(p.x-p.r,p.y-p.r,p.r*2,p.r*2)})}
  else if(FX.kind==="alchemist"){if(P.length<46&&Math.random()<.6)P.push({x:Math.random()*W,y:H+5,vx:(Math.random()-.5)*.6,vy:-(.5+Math.random()*1.3),life:1,r:1+Math.random()*2.2});
    c.clearRect(0,0,W,H);for(let i=P.length-1;i>=0;i--){const p=P[i];p.x+=p.vx+Math.sin((t/900)+i)*.25;p.y+=p.vy;p.life-=.004;if(p.life<=0||p.y<-10){P.splice(i,1);continue}
      const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,p.r*3);g.addColorStop(0,"rgba(255,190,90,"+(.75*p.life)+")");g.addColorStop(.4,"rgba(214,96,28,"+(.35*p.life)+")");g.addColorStop(1,"rgba(194,84,28,0)");c.fillStyle=g;c.beginPath();c.arc(p.x,p.y,p.r*3,0,6.283);c.fill()}}
  else if(FX.kind==="dos"){c.clearRect(0,0,W,H);FX.band=(FX.band+2)%(H+160);const y=FX.band-160,g=c.createLinearGradient(0,y,0,y+160);
    g.addColorStop(0,"rgba(255,255,255,0)");g.addColorStop(.5,"rgba(200,220,255,0.06)");g.addColorStop(1,"rgba(255,255,255,0)");c.fillStyle=g;c.fillRect(0,y,W,160)}}
window.addEventListener("resize",()=>{if(FX.kind)fxSize()});
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change",()=>{lookNow=null;applyLook()});

applyLook();

/* activity log */
const lines=[];
function log(t){const d=new Date();lines.push(pad(d.getHours())+":"+pad(d.getMinutes())+":"+pad(d.getSeconds())+"  "+t);if(lines.length>400)lines.shift();$("log").textContent=lines.slice().reverse().join("\n")}
$("logClear").addEventListener("click",()=>{lines.length=0;$("log").textContent=""});
$("logCopy").addEventListener("click",e=>{const b=e.currentTarget,t=lines.join("\n");if(navigator.clipboard)navigator.clipboard.writeText(t).then(()=>{b.textContent="Copied";setTimeout(()=>b.textContent="Copy",1400)}).catch(()=>{})});

/* tool message form: what, its state, the reason, the next step */
const clean=m=>String(m==null?"":m).trim().replace(/[.\s]+$/,"");
const cap=m=>m?m[0].toUpperCase()+m.slice(1):m;
function tm(what,state,reason,next){return what+": "+state+". "+cap(clean(reason))+"."+(next?" Next: "+clean(next)+".":"")}
const clock=ms=>{const s=Math.max(0,Math.round(ms/1000));return Math.floor(s/60)+":"+pad(s%60)};

/* look and theme per tab, density, operator layout */
S.tabLook=S.tabLook||{};S.tabMode=S.tabMode||{};S.fold=S.fold||{};S.lm=S.lm||{};
$("tabLook").innerHTML='<option value="">This tab: same look</option>'+LOOKS.map(([v,n])=>'<option value="'+v+'">This tab: '+esc(n)+"</option>").join("");
$("tabMode").innerHTML='<option value="">This tab: same theme</option><option value="auto">This tab: Auto</option><option value="light">This tab: Light</option><option value="dark">This tab: Dark</option>';
$("tabLook").addEventListener("change",()=>{const v=$("tabLook").value;if(v)S.tabLook[S.tab]=v;else delete S.tabLook[S.tab];saveS();applyLook();applyMode()});
$("tabMode").addEventListener("change",()=>{const v=$("tabMode").value;if(v)S.tabMode[S.tab]=v;else delete S.tabMode[S.tab];saveS();applyMode()});
function applyShell(){const r=document.documentElement,c=S.density==="compact",o=S.layout==="operator";r.dataset.density=c?"compact":"expanded";r.dataset.layout=o?"operator":"teaching";
  $("density").textContent="Density: "+(c?"Compact":"Expanded");$("layout").textContent="Layout: "+(o?"Operator":"Teaching");$("density").setAttribute("aria-pressed",String(c));$("layout").setAttribute("aria-pressed",String(o))}
$("density").addEventListener("click",()=>{S.density=S.density==="compact"?"expanded":"compact";saveS();applyShell()});
$("layout").addEventListener("click",()=>{S.layout=S.layout==="operator"?"teaching":"operator";saveS();applyShell()});
applyShell();


/* tabs, built from APP.tabs */
const TABS=APP.tabs.map(t=>t[0]);
$("tabPick").innerHTML=APP.tabs.map(([v,n])=>'<button type="button" role="tab" data-v="'+esc(v)+'">'+esc(n)+"</button>").join("");
function setTab(v,focus){if(!TABS.includes(v))v=TABS[0];S.tab=v;saveS();applyLook();applyMode();
  [...$("tabPick").querySelectorAll("button")].forEach(b=>{const on=b.dataset.v===v;b.setAttribute("aria-pressed",String(on));b.setAttribute("aria-selected",String(on));b.tabIndex=on?0:-1;if(on&&focus)b.focus()});
  document.querySelectorAll(".steps .pane").forEach(p=>p.classList.toggle("hide",!p.dataset.tabs.split(" ").includes(v)));
  renumber();shellTab(v)}
$("tabPick").addEventListener("click",e=>{const b=e.target.closest("button[data-v]");if(b)setTab(b.dataset.v)});
$("tabPick").addEventListener("keydown",e=>{const i=TABS.indexOf(S.tab);if(e.key==="ArrowRight"){e.preventDefault();setTab(TABS[(i+1)%TABS.length],true)}else if(e.key==="ArrowLeft"){e.preventDefault();setTab(TABS[(i+TABS.length-1)%TABS.length],true)}});

/* one status strip, one order, every tab: APP.strip() gives [label, value, class] rows */
function refreshStrip(){const seg=(k,v,c)=>'<span'+(c?' class="'+c+'"':"")+"><b>"+esc(k)+"</b> "+esc(v)+"</span>";
  $("statLine").innerHTML=APP.strip().map(([k,v,c])=>seg(k,v,c)).join("")}

/* one list manager for every list: a fork registers each list in LMC with its tab */
const pickName=(...xs)=>xs.filter((x,k,a)=>x&&a.indexOf(x)===k).join(", ");
const LMC={},LMSEL={},LMSHOWN={};
function lmState(k){return S.lm[k]=Object.assign({q:"",sort:"mine",group:"",show:""},S.lm[k]||{})}
function lmShown(k){const c=LMC[k],st=lmState(k),q=st.q.trim().toLowerCase();
  let rows=(c.get()||[]).map((it,i)=>({it,i})).filter(({it})=>(!c.filter||c.filter(it))&&(!st.group||c.group(it)===st.group)&&(st.show!=="fav"||it.favorite)
    &&(st.show!=="flag"||(c.flag&&it[c.flag]))&&(!q||(c.name(it)+" "+c.sub(it)+" "+c.val(it)).toLowerCase().includes(q)));
  const by={fav:(a,b)=>(b.it.favorite?1:0)-(a.it.favorite?1:0)||a.i-b.i,num:(a,b)=>c.num(a.it)-c.num(b.it),
    name:(a,b)=>String(c.name(a.it)).localeCompare(String(c.name(b.it))),group:(a,b)=>c.group(a.it).localeCompare(c.group(b.it))||c.num(a.it)-c.num(b.it)}[st.sort];
  if(by)rows.sort(by);return rows}
function lmBar(k){const c=LMC[k],box=$(c.box),id="lm-"+k;let bar=$(id);if(!bar){bar=document.createElement("div");bar.className="lmbar";bar.id=id;
    bar.innerHTML='<label class="f">Find<input type="search" id="'+id+'-q" style="width:11em"></label>'
      +'<label class="f">Sort<select id="'+id+'-sort"><option value="mine">My order</option><option value="fav">Favorites first</option><option value="num">'+esc(c.numLabel||"Number")+'</option><option value="name">Name</option>'+(c.groups===false?"":'<option value="group">Group</option>')+"</select></label>"
      +(c.groups===false?"":'<label class="f">Group<select id="'+id+'-group"></select></label>')
      +'<label class="f">Show<select id="'+id+'-show"><option value="">All</option>'+(c.fav?'<option value="fav">Favorites</option>':"")+(c.flag?'<option value="flag">'+esc(c.flagShow||c.flagLabel)+"</option>":"")+"</select></label>"
      +'<span class="lmcount" id="'+id+'-count"></span>';
    box.parentNode.insertBefore(bar,box);const st=lmState(k);$(id+"-q").value=st.q;$(id+"-sort").value=st.sort;$(id+"-show").value=st.show;
    const upd=()=>{const s=lmState(k);s.q=$(id+"-q").value;s.sort=$(id+"-sort").value;s.show=$(id+"-show").value;if($(id+"-group"))s.group=$(id+"-group").value;saveS();lmDraw(k)};
    $(id+"-q").addEventListener("input",upd);["sort","show","group"].forEach(x=>{if($(id+"-"+x))$(id+"-"+x).addEventListener("change",upd)})}
  const g=$(id+"-group");if(g){const st=lmState(k),groups=[...new Set((c.get()||[]).map(c.group).filter(Boolean))].sort();
    g.innerHTML='<option value="">All groups</option>'+groups.map(x=>"<option>"+esc(x)+"</option>").join("");g.value=groups.includes(st.group)?st.group:"";if(!g.value)st.group=""}}
function lmDraw(k){const c=LMC[k],box=$(c.box);if(!box)return;lmBar(k);const all=c.get()||[],rows=lmShown(k),st=lmState(k);LMSHOWN[k]=rows;
  $("lm-"+k+"-count").textContent=all.length+" "+(all.length===1?c.unit.replace(/ies$/,"y").replace(/s$/,""):c.unit)+(c.flag?", "+all.filter(x=>x[c.flag]).length+" "+c.flagCount:"");
  box.innerHTML="";if(!all.length){box.innerHTML='<div class="empty">'+esc(c.empty)+"</div>";return}
  if(!rows.length){box.innerHTML='<div class="empty">'+esc(tm(cap(c.unit),"nothing shown","No entry matches Find, Group or Show","clear Find, or pick All"))+"</div>";return}
  const drag=st.sort==="mine";
  rows.forEach(({it,i},n)=>{const r=document.createElement("div");r.className="ch lm"+(LMSEL[k]===i?" sel":"");r.dataset.i=i;
    r.innerHTML='<span class="grip">'+(drag?'<i title="Drag to reorder" aria-hidden="true">&#8942;</i>':"")+(n<9?"<span>"+(n+1)+"</span>":"")+"</span>"
      +(c.fav?'<button type="button" class="star'+(it.favorite?" on":"")+'" title="Favorite" aria-pressed="'+!!it.favorite+'">'+(it.favorite?"&#9733;":"&#9734;")+"</button>":"<span></span>")
      +'<div class="n"><b></b><span></span></div><div class="f"></div><span class="x"></span><div class="a"></div>';
    r.querySelector(".n b").textContent=c.name(it);r.querySelector(".n span").textContent=c.sub(it);r.querySelector(".f").textContent=c.val(it);
    const x=r.querySelector(".x");
    if(c.lamp){const l=document.createElement("span");l.className="lamp"+(c.lampOn&&c.lampOn(it)?" on":"");l.textContent=c.lamp(it);x.appendChild(l)}
    if(c.flag){const lb=document.createElement("label");lb.className="note sc";lb.innerHTML='<input type="checkbox"'+(it[c.flag]?" checked":"")+"> "+esc(c.flagLabel);
      lb.querySelector("input").onchange=e=>{const nx=all.slice();nx[i]=Object.assign({},it,{[c.flag]:e.target.checked});c.store(nx)};x.appendChild(lb)}
    if(c.fav)r.querySelector(".star").onclick=()=>{const nx=all.slice();nx[i]=Object.assign({},it,{favorite:!it.favorite});c.store(nx)};
    const a=r.querySelector(".a");
    if(c.act){const lb=document.createElement("button");lb.type="button";lb.className="btn sm";lb.textContent=c.act;lb.onclick=()=>{LMSEL[k]=i;c.go(it)};a.appendChild(lb)}
    const rb=document.createElement("button");rb.type="button";rb.className="btn sm ghost";rb.textContent="Remove";
    rb.onclick=()=>{if(rb.dataset.armed){const nx=all.slice();nx.splice(i,1);delete LMSEL[k];c.store(nx);return}rb.dataset.armed="1";rb.textContent="Click again to remove";setTimeout(()=>{delete rb.dataset.armed;rb.textContent="Remove"},3000)};a.appendChild(rb);
    r.addEventListener("click",e=>{if(e.target.closest("button,input,label"))return;LMSEL[k]=i;box.querySelectorAll(".ch.lm.sel").forEach(o=>o.classList.remove("sel"));r.classList.add("sel")});
    if(drag){r.draggable=true;
      r.addEventListener("dragstart",e=>{e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",String(i));r.classList.add("dragging")});
      r.addEventListener("dragend",()=>r.classList.remove("dragging"));
      r.addEventListener("dragover",e=>{e.preventDefault();r.classList.add("over")});r.addEventListener("dragleave",()=>r.classList.remove("over"));
      r.addEventListener("drop",e=>{e.preventDefault();r.classList.remove("over");const from=+e.dataTransfer.getData("text/plain");if(!isFinite(from)||from===i)return;lmReorder(k,from,i)})}
    box.appendChild(r)})}
function lmReorder(k,from,to){const c=LMC[k],nx=(c.get()||[]).slice(),[it]=nx.splice(from,1);nx.splice(to,0,it);LMSEL[k]=to;c.store(nx);log(cap(c.unit)+": order saved")}
function lmActive(){return Object.keys(LMC).find(k=>LMC[k].tab===S.tab&&$(LMC[k].box)&&$(LMC[k].box).offsetParent!==null)||null}
function lmRows(k){return LMSHOWN[k]||lmShown(k)}
function lmSelected(k){const rows=lmRows(k);return rows.find(r=>r.i===LMSEL[k])||null}
function lmShowSel(k){lmDraw(k);const el=$(LMC[k].box).querySelector(".ch.lm.sel");if(el)el.scrollIntoView({block:"nearest"})}
function lmStep(d){const k=lmActive();if(!k)return false;const rows=lmRows(k);if(!rows.length)return false;const pos=rows.findIndex(r=>r.i===LMSEL[k]);
  LMSEL[k]=rows[pos<0?(d>0?0:rows.length-1):Math.max(0,Math.min(rows.length-1,pos+d))].i;lmShowSel(k);return true}
function lmGo(){const k=lmActive();if(!k||!LMC[k].go)return;let r=lmSelected(k);if(!r){const rows=lmRows(k);if(!rows.length)return;r=rows[0];LMSEL[k]=r.i;lmShowSel(k)}LMC[k].go(r.it)}
function lmPick(n){const k=lmActive();if(!k)return;const r=lmRows(k)[n-1];if(!r)return;LMSEL[k]=r.i;lmShowSel(k);if(LMC[k].go)LMC[k].go(r.it)}
function lmFav(){const k=lmActive();if(!k||!LMC[k].fav)return;const r=lmSelected(k);if(!r)return;const all=LMC[k].get().slice();all[r.i]=Object.assign({},r.it,{favorite:!r.it.favorite});LMC[k].store(all)}
function lmFind(){const k=lmActive();if(k&&$("lm-"+k+"-q"))$("lm-"+k+"-q").focus()}
function lmMove(d){const k=lmActive();if(!k)return;if(lmState(k).sort!=="mine"){log(tm(cap(LMC[k].unit),"not moved","Rows move only while Sort is My order","set Sort to My order"));return}
  const rows=lmRows(k),pos=rows.findIndex(r=>r.i===LMSEL[k]);if(pos<0||!rows[pos+d])return;lmReorder(k,rows[pos].i,rows[pos+d].i)}

/* keys, the same on every tab, off while typing; APP.keys adds single letter keys */
function typing(t){if(!t||!t.tagName)return false;if(t.isContentEditable||t.tagName==="TEXTAREA"||t.tagName==="SELECT")return true;
  return t.tagName==="INPUT"&&!["checkbox","radio","button","file"].includes(t.type)}
function openKeys(){$("keysPanel").classList.remove("hide");$("keysClose").focus()}
function closePanel(){if(!$("keysPanel").classList.contains("hide")){$("keysPanel").classList.add("hide");$("keysBtn").focus();return true}
  const q=document.querySelector("#dataReport pre:not(.hide)");if(q){q.classList.add("hide");return true}return false}
$("keysBtn").addEventListener("click",openKeys);$("keysClose").addEventListener("click",closePanel);
$("keysPanel").addEventListener("click",e=>{if(e.target===$("keysPanel"))closePanel()});
document.addEventListener("keydown",e=>{if(e.ctrlKey||e.metaKey)return;const t=e.target;
  if(e.key==="Escape"){if(closePanel())e.preventDefault();return}
  if(typing(t)||!$("keysPanel").classList.contains("hide"))return;
  if(e.altKey){const d=/^Digit([1-9])$/.exec(e.code);if(d&&TABS[+d[1]-1]){e.preventDefault();setTab(TABS[+d[1]-1],true)}
    else if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();lmMove(e.key==="ArrowUp"?-1:1)}return}
  const onCtl=t.closest&&t.closest("button,a,summary,label,input,select,canvas");
  if(e.key===" "||e.key==="Enter"){if(onCtl)return;e.preventDefault();lmGo();return}
  if(e.key==="ArrowUp"||e.key==="ArrowDown"){if(t.closest&&t.closest("#tabPick"))return;if(lmStep(e.key==="ArrowUp"?-1:1))e.preventDefault();return}
  if(e.key==="?"){e.preventDefault();openKeys();return}
  if(e.key==="/"){e.preventDefault();lmFind();return}
  const k=e.key.toLowerCase();
  if(k==="f")lmFav();
  else if(APP.keys[k])APP.keys[k]();
  else if(/^[1-9]$/.test(e.key))lmPick(+e.key)});
function drawKeys(){const extra=Object.keys(APP.keys).map(k=>"<tr><td><kbd>"+esc(k.toUpperCase())+"</kbd></td><td>"+esc((APP.keyNames||{})[k]||"")+"</td></tr>").join("");
  $("keysExtra").innerHTML=extra;$("keysTabs").textContent=TABS.length>1?String(TABS.length):"1"}

/* the Data card: one export, imports checked before anything changes. Sections come from APP.data:
   {key, label, shape: "list" or "object", get(), set(value), check(entry) gives the entry or throws, id(entry)} */
const DATA_MAX=20*1048576;
function download(name,obj){const url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,1)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download=name;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000)}
function keysOf(v){const out=[];if(v&&typeof v==="object")for(const [k,x] of Object.entries(v)){if(!Array.isArray(v))out.push(k);out.push(...keysOf(x))}return out}
function screen(entry){const blocked=APP.blockedKeys.map(w=>w.toLowerCase());
  for(const k of keysOf(entry)){const parts=String(k).toLowerCase().split(/[^a-z0-9]+/);if(parts.some(p=>blocked.includes(p)))return ["blocked_key",k+" is a field this program never keeps"]}return null}
function exportName(){const d=new Date();return APP.store.split(".")[0]+"-everything-"+d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+"-"+pad(d.getHours())+pad(d.getMinutes())+".json"}
$("dataExport").addEventListener("click",()=>{const b={format:APP.format,version:APP.version,made:new Date().toISOString()};APP.data.forEach(s=>b[s.key]=s.get());
  const name=exportName();download(name,b);$("dataNow").textContent="Exported "+name;$("dataNote").textContent="";
  log("Data: exported "+name+" ("+APP.data.map(s=>s.shape==="list"?(b[s.key]||[]).length+" "+s.label.toLowerCase():s.label.toLowerCase()).join(", ")+")")});
let DREP=null;
function dataCheck(name,bundle){const r={source:name,sections:[],held:[],kept:{},applied:false,refused:""};
  if(!bundle||typeof bundle!=="object"||bundle.format!==APP.format)r.refused=name+" is not a "+APP.name+" export";
  else if(typeof bundle.version!=="number"||bundle.version>APP.version)r.refused=name+" was made by a newer version";
  else APP.data.forEach(s=>{if(!(s.key in bundle)){r.sections.push({key:s.key,label:s.label,present:false});return}
    const v=bundle[s.key],list=s.shape==="object"?[v]:Array.isArray(v)?v:null;
    if(!list){r.sections.push({key:s.key,label:s.label,present:true,kept:0,held:0,note:"not a list, left as it is"});return}
    const kept=[];let held=0;list.forEach((e,i)=>{let why=e&&typeof e==="object"?screen(e):["not_valid","not an object"];
      if(!why){try{kept.push(s.check(e));return}catch(x){why=["not_valid",String(x.message||x).slice(0,200)]}}
      held++;r.held.push({section:s.key,label:s.label,index:i+1,name:String((e&&(e.name||e.title))||"entry "+(i+1)).slice(0,40),kind:why[0],reason:why[1],entry:e})});
    r.kept[s.key]=kept;r.sections.push({key:s.key,label:s.label,present:true,kept:kept.length,held})});
  DREP=r;drawReport();$("dataReport").scrollIntoView({behavior:"smooth",block:"center"})}
async function readBundle(file){if(file.size>DATA_MAX)throw new Error(tm("Data import","refused",file.name+" is larger than 20 MB","choose a "+APP.name+" export"));
  try{return JSON.parse(await file.text())}catch(x){throw new Error(tm("Data import","refused",file.name+" is not readable JSON","choose a "+APP.name+" export"))}}
$("dataImport").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;$("dataNote").textContent="";try{dataCheck(f.name,await readBundle(f))}catch(x){$("dataNote").textContent=x.message;log(x.message)}});
function drawReport(){const r=DREP,box=$("dataReport");box.innerHTML="";if(!r){$("dataNow").textContent="";return}
  if(r.refused){const m=tm("Data import","refused",r.refused,"choose a "+APP.name+" export");$("dataNow").textContent="";$("dataNote").textContent=m;log(m);DREP=null;return}
  $("dataNow").textContent=(r.applied?"Imported ":"Checked ")+r.source+(r.applied?"":", nothing changed yet");
  const rows=r.sections.filter(s=>s.present).map(s=>"<tr><td>"+esc(s.label)+"</td><td>"+esc(r.applied?(s.note||"left as it is"):(s.note?s.note:s.kept+(s.kept===1?" passes":" pass")+" the checks"+(s.held?", "+s.held+" held back":"")))+"</td></tr>");
  box.innerHTML='<table class="st"><tbody>'+(rows.join("")||'<tr><td colspan="2" class="empty">'+esc(tm("Data import","nothing to import","The file holds none of the sections","choose a "+APP.name+" export"))+"</td></tr>")+"</tbody></table>";
  if(r.held.length){const q=document.createElement("div");q.className="qbox";
    q.innerHTML="<b>"+r.held.length+(r.held.length===1?" entry":" entries")+" held back</b><ul></ul>"+'<p class="now"></p><div class="row act1"></div><pre class="hide"></pre>';
    const ul=q.querySelector("ul");r.held.forEach(e=>{const li=document.createElement("li");li.textContent=e.label+', "'+e.name+'": '+e.reason+".";ul.appendChild(li)});
    q.querySelector(".now").textContent="Not loaded, not saved, nothing stopped. They stay out unless you download them.";
    q.querySelector("pre").textContent=JSON.stringify(r.held.map(e=>({section:e.section,entry:e.entry,reason:e.reason})),null,1);
    const a1=q.querySelector(".act1"),btn=(t,fn)=>{const b=document.createElement("button");b.type="button";b.className="btn sm ghost";b.textContent=t;b.onclick=fn;a1.appendChild(b);return b};
    btn("Download the held back entries",()=>{download("held-back-"+r.source.replace(/\.json$/i,"")+".json",{source:r.source,entries:r.held.map(e=>({section:e.section,entry:e.entry,reason:e.reason}))});log("Data import: held back entries downloaded")});
    btn("Show the entries",()=>q.querySelector("pre").classList.toggle("hide"));box.appendChild(q)}
  if(!r.applied){const a2=document.createElement("div");a2.className="row";a2.style.marginTop="12px";
    const go=document.createElement("button");go.type="button";go.className="btn sm ok";go.textContent=r.held.length?"Import the rest":"Import";
    go.disabled=!r.sections.some(s=>s.present&&s.kept);go.onclick=dataApply;
    const no=document.createElement("button");no.type="button";no.className="btn sm ghost";no.textContent="Cancel";no.onclick=dataCancel;a2.append(go,no);box.appendChild(a2)}}
function dataApply(){const r=DREP;if(!r||r.applied)return;
  r.sections.forEach(s=>{if(!s.present||!r.kept[s.key])return;const def=APP.data.find(d=>d.key===s.key),kept=r.kept[s.key];
    if(def.shape==="object"){if(!kept.length){s.note="left as it is";return}const same=JSON.stringify(def.get())===JSON.stringify(kept[0]);def.set(kept[0]);s.note=same?"unchanged":"replaced";return}
    const have=(def.get()||[]).slice(),id=def.id||(e=>JSON.stringify(e)),seen=new Set(have.map(id));let added=0;
    kept.forEach(e=>{if(seen.has(id(e)))return;seen.add(id(e));have.push(e);added++});def.set(have);s.note=added+" added, "+(kept.length-added)+" already there"});
  r.applied=true;drawReport();log("Data import: "+r.source+" imported ("+r.sections.filter(s=>s.present&&s.note).map(s=>s.label+" "+s.note).join("; ")+")");refreshStrip()}
function dataCancel(){const m=tm("Data import","cancelled","Nothing was changed","");DREP=null;drawReport();$("dataNow").textContent="";log(m)}

/* tab changes */
function shellTab(v){$("tabLook").value=S.tabLook[v]||"";$("tabMode").value=S.tabMode[v]||"";const k=lmActive();if(k)lmDraw(k);refreshStrip()}


/* APP SLOT: bundle.py places src/app/statcalcplusplus-app.js here. The template's demo app stood here. */

/* boot */
document.title=APP.name;drawKeys();setTab(S.tab);
/* every card folds to a one line summary */
const FOLDS=[];
function cardSum(card){const c=card.querySelector(".lmcount");if(c&&c.textContent)return c.textContent;
  const now=[...card.querySelectorAll(".now")].map(x=>x.textContent.trim()).find(Boolean);return now||"Collapsed"}
document.querySelectorAll(".steps .pane > h2").forEach(h=>{const p=h.parentElement,card=h.nextElementSibling;if(!card||!card.classList.contains("card"))return;
  const title=[...h.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join("").trim();
  const key=[p.dataset.tabs,p.dataset.side||"",p.dataset.sub||"",title].join("|");
  const sum=document.createElement("span");sum.className="sum hide";const b=document.createElement("button");b.type="button";b.className="fold";
  h.append(sum,b);const set=on=>{card.classList.toggle("hide",on);sum.classList.toggle("hide",!on);b.setAttribute("aria-expanded",String(!on));
    b.textContent=on?"Expand":"Collapse";b.title=(on?"Show ":"Hide ")+title;if(on)sum.textContent=cardSum(card)};
  b.addEventListener("click",()=>{const on=!S.fold[key];if(on)S.fold[key]=1;else delete S.fold[key];saveS();set(on)});set(!!S.fold[key]);FOLDS.push({card,sum,key})});
setInterval(()=>FOLDS.forEach(f=>{if(S.fold[f.key])f.sum.textContent=cardSum(f.card)}),2000);

refreshStrip();
})();
