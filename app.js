/* Faculty Collaboration Network -- the D3 graph.

   The page around it (header, navigation, footer, members' gate) is PAIR's own
   chrome from nd-pair/pair-theme, so nothing here draws a header or a gate.
   gate.js runs first; PAIRGate.ready() calls back at once for a visitor who is
   already in, or once the phrase is answered. d3 is loaded with defer from the
   head, and deferred scripts finish before DOMContentLoaded. */
"use strict";
document.addEventListener("DOMContentLoaded", function () {
  window.PAIRGate.ready(function () {
    document.getElementById("app").hidden = false;
    start();
  });
});

// d3 arrives with defer, after this file has run, so it is read on first use.
const COLORS = ["#4e79a7","#f28e2c","#e15759","#76b7b2","#59a14f","#edc949","#af7aa1","#ff9da7","#9c755f","#bab0ab"];   // d3.schemeTableau10
const groupColor = g => g < 0 ? "#9aa4b2" : COLORS[g % COLORS.length];
const R = 27;                          // uniform node radius (headshots)

function start(){
  fetch("data/graph.json").then(r=>r.json()).then(render).catch(e=>{
    document.getElementById("graph").innerHTML =
      '<p class="fcn-error">Could not load <code>data/graph.json</code>.</p>';
    console.error(e);
  });
}

function render(data){
  document.getElementById("subtitle").innerHTML +=
    ` &nbsp;·&nbsp; <b>${data.nodeCount}</b> faculty, <b>${data.edgeCount}</b> collaborations.`;
  const el = document.getElementById("graph");
  const tip = document.getElementById("tip");
  const W = 1000, H = 720;
  const svg = d3.select("#graph").append("svg")
    .attr("viewBox",[0,0,W,H]).attr("preserveAspectRatio","xMidYMid meet");
  const root = svg.append("g");
  const zoom = d3.zoom().scaleExtent([0.4,5]).on("zoom", e=>root.attr("transform", e.transform));
  svg.call(zoom);

  const nodes = data.nodes.map(d=>Object.assign({},d));
  const links = data.links.map(d=>Object.assign({},d));
  const maxW = d3.max(links, d=>d.weight)||1;
  const wOf = d => 1 + 8*d.weight/maxW;
  const neighbors = new Map(nodes.map(n=>[n.id,new Set([n.id])]));
  links.forEach(l=>{ neighbors.get(l.source).add(l.target); neighbors.get(l.target).add(l.source); });

  // park unconnected faculty in a tidy top row; force-lay the rest
  const iso = nodes.filter(n=>n.degree===0);
  const topY=78, mL=70, mR=70;
  iso.forEach((n,i)=>{ n.fx = mL + (W-mL-mR)*(iso.length>1? i/(iso.length-1):0.5); n.fy=topY; n.pinned=true; });

  const sim = d3.forceSimulation(nodes)
    .force("link", d3.forceLink(links).id(d=>d.id).distance(d=>96 + 70/(d.weight)).strength(d=>Math.min(1,0.03*d.weight+0.14)))
    .force("charge", d3.forceManyBody().strength(d=>d.pinned?0:-720).distanceMax(500))
    .force("collide", d3.forceCollide(R+9).strength(1))
    .force("x", d3.forceX(W/2).strength(0.09))
    .force("y", d3.forceY(d=>d.pinned?topY:H*0.56).strength(d=>d.pinned?0:0.13))
    .alpha(1).alphaDecay(matchMedia("(prefers-reduced-motion: reduce)").matches?0.12:0.02);

  const link = root.append("g").selectAll("line").data(links).join("line")
    .attr("class","link").attr("stroke-width",wOf);
  const elabel = root.append("g").selectAll("text").data(links).join("text")
    .attr("class","elabel").attr("text-anchor","middle").text(d=>d.weight);

  const node = root.append("g").selectAll("g").data(nodes).join("g").attr("class","node")
    .call(d3.drag()
      .on("start",(e,d)=>{ if(!e.active) sim.alphaTarget(.3).restart(); d.fx=d.x; d.fy=d.y; })
      .on("drag",(e,d)=>{ d.fx=e.x; d.fy=e.y; })
      .on("end",(e,d)=>{ if(!e.active) sim.alphaTarget(0); if(!d.pinned){ d.fx=null; d.fy=null; } }));

  // headshot fill (uniform size): base circle -> clipped image -> colored ring
  node.append("circle").attr("r",R).attr("fill",d=>groupColor(d.group));
  node.filter(d=>d.photo).append("image")
    .attr("href",d=>d.photo).attr("x",-R).attr("y",-R).attr("width",2*R).attr("height",2*R)
    .attr("preserveAspectRatio","xMidYMid slice").style("clip-path","circle(50%)");
  node.append("circle").attr("class","ring").attr("r",R).attr("stroke",d=>groupColor(d.group));
  node.append("text").attr("y",R+13).attr("text-anchor","middle").text(d=>d.id);

  node.on("mouseover",(e,d)=>{
      tip.style.opacity=1;
      tip.innerHTML = (d.photo?`<img src="${d.photo}" alt="">`:"")+
        `<div><b>${d.id}</b><br>${d.affiliation||"—"}<br>`+
        `Co-authored papers w/ ND: <b>${d.weightedDegree}</b> (across ${d.degree})</div>`;
      const nb=neighbors.get(d.id);
      node.classed("dim",n=>!nb.has(n.id));
      link.classed("hl",l=>l.source.id===d.id||l.target.id===d.id)
          .classed("dim",l=>!(l.source.id===d.id||l.target.id===d.id));
    })
    .on("mousemove",e=>{ const b=el.getBoundingClientRect(); tip.style.left=(e.clientX-b.left+16)+"px"; tip.style.top=(e.clientY-b.top+16)+"px"; })
    .on("mouseout",()=>{ tip.style.opacity=0; node.classed("dim",false); link.classed("hl",false).classed("dim",false); applySel(); })
    .on("click",(e,d)=>{ if(d.openalex) window.open(d.openalex,"_blank","noopener"); });

  // ---- edge exploration ----
  const detail=document.getElementById("detail"), overview=document.getElementById("overview");
  const aside=document.querySelector("aside");
  const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const BOILER=/list of contributors|front ?matter|author index|editorial board|table of contents|acknowledg|copyright|^index$/i;
  let selected=null;
  function applySel(){
    if(!selected) return;
    const a=selected.source.id, b=selected.target.id;
    link.classed("sel",l=>l===selected).classed("dim",l=>l!==selected);
    node.classed("dim",n=>n.id!==a&&n.id!==b);
  }
  function openEdge(d){
    selected=d;
    const a=d.source.id||d.source, b=d.target.id||d.target;
    const items=(d.papers||[]).map(p=>{
      const flag=BOILER.test(p.title)?` <span class="flag">⚠ likely book front-matter, not a joint paper</span>`:"";
      return `<li><div><a href="${p.id}" target="_blank" rel="noopener">${esc(p.title)}</a>${flag}`+
             `<span class="meta">${p.date||p.year||"n.d."} · <a class="oa" href="${p.id}" target="_blank" rel="noopener">OpenAlex ↗</a></span></div></li>`;
    }).join("");
    detail.innerHTML=`<button class="back">← back to overview</button>`+
      `<h3>${esc(a)} &amp; ${esc(b)}</h3>`+
      `<div class="pair">${d.weight} shared ${d.weight===1?"paper":"papers"} · newest first</div>`+
      `<ol>${items}</ol>`;
    detail.querySelector(".back").onclick=clearEdge;
    overview.hidden=true; detail.hidden=false; aside.scrollTop=0;
    applySel();
  }
  function clearEdge(){ selected=null; link.classed("sel",false).classed("dim",false); node.classed("dim",false); detail.hidden=true; overview.hidden=false; }
  elabel.on("click",(e,d)=>{ e.stopPropagation(); openEdge(d); });
  link.on("click",(e,d)=>openEdge(d));

  sim.on("tick",()=>{
    link.attr("x1",d=>d.source.x).attr("y1",d=>d.source.y).attr("x2",d=>d.target.x).attr("y2",d=>d.target.y);
    elabel.attr("x",d=>(d.source.x+d.target.x)/2).attr("y",d=>(d.source.y+d.target.y)/2);
    node.attr("transform",d=>`translate(${d.x},${d.y})`);
  });

  // ---- timeline: filter edges to a year window [lo, hi] (two handles) ----
  const nowY = new Date().getFullYear();
  const maxDataY = d3.max(links, l=>d3.max(l.papers, p=>p.year)) || nowY;
  const MINY = 2020, MAXY = Math.max(nowY, maxDataY);
  const low=document.getElementById("tlLow"), high=document.getElementById("tlHigh");
  const fill=document.getElementById("tlFill"), lab=document.getElementById("tlLabel");
  [low,high].forEach(s=>{ s.min=MINY; s.max=MAXY; });
  low.value=MINY; high.value=MAXY;
  let curLo=MINY, curHi=MAXY;
  const span=Math.max(1,MAXY-MINY);
  // year tick marks
  const ticks=document.getElementById("tlTicks");
  for(let y=MINY;y<=MAXY;y++){ const i=document.createElement("i"); i.style.left=((y-MINY)/span*100)+"%"; ticks.appendChild(i); }
  // fill tracks the raw (continuous) thumb positions for a smooth drag
  const updFill=()=>{ const a=(+low.value-MINY)/span, b=(+high.value-MINY)/span;
    fill.style.left=(Math.min(a,b)*100)+"%"; fill.style.width=(Math.abs(b-a)*100)+"%"; };
  // low handle at its minimum = "from the beginning" (include pre-2020 papers)
  const inWin=y=> y!=null && y<=curHi && (curLo<=MINY || y>=curLo);
  function refreshEdges(){
    const showLabels=document.getElementById("tEdgeLabels").checked;
    let activeLinks=0, papers=0;
    link.each(function(l){ let c=0; for(const p of l.papers) if(inWin(p.year)) c++; l._wY=c; if(c>0){activeLinks++; papers+=c;} });
    link.attr("stroke-width",l=> l._wY>0 ? (1+8*l._wY/maxW) : 0)
        .style("display",l=> l._wY>0 ? null : "none");
    elabel.text(l=>l._wY).style("display",l=> (l._wY>0 && showLabels) ? null : "none");
    const range = (curLo<=MINY)
      ? (curHi>=MAXY ? "Today" : "through <b>"+curHi+"</b>")
      : "<b>"+curLo+"</b>–<b>"+curHi+"</b>";
    lab.innerHTML = range + ` · ${activeLinks} link${activeLinks===1?"":"s"}, ${papers} paper${papers===1?"":"s"}`;
  }
  // keep the still-movable thumb on top when both pile up (so it stays grabbable)
  function setStack(){
    let lowTop;
    if(curHi>=MAXY) lowTop=true;              // piled at the right -> grab low (drag it left)
    else if(curLo<=MINY) lowTop=false;        // piled at the left  -> grab high (drag it right)
    else if(curLo===curHi) lowTop = curLo >= (MINY+MAXY)/2;  // overlapped mid -> pick the roomier side
    else lowTop=false;
    low.style.zIndex = lowTop?5:4; high.style.zIndex = lowTop?4:5;
  }
  function onSlide(e){
    // prevent the thumbs from crossing (raw, continuous values)
    if(+low.value > +high.value){ if(e && e.target===low) low.value=high.value; else high.value=low.value; }
    curLo=Math.round(+low.value); curHi=Math.round(+high.value);   // filter snaps to the year
    updFill(); refreshEdges(); setStack();                         // thumb/fill glide smoothly
  }
  function snap(){ low.value=Math.round(+low.value); high.value=Math.round(+high.value);
    curLo=+low.value; curHi=+high.value; updFill(); refreshEdges(); setStack(); }   // land on a tick when released
  low.addEventListener("input",onSlide); high.addEventListener("input",onSlide);
  low.addEventListener("change",snap);   high.addEventListener("change",snap);
  updFill(); setStack();

  // ---- checkbox controls ----
  const upd=()=>{
    node.select("text").style("display",document.getElementById("tLabels").checked?null:"none");
    const showIso=document.getElementById("tIsolates").checked;
    node.style("display",d=>(!showIso&&d.degree===0)?"none":null);
    refreshEdges();
  };
  ["tLabels","tEdgeLabels","tIsolates"].forEach(id=>document.getElementById(id).addEventListener("change",upd));

  // ---- play / pause auto-sweep ----
  const playBtn=document.getElementById("tlPlay"); let timer=null;
  const stopPlay=()=>{ if(timer){clearInterval(timer);timer=null;} playBtn.textContent="▶"; };
  playBtn.addEventListener("click",()=>{
    if(timer){ stopPlay(); return; }
    playBtn.textContent="⏸";
    if(curHi>=MAXY){ curHi=Math.max(curLo,MINY); high.value=curHi; onSlide(); }  // restart the sweep
    timer=setInterval(()=>{
      curHi++;
      if(curHi>MAXY){ curHi=MAXY; high.value=curHi; onSlide(); stopPlay(); return; }
      high.value=curHi; onSlide();
    }, 650);
  });

  document.getElementById("timeline").hidden=false;
  refreshEdges();

  // ---- recent news ----
  const byId=new Map(nodes.map(n=>[n.id,n]));
  const nl=d3.select("#news");
  (data.news||[]).forEach(x=>{
    const who=x.faculty.join(" · ");
    nl.append("li").html(
      `<span class="when">${x.date||x.year||""}</span> — `+
      `<a href="${x.id}" target="_blank" rel="noopener">${x.title}</a>`+
      `<br><span class="who">${who}</span>`);
  });
  if(!(data.news||[]).length) nl.append("li").html('<span class="who">No dated collaborations found.</span>');

  // ---- side panel ----
  document.getElementById("stats").innerHTML =
    `<div class="fcn-stat"><span>Faculty</span><b>${data.nodeCount}</b></div>`+
    `<div class="fcn-stat"><span>Collaboration links</span><b>${data.edgeCount}</b></div>`+
    `<div class="fcn-stat"><span>Co-authored papers (total)</span><b>${d3.sum(links,l=>l.weight)}</b></div>`+
    `<div class="fcn-stat"><span>Unconnected faculty</span><b>${nodes.filter(n=>n.degree===0).length}</b></div>`;

  const et=d3.select("#edgeTable");
  links.slice(0,10).forEach(l=>{
    et.append("tr").html(`<td>${l.source.id||l.source} — ${l.target.id||l.target}</td><td class="w">${l.weight}</td>`)
      .on("mouseover",()=>flash(l.source.id||l.source,l.target.id||l.target))
      .on("click",()=>openEdge(l));
  });
  const nt=d3.select("#nodeTable");
  [...nodes].filter(n=>n.degree>0).sort((a,b)=>b.weightedDegree-a.weightedDegree).slice(0,8).forEach(n=>{
    nt.append("tr").html(`<td>${n.id}</td><td class="w">${n.weightedDegree}</td>`);
  });
  function flash(a,b){
    link.classed("hl",l=>(l.source.id===a&&l.target.id===b)||(l.source.id===b&&l.target.id===a));
    setTimeout(()=>link.classed("hl",false),900);
  }

  const groups=[...new Set(nodes.map(n=>n.group))].sort((a,b)=>a-b);
  document.getElementById("legend").innerHTML = groups.map(g=>
    `<span><i class="dot" style="background:${groupColor(g)}"></i>${g<0?"no ND co-authors":"cluster "+(g+1)}</span>`).join("");

  document.getElementById("foot").innerHTML =
    `Data: ${data.source}. Generated ${data.generated}.<br>`+
    `Node = faculty headshot from robotics.nd.edu · edge = shared authorship on OpenAlex. `+
    `Roster, photos and papers refresh weekly via GitHub Actions. `+
    `Publication totals are omitted (OpenAlex over-counts them); collaboration counts are shown.`;
}
