'use strict';
let atlasView='map',relationshipFocus=null,relationshipOther='',relationshipMode='social',relationshipDepth=1,relationshipOrder='newest',relationshipEdges=[];
let relationshipFilters={primary:true,secondary:true,tertiary:true,deceased:true};
try{const saved=JSON.parse(window.localStorage?.getItem('shadesmar-relationship-filters')||'null');if(saved)for(const k of Object.keys(relationshipFilters))if(typeof saved[k]==='boolean')relationshipFilters[k]=saved[k];}catch{}
const relationKnownAt=at=>Number.isInteger(index.get(at?.sceneId))&&index.get(at.sceneId)<=step;
function activeRelationRecords(records){const known=(records||[]).filter(r=>r.status!=='rejected'&&relationKnownAt(r.revealedAt));const replaced=new Set(known.flatMap(r=>r.supersedes||[]));return known.filter(r=>!replaced.has(r.id));}
function relationRecords(records){return activeRelationRecords(records).map(r=>({...r,...(r.from?{from:identityId(r.from),to:identityId(r.to)}:{}),...(r.characterId?{characterId:identityId(r.characterId)}:{}),...(r.participants?{participants:[...new Set(r.participants.map(identityId))]}:{})}));}
const relationshipsKnown=()=>relationRecords(data.relationships);
const interactionsKnown=()=>relationRecords(data.interactions).filter(e=>!e.occurredAt||relationKnownAt(e.occurredAt));
const characterFactsKnown=()=>relationRecords(data.characterFacts);
const documentedRelationships=()=>relationshipsKnown().filter(r=>r.networkEvidence?.kind==='relationship'&&r.state!=='refuted');
function interactionPairs(e){if(e.networkEvidence?.kind!=='interaction')return [];const seen=new Set();return (e.networkEvidence.pairs||[]).map(pair=>pair.map(identityId)).filter(pair=>{const key=[...pair].sort().join('|');if(pair.length!==2||pair[0]===pair[1]||seen.has(key))return false;seen.add(key);return true;});}
function interactionContacts(e,id){id=identityId(id);return [...new Set(interactionPairs(e).filter(pair=>pair.includes(id)).flat().filter(other=>other!==id))];}
const relationPerson=id=>{const personId=identityId(id);return renderMemo?renderMemo.castById.get(personId):cast.find(p=>p.id===personId);};
const relationName=id=>{const p=relationPerson(id);return p?characterName(p):'Sin identificar';};
function relationLife(id){return latestDisclosedLife(id);}
const relationDead=id=>['dead','reported-dead'].includes(relationLife(id)?.state);
const relationVisible=id=>{const p=relationPerson(id);return Boolean(p&&(p.id===identityId(relationshipFocus)||(relationshipFilters[p.importance||'tertiary']&&(relationshipFilters.deceased||!relationDead(id)))));};
const relationshipNameOrder=new Intl.Collator('es');
function relationshipPeople(){
 if(typeof renderMemo!=='undefined'&&renderMemo?.relationshipPeople)return renderMemo.relationshipPeople;
 const ids=new Set(cast.filter(p=>p.events.some(e=>relationKnownAt(e.revealedAt||{sceneId:e.scene}))).map(p=>p.id));
 for(const r of activeRelationRecords(data.relationships)){ids.add(r.from);ids.add(r.to);}
 for(const e of activeRelationRecords(data.interactions)){
  if(!e.occurredAt||relationKnownAt(e.occurredAt))for(const id of e.participants)ids.add(id);
 }
 for(const f of activeRelationRecords(data.characterFacts))ids.add(f.characterId);
 const canonicalIds=new Set([...ids].map(identityId));
 const people=cast.filter(p=>canonicalIds.has(p.id)&&identityId(p.id)===p.id)
  .sort((a,b)=>relationshipNameOrder.compare(characterName(a),characterName(b)));
 if(typeof renderMemo!=='undefined'&&renderMemo)renderMemo.relationshipPeople=people;
 return people;
}
const relationshipHistory=(id,other='')=>interactionsKnown().filter(e=>interactionContacts(e,id).some(p=>!other||p===identityId(other))).sort((a,b)=>(index.get(a.revealedAt.sceneId)-index.get(b.revealedAt.sceneId))||(a.id.localeCompare(b.id)));
function relationshipContacts(id){id=identityId(id);const ids=new Set();for(const e of relationshipHistory(id))for(const p of interactionContacts(e,id))ids.add(p);for(const r of documentedRelationships().filter(r=>r.from===id||r.to===id))ids.add(r.from===id?r.to:r.from);return [...ids].sort((a,b)=>relationName(a).localeCompare(relationName(b),'es'));}
function genealogyRelationships(){
 const known=relationshipsKnown().filter(r=>r.state!=='refuted'),children=new Map();
 for(const r of known.filter(r=>r.kind==='parent')){if(!children.has(r.from))children.set(r.from,new Set());children.get(r.from).add(r.to);}
 // A courtship alone does not create a genealogical branch. Only children already
 // disclosed at this chapter can connect unmarried parents in this view.
 return known.filter(r=>r.kind==='partner'?[...(children.get(r.from)||[])].some(id=>children.get(r.to)?.has(id)):r.category==='family');
}
function familyModel(id,depth=relationshipDepth){const edges=genealogyRelationships(),ranks=new Map([[id,0]]),distance=new Map([[id,0]]),queue=[id];
 for(const current of queue){if(distance.get(current)>=depth)continue;for(const r of edges){if(r.from!==current&&r.to!==current)continue;const other=r.from===current?r.to:r.from;if(!distance.has(other)){distance.set(other,distance.get(current)+1);ranks.set(other,ranks.get(current)+(['parent','grandparent','ancestor','uncle','guardian'].includes(r.kind)?(r.from===current?1:-1)*(r.kind==='ancestor'?r.generationDistance:r.kind==='grandparent'?2:1):0));queue.push(other);}}}
 // Keep the children of a shared parent in the close-family view even without a sibling record.
 const parents=new Set(edges.filter(r=>r.kind==='parent'&&r.to===id).map(r=>r.from));
 for(const r of edges){if(r.kind==='parent'&&parents.has(r.from)&&!ranks.has(r.to))ranks.set(r.to,0);}
 const all=[...ranks.keys()],nodes=all.filter(relationVisible);return {focusId:id,nodes,ranks,hidden:all.length-nodes.length,edges:edges.filter(r=>nodes.includes(r.from)&&nodes.includes(r.to))};
}
function relationshipSources(record){
 const status=record.status==='confirmed'?'Pasaje cotejado':record.status==='inferred'?'Interpretación inferida':'Cotejo directo pendiente';
 const citation=relationSceneLabel(record.revealedAt)+' · '+status;
 const notes=(record.notes||[]).map(note=>'<p>'+escapeHtml(note.replace(/^EPUB español aportado, OEBPS\/Text\/\S+?\.xhtml\.\s*/i,''))+'</p>').join('');
 return '<details class="relationship-source"><summary>Referencia y certeza</summary><p>'+escapeHtml(citation)+'</p>'+notes+'</details>';
}
const relationSceneLabel=at=>sceneLabel(scenes[index.get(at.sceneId)]);
function selectRelationshipPerson(id){relationshipFocus=id;window.dispatchEvent(new CustomEvent('vps:personaje',{detail:id}));if(selected!==id)followedCharacter=null;selected=id;detailOpen=true;relationshipOther='';relationshipEdges=[];renderRelationships();}
function showAtlasView(view){atlasView=view;if(view==='relationships'&&selected)relationshipFocus=selected;render();}

function familyBoundsFor(positions,routes,branches,labelBoxes){
 if(!positions.size)return {x:0,y:0,width:230,height:120};
 const points=[];
 for(const p of positions.values())points.push({x:p.x-70,y:p.y-32},{x:p.x+70,y:p.y+52});
 for(const route of routes)points.push(...route.points);
 for(const branch of branches){
  points.push(...branch.paths.flat());
  for(const child of branch.children)points.push(...child.points);
 }
 for(const box of labelBoxes)points.push({x:box.x,y:box.y},{x:box.right,y:box.bottom});
 const x=Math.min(...points.map(p=>p.x))-24,y=Math.min(...points.map(p=>p.y))-24;
 return {x,y,width:Math.max(...points.map(p=>p.x))+24-x,height:Math.max(...points.map(p=>p.y))+24-y};
}
const familyLineKinds=new Set(['parent','spouse','partner']);
function familyLineKey({kind,from,to}){
 return kind==='parent'?'parent|'+from+'|'+to:'couple|'+[from,to].sort().join('|');
}
function strongestFamilyRecord(a,b){
 return Number(b.status==='confirmed')-Number(a.status==='confirmed')||
  Number(b.certainty==='stated')-Number(a.certainty==='stated')||
  Number(b.state==='known')-Number(a.state==='known')||
  index.get(b.revealedAt.sceneId)-index.get(a.revealedAt.sceneId);
}
function familyLayout(model){
 const {edges,focusId}=model,references=new Map();
 for(const record of edges){
  if(!familyLineKinds.has(record.kind))continue;
  const key=familyLineKey(record);
  if(!references.has(key))references.set(key,[]);
  references.get(key).push(record);
 }
 const links=[...references.values()].map(records=>records.sort(strongestFamilyRecord)[0]);
 const ranks=new Map(),queue=[];
 if(model.nodes.includes(focusId)){ranks.set(focusId,0);queue.push(focusId);}
 // A card belongs to the diagram when a visible chain of parent or partner links reaches it.
 for(const current of queue){
  for(const link of links){
   if(link.from!==current&&link.to!==current)continue;
   const other=link.from===current?link.to:link.from;
   if(ranks.has(other))continue;
   const offset=link.kind==='parent'?(current===link.from?1:-1):0;
   ranks.set(other,ranks.get(current)+offset);
   queue.push(other);
  }
 }
 const displayed=links.filter(r=>ranks.has(r.from)&&ranks.has(r.to));
 const generations=[...new Set(ranks.values())].sort((a,b)=>a-b);
 const rows=generations.map(rank=>queue.filter(id=>ranks.get(id)===rank));
 const gap=236,rowGap=252,width=Math.max(1400,...rows.map(row=>row.length*gap+500)),height=Math.max(1000,rows.length*rowGap+500);
 const positions=new Map();
 rows.forEach((row,j)=>{
  const parentX=id=>{
   const parents=displayed.filter(r=>r.kind==='parent'&&r.to===id).map(r=>positions.get(r.from)?.x).filter(Number.isFinite);
   return parents.length?parents.reduce((a,b)=>a+b,0)/parents.length:width/2;
  };
  row.sort((a,b)=>parentX(a)-parentX(b)||relationName(a).localeCompare(relationName(b),'es'));
  row.forEach((id,i)=>positions.set(id,{x:width/2+(i-(row.length-1)/2)*gap,y:height/2+(j-(rows.length-1)/2)*rowGap}));
 });
 const branches=familyBranches(positions,displayed);
 const grouped=new Set(branches.flatMap(branch=>branch.children.flatMap(child=>child.records.map(r=>r.id))));
 const routes=familyRoutes(positions,displayed.filter(r=>!grouped.has(r.id)),width,height,branches);
 return {positions,width,height,routes,branches,edges,displayed,references};
}
function renderFamily(model,focusId){
 const svg=$('familyChart');svg.replaceChildren();const {positions,width,height,routes,branches,edges,displayed,references}=familyLayout(model),NS='http://www.w3.org/2000/svg';
 const stageKey=focusId+'|'+relationshipDepth+'|'+JSON.stringify(relationshipFilters);
 const defs=document.createElementNS(NS,'defs');defs.innerHTML='<marker id="familyParentArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#8bbdca"/></marker>';svg.append(defs);
 const labelBoxes=[],edgeLabels=[],edgeList=$('familyEdgeList');edgeList.replaceChildren();
 const quietLines=document.createElementNS(NS,'g'),prominentLines=document.createElementNS(NS,'g');
 svg.append(quietLines,prominentLines);
 const emphasize=displayed.length>9&&!familyEqualContrast;
 const selectedIds=new Set(relationshipEdges);
 const lineIds=r=>references.get(familyLineKey(r)).map(record=>record.id);
 const lineSelected=r=>lineIds(r).some(id=>selectedIds.has(id));
 const selected=displayed.some(lineSelected);
 function isProminent(r){
  return !emphasize||(selected?lineSelected(r):r.from===focusId||r.to===focusId);
 }
 function appendLine(node,prominent){
  if(!prominent)node.classList.add('family-edge-muted');
  (prominent?prominentLines:quietLines).append(node);
 }
 function selectEdges(ids){relationshipEdges=ids;renderRelationships();}
 function bindLine(node,ids,label){
  node.setAttribute('role','button');node.setAttribute('tabindex','0');
  node.setAttribute('aria-label',label);node.setAttribute('aria-pressed',String(ids.some(id=>selectedIds.has(id))));
  node.onclick=()=>selectEdges(ids);
  node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();node.onclick();}};
 }
 const routePath=points=>points.map((p,i)=>(i?'L':'M')+p.x+' '+p.y).join(' ');
 for(const branch of branches){
  const trunk=document.createElementNS(NS,'g');trunk.setAttribute('aria-hidden','true');trunk.setAttribute('pointer-events','none');
  const blue='#8bbdca';
  trunk.innerHTML='<path d="'+branch.paths.map(routePath).join(' ')+'" fill="none" stroke="'+blue+'" stroke-width="2.4" stroke-linejoin="round"/>'+
   [branch.join,branch.fork].map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="3" fill="'+blue+'"/>').join('');
  appendLine(trunk,branch.children.some(child=>child.records.some(isProminent)));
  for(const child of branch.children){
   const g=document.createElementNS(NS,'g'),ids=child.records.flatMap(lineIds),label=child.records.map(r=>relationName(r.from)).join(' y ')+' → '+relationName(child.id);
   const chosen=ids.some(id=>selectedIds.has(id)),d=routePath(child.points);
   g.classList.add('family-edge');g.setAttribute('data-family-child',child.id);bindLine(g,ids,label+' · Filiación');
   g.innerHTML='<title>'+escapeHtml(label)+'</title><path class="family-edge-line" d="'+d+'" fill="none" stroke="'+blue+'" stroke-width="'+(chosen?4:2.4)+'" marker-end="url(#familyParentArrow)"/><path d="'+d+'" fill="none" stroke="transparent" stroke-width="18"/>';
   appendLine(g,child.records.some(isProminent));
  }
 }
 function labelPosition(route,text){const w=Math.min(380,Math.max(100,text.length*6+16)),candidates=route.points.slice(1).map((p,i)=>({x:(route.points[i].x+p.x)/2,y:(route.points[i].y+p.y)/2,length:Math.abs(p.x-route.points[i].x)+Math.abs(p.y-route.points[i].y)})).sort((a,b)=>b.length-a.length);
  const cards=[...positions.values()].map(p=>({x:p.x-76,y:p.y-38,right:p.x+76,bottom:p.y+58}));
  for(const p of candidates)for(const offset of [-12,14,-34,36]){const box={x:p.x-w/2,y:p.y+offset-13,right:p.x+w/2,bottom:p.y+offset+5};if(box.x<10||box.right>width-10||box.y<10||box.bottom>height-10)continue;if([...cards,...labelBoxes].some(r=>box.x<r.right&&box.right>r.x&&box.y<r.bottom&&box.bottom>r.y))continue;labelBoxes.push(box);return {x:p.x,y:p.y+offset,w};}
  return null;
 }
 for(const route of routes){const r=route.record,g=document.createElementNS(NS,'g'),parent=r.kind==='parent',color=parent?'#8bbdca':'#d4ad70',ids=lineIds(r),chosen=ids.some(id=>selectedIds.has(id)),full=relationName(r.from)+' → '+relationName(r.to),label=(displayed.length<=9||chosen)?labelPosition(route,full):null;
  g.setAttribute('data-relationship-id',r.id);g.setAttribute('data-from',r.from);g.setAttribute('data-to',r.to);g.classList.add('family-edge');bindLine(g,ids,full+' · '+r.label);
  g.innerHTML='<title>'+escapeHtml(full+' · '+r.label)+'</title><path class="family-edge-halo" d="'+route.d+'" fill="none" stroke="#10212a" stroke-width="9" stroke-linejoin="round"/><path class="family-edge-line" d="'+route.d+'" fill="none" stroke="'+color+'" stroke-width="'+(chosen?4:2.4)+'" stroke-linejoin="round"'+(parent?' marker-end="url(#familyParentArrow)"':'')+(r.certainty!=='stated'?' stroke-dasharray="5 5"':'')+'/>'+(!parent?'<circle cx="'+route.b.x+'" cy="'+route.b.y+'" r="3.5" fill="'+color+'"/>':'')+'<circle cx="'+route.a.x+'" cy="'+route.a.y+'" r="3.5" fill="'+color+'"/><path d="'+route.d+'" fill="none" stroke="transparent" stroke-width="16"/>';
  if(label){const labelNode=document.createElementNS(NS,'g');labelNode.setAttribute('data-relationship-id',r.id);bindLine(labelNode,ids,full+' · '+r.label);labelNode.innerHTML='<rect x="'+(label.x-label.w/2)+'" y="'+(label.y-13)+'" width="'+label.w+'" height="19" rx="5" fill="#10212a" stroke="'+color+'" stroke-opacity=".35"/><text x="'+label.x+'" y="'+label.y+'" text-anchor="middle" fill="'+color+'" font-size="11">'+escapeHtml(full)+'</text>';edgeLabels.push(labelNode);}
  appendLine(g,isProminent(r));
 }
 for(const r of edges){
  const item=document.createElement('button');item.className='family-edge-reference';
  item.setAttribute('data-family-reference',r.id);item.setAttribute('aria-pressed',String(relationshipEdges.includes(r.id)));
  item.textContent=relationName(r.from)+' → '+relationName(r.to)+' · '+r.label;
  item.onclick=()=>selectEdges([r.id]);edgeList.append(item);
 }

 for(const label of edgeLabels)svg.append(label);
 for(const [id,pos] of positions){const p=relationPerson(id),g=document.createElementNS(NS,'g'),dead=relationDead(id),color=dead?'#ef6464':p.color;g.setAttribute('transform','translate('+pos.x+' '+pos.y+')');g.setAttribute('role','button');g.setAttribute('tabindex','0');g.setAttribute('data-person-id',id);g.setAttribute('aria-label','Centrar en '+relationName(id));g.setAttribute('aria-pressed',String(id===focusId));g.classList.add('family-person');const words=relationName(id).split(' '),line1=words.slice(0,2).join(' '),line2=words.slice(2).join(' ');
  g.innerHTML='<rect x="-68" y="-30" width="136" height="80" rx="12" fill="#10212a" stroke="'+(id===focusId?'#fff1c6':color)+'" stroke-width="'+(id===focusId?3:1.5)+'"/><circle cy="-5" r="15" fill="#152d38" stroke="'+color+'"/><text text-anchor="middle" y="-1" fill="'+color+'" font-size="11">'+escapeHtml(markerCode(p))+'</text><text text-anchor="middle" y="27" fill="#fff1d6" font-size="12">'+escapeHtml(line1)+'</text><text text-anchor="middle" y="42" fill="#fff1d6" font-size="11">'+escapeHtml(line2)+(dead?' · Fallecido':'')+'</text>';
  const focus=()=>selectRelationshipPerson(id);g.onclick=focus;g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();focus();}};svg.append(g);
 }
 updateFamilyCamera(familyBoundsFor(positions,routes,branches,labelBoxes),stageKey);
 return displayed.length;
}
function renderCurrentFamily(id=identityId(relationshipFocus),visible=relationVisible(id)){
 if(relationshipMode!=='family'||!relationshipPeople().some(p=>p.id===id))return;
 const model=visible?familyModel(id):{nodes:[],edges:[],hidden:0};
 const drawn=renderFamily(model,id);
 const additional=model.edges.length-drawn,notices=[];
 if(drawn>9&&!familyEqualContrast)notices.push('Se resaltan los vínculos de la ficha o el vínculo seleccionado.');
 if(additional)notices.push(additional===1?'Hay una referencia adicional en la lista.':'Hay '+additional+' referencias adicionales en la lista.');
 if(model.hidden)notices.push(model.hidden+' familiares ocultos por los filtros.');
 if(!notices.length)notices.push(drawn?'Pulsa una línea para consultar el vínculo.':'Sin parentescos revisados hasta este capítulo.');
 $('familyNotice').textContent=notices.join(' ');
}
function renderRelationships(){
 return withRenderMemo(drawRelationships);
}
function drawRelationships(){
 $('mapViewControls').hidden=atlasView!=='map';
 const title={map:'Mapa de lectura',relationships:'Personajes y relaciones',heralds:'Heraldos',spren:'Spren'}[atlasView];
 if($('atlasPageTitle').textContent!==title)$('atlasPageTitle').textContent=title;
 $('relationshipsView').setAttribute('data-mode',relationshipMode);$('atlasLayout').setAttribute('data-view',atlasView);$('relationshipsView').hidden=atlasView!=='relationships';$('viewMap').setAttribute('aria-pressed',String(atlasView==='map'));$('viewRelationships').setAttribute('aria-pressed',String(atlasView==='relationships'));
 if(atlasView!=='relationships')return;
 const people=relationshipPeople();
 const visiblePeople=people.filter(p=>relationVisible(p.id));
 if(!relationshipFocus)relationshipFocus=visiblePeople[0]?.id||people[0]?.id;
 const focusId=identityId(relationshipFocus);
 const focusIntroduced=people.some(p=>p.id===focusId), focusVisible=visiblePeople.some(p=>p.id===focusId);
 if(!focusIntroduced){relationshipOther='';relationshipEdges=[];}
 $('relationshipCutoff').textContent='Información revelada hasta '+sceneLabel(scenes[step])+'. Los recuerdos no adelantan revelaciones de capítulos posteriores.';
 const query=$('relationshipSearch').value.toLocaleLowerCase('es');
 const matches=visiblePeople.filter(p=>characterName(p).toLocaleLowerCase('es').includes(query));
 const selector=$('relationshipPerson');
 selector.replaceChildren();
 for(const p of matches){
  const option=document.createElement('option');option.value=p.id;option.textContent=characterName(p);
  selector.append(option);
 }
 if(relationshipFocus&&!matches.some(p=>p.id===focusId)){
  const option=document.createElement('option');option.value=focusIntroduced?focusId:relationshipFocus;
  option.disabled=!focusIntroduced;
  option.textContent=!focusIntroduced?'????? · Aún no presentado':relationName(focusId)+' · Seleccionado';
  selector.append(option);
 }
 selector.value=focusIntroduced?focusId:relationshipFocus||'';
 $('relationshipSearchStatus').textContent=matches.length?matches.length+(matches.length===1?' personaje visible':' personajes visibles'):'Sin coincidencias con los filtros actuales.';
 for(const [key,id] of Object.entries({primary:'relationshipPrimary',secondary:'relationshipSecondary',tertiary:'relationshipTertiary',deceased:'relationshipDeceased'}))$(id).checked=relationshipFilters[key];$('relationshipMode').value=relationshipMode;$('relationshipDepth').value=String(relationshipDepth);$('relationshipOrder').value=relationshipOrder;
 if(!focusIntroduced){
  $('relationshipDossier').hidden=false;
  $('relationshipTitle').textContent='?????';$('relationshipDossier').innerHTML='<h3>Personaje aún no presentado</h3><p>La selección se conserva. Su nombre y su información aparecerán cuando llegues a su presentación.</p>';
  $('familyChart').replaceChildren();$('familyEdgeList').replaceChildren();$('relationshipContacts').replaceChildren();$('relationshipHistory').replaceChildren();$('relationshipHistory').textContent='Todavía no hay información disponible para esta selección.';$('relationshipHistoryCount').textContent='';$('relationshipWith').replaceChildren();$('relationshipEdgeDetail').hidden=true;$('relationshipEdgeDetail').innerHTML='';$('relationshipHidden').textContent='';$('familyNotice').textContent='';$('relationshipNetwork').replaceChildren();$('relationshipNetworkWrap').hidden=true;$('relationshipCoverage').textContent='La información futura de este personaje permanece oculta.';return;
 }
 const focus=relationPerson(relationshipFocus);if(!focus){$('relationshipDossier').textContent='Todavía no hay personajes documentados.';return;}
 const visible=focusVisible;
 $('relationshipDossier').hidden=!visible;
 $('relationshipTitle').textContent=visible?characterName(focus):'Personaje oculto';
 if(visible){
 const relations=documentedRelationships().filter(r=>(r.from===focus.id||r.to===focus.id)&&relationVisible(r.from)&&relationVisible(r.to)),facts=characterFactsKnown().filter(f=>f.characterId===focus.id),events=eventsFor(focus),present=events.filter(e=>e.storyTime?.frame!=='flashback').at(-1),lastEvent=present||events.at(-1),life=relationLife(focus.id);
 $('relationshipDossier').innerHTML='<h3>Lo que sabes hasta aquí</h3><p class="relationship-muted">Ficha parcial: '+facts.length+' notas, '+relations.length+' vínculos y '+relationshipHistory(focus.id).filter(e=>interactionContacts(e,focus.id).some(relationVisible)).length+' interacciones visibles hasta este capítulo. La ausencia de un registro no significa que el libro no lo cuente.</p><p class="relationship-identity">'+escapeHtml(characterName(focus))+'</p>'+(life?'<p>'+escapeHtml(life.state==='reported-dead'?'Dado por fallecido':life.state==='dead'?'Fallecido':'Con vida según el último informe')+' · '+escapeHtml(relationSceneLabel(life.revealedAt))+'</p>':'')+(lastEvent?'<p><b>'+(!present?'Referencia histórica':'Última ubicación documentada')+':</b> '+escapeHtml(lastEvent.place)+' · '+escapeHtml(sceneLabel(scenes[index.get(lastEvent.scene)]))+'</p>':'<p>Sin ubicación corporal documentada.</p>')+(facts.length?'<ul>'+facts.map(f=>'<li>'+escapeHtml(f.text)+' <small>'+escapeHtml(relationSceneLabel(f.revealedAt))+'</small>'+relationshipSources(f)+'</li>').join(''):'<p>No hay notas biográficas revisadas para este personaje en este punto. Las relaciones, encuentros y ubicaciones disponibles se muestran en esta ficha.</p>')+'<h4>Vínculos conocidos</h4>'+(relations.length?'<ul>'+relations.map(r=>'<li>'+escapeHtml(relationName(r.from))+' — '+escapeHtml(r.label)+' — '+escapeHtml(relationName(r.to))+(r.state==='refuted'?' · Desmentido':r.certainty==='inferred'?' · Deducido':r.certainty==='reported'?' · Según un informe':'')+' <small>'+escapeHtml(relationSceneLabel(r.revealedAt))+'</small>'+relationshipSources(r)+'</li>').join('')+'</ul>':'<p>No hay vínculos revisados hasta este capítulo.</p>')+'<details><summary>Ubicaciones y recuerdos anteriores ('+events.length+')</summary><ol>'+events.map(e=>'<li>'+escapeHtml(sceneLabel(scenes[index.get(e.scene)]))+' · '+escapeHtml(e.place)+(e.storyTime?.frame==='flashback'?' · Recuerdo':'')+'</li>').join('')+'</ol></details>';
 }else $('relationshipDossier').innerHTML='';
 $('relationshipHidden').textContent=visible?'':'El personaje está oculto por los filtros de esta vista.';
 $('familyGraphWrap').hidden=!visible||relationshipMode!=='family';$('relationshipContacts').hidden=!visible||relationshipMode!=='social';
 if(relationshipMode==='family')renderCurrentFamily(focus.id,visible);
 const contacts=visible?relationshipContacts(focus.id).filter(relationVisible):[];if(!contacts.includes(relationshipOther))relationshipOther='';$('relationshipWith').replaceChildren();const all=document.createElement('option');all.value='';all.textContent='Todas las interacciones';$('relationshipWith').append(all);for(const id of contacts){const o=document.createElement('option');o.value=id;o.textContent=relationName(id);$('relationshipWith').append(o);}$('relationshipWith').value=relationshipOther;
 if(typeof renderRelationshipNetwork==='function')renderRelationshipNetwork();
 $('relationshipContacts').replaceChildren();for(const id of visible?contacts:[]){const b=document.createElement('button');b.className='relationship-contact';b.setAttribute('data-contact-id',id);const count=relationshipHistory(focus.id,id).length;b.textContent=relationName(id)+' · '+count+(count===1?' encuentro':' encuentros');b.onclick=()=>{relationshipOther=id;renderRelationships();};$('relationshipContacts').append(b);}if(!contacts.length)$('relationshipContacts').textContent='Sin contactos revisados hasta este capítulo.';
 const history=visible?relationshipHistory(focus.id,relationshipOther).filter(e=>interactionContacts(e,focus.id).some(relationVisible)):[];if(relationshipOrder==='newest')history.reverse();$('relationshipHistory').replaceChildren();$('relationshipHistoryCount').textContent=history.length+(history.length===1?' interacción documentada':' interacciones documentadas');
 for(const e of history){const card=document.createElement('article');card.className='relationship-event';card.setAttribute('data-interaction-id',e.id);const historical=e.storyTime?.frame==='flashback';card.innerHTML='<small>'+escapeHtml(({encounter:'Encuentro',conversation:'Conversación',cooperation:'Colaboración',conflict:'Conflicto',message:'Comunicación'}[e.type]||'Interacción'))+' · '+escapeHtml(relationSceneLabel(e.revealedAt))+(historical?' · Recuerdo':'')+'</small><h4>'+escapeHtml([focus.id,...interactionContacts(e,focus.id)].filter(relationVisible).map(relationName).join(' · '))+'</h4><p>'+escapeHtml(e.summary)+'</p>'+(e.occurredAt?'<p class="relationship-retrospective">Ocurrió en '+escapeHtml(relationSceneLabel(e.occurredAt))+'. Su identificación se conoce en el capítulo indicado arriba.</p>':'')+relationshipSources(e);const b=document.createElement('button');b.textContent='Ver este capítulo';b.onclick=()=>go(index.get(e.revealedAt.sceneId));card.append(b);$('relationshipHistory').append(card);}
 if(!history.length)$('relationshipHistory').textContent=!visible?'La selección está oculta por los filtros.':'No hay interacciones revisadas'+(relationshipOther?' con '+relationName(relationshipOther):'')+' hasta este capítulo. No significa que se haya comprobado su ausencia.';
 const edges=visible&&relationshipEdges.length?genealogyRelationships().filter(r=>relationshipEdges.includes(r.id)&&relationVisible(r.from)&&relationVisible(r.to)):[];
 $('relationshipEdgeDetail').hidden=!edges.length;
 $('relationshipEdgeDetail').innerHTML=edges.map(edge=>'<div><h4>'+escapeHtml(relationName(edge.from)+' · '+edge.label+' · '+relationName(edge.to))+'</h4><p>Revelado en '+escapeHtml(relationSceneLabel(edge.revealedAt))+'.</p>'+relationshipSources(edge)+'</div>').join('');
 $('relationshipCoverage').textContent='Vínculos e interacciones documentados hasta el capítulo elegido. La ficha recoge lo que sabe el lector. Compartir ciudad o capítulo no demuestra un encuentro.';
}
function initRelationships(){
 const viewFromLink={relaciones:'relationships',heraldos:'heralds',spren:'spren'}[window.location?.hash.slice(1)];
 if(viewFromLink)atlasView=viewFromLink;
 const menus=document.querySelectorAll?.('#mapViewControls > details, .reading-tools')??[];
 document.addEventListener?.('pointerdown',event=>{
  for(const menu of menus)if(menu.open&&!menu.contains(event.target))menu.open=false;
 });
 for(const menu of menus)menu.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||!menu.open)return;
  menu.open=false;
  menu.querySelector('summary')?.focus();
  event.preventDefault();
 });
 if(typeof initKnowledgeArchive==='function')initKnowledgeArchive();
 if(typeof initRelationshipNetwork==='function'){initRelationshipNetwork();initFamilyStage();}
 $('viewMap').onclick=()=>showAtlasView('map');$('viewRelationships').onclick=()=>showAtlasView('relationships');$('relationshipPerson').onchange=e=>selectRelationshipPerson(e.target.value);$('relationshipSearch').oninput=renderRelationships;$('relationshipMode').onchange=e=>{relationshipMode=e.target.value;renderRelationships();};$('relationshipDepth').onchange=e=>{relationshipDepth=Number(e.target.value);renderRelationships();};$('relationshipWith').onchange=e=>{relationshipOther=e.target.value;renderRelationships();};$('relationshipOrder').onchange=e=>{relationshipOrder=e.target.value;renderRelationships();};
 for(const [key,id] of Object.entries({primary:'relationshipPrimary',secondary:'relationshipSecondary',tertiary:'relationshipTertiary',deceased:'relationshipDeceased'}))$(id).onchange=e=>{relationshipFilters[key]=e.target.checked;try{window.localStorage?.setItem('shadesmar-relationship-filters',JSON.stringify(relationshipFilters));}catch{}renderRelationships();};
}
