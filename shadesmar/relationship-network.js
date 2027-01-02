'use strict';
let relationshipNetworkZoom=.75,relationshipNetworkKey='',relationshipNetworkSize=1000,relationshipShowUnconnected=false;
function networkNameLines(id){const words=relationName(id).split(' '),lines=[''];for(const word of words){if((lines.at(-1)+' '+word).trim().length>22&&lines.at(-1)){lines.push(word);}else lines[lines.length-1]=(lines.at(-1)+' '+word).trim();}return lines.length>2?[lines[0],lines.slice(1).join(' ').slice(0,21)+'…']:lines;}

function relationshipNetworkModel(focus){
 focus=identityId(focus);
 const people=relationshipPeople().filter(p=>relationVisible(p.id));
 const contacts=new Map();
 for(const person of people){
  if(person.id!==focus)contacts.set(person.id,{id:person.id,history:[],bonds:[],score:0,direct:false});
 }
 // Each interaction contributes only to the documented pairs involving the focus.
 for(const event of relationshipHistory(focus)){
  for(const id of interactionContacts(event,focus))contacts.get(id)?.history.push(event);
 }
 for(const bond of documentedRelationships()){
  if(bond.from===focus)contacts.get(bond.to)?.bonds.push(bond);
  else if(bond.to===focus)contacts.get(bond.from)?.bonds.push(bond);
 }
 const near=[],outer=[];
 let unconnectedCount=0;
 for(const contact of contacts.values()){
  contact.score=contact.history.length+contact.bonds.length*2;
  contact.direct=contact.score>0;
  if(contact.direct)near.push(contact);
  else{
   unconnectedCount++;
   if(relationshipShowUnconnected)outer.push(contact);
  }
 }
 // relationshipPeople is already sorted by revealed name. A stable sort keeps ties in that order.
 near.sort((a,b)=>b.score-a.score);
 const nodes=[];
 const scale=Math.max(.4,relationshipNetworkZoom),boxes=[{x:-84,y:-32,w:168,h:100}];let cursor=Math.max(180,210*scale),ringIndex=0;
 function pack(items){let offset=0;while(offset<items.length){let radius=cursor;const capacity=Math.max(4,Math.floor(2*Math.PI*radius/220)),row=items.slice(offset,offset+capacity);let fitted=null;for(let attempt=0;attempt<150&&!fitted;attempt++){const angleOffset=-Math.PI/2+ringIndex*2.399963229728653,candidate=row.map((p,i)=>{const a=angleOffset+i*2*Math.PI/row.length,x=Math.cos(a)*radius,y=Math.sin(a)*radius;return {...p,radius:radius/scale,dx:x/scale,dy:y/scale,box:{x:x-83,y:y-24,w:166,h:94}};});const placed=[];let overlap=false;for(const p of candidate){const intersects=b=>p.box.x<b.x+b.w&&p.box.x+p.box.w>b.x&&p.box.y<b.y+b.h&&p.box.y+p.box.h>b.y;if(boxes.some(intersects)||placed.some(intersects)){overlap=true;break;}placed.push(p.box);}if(!overlap)fitted=candidate;else radius+=18;}
 if(!fitted)throw Error('Network packing failed');for(const p of fitted){boxes.push(p.box);nodes.push(p);}cursor=radius+Math.max(125,150*scale);offset+=row.length;ringIndex++;}}
 // Three strength bands avoid one mostly empty circle per distinct score.
 const max=Math.max(1,...near.map(p=>p.score)),bands=[near.filter(p=>p.score>=max*.5),near.filter(p=>p.score<max*.5&&p.score>=max*.2),near.filter(p=>p.score<max*.2)];for(const band of bands)if(band.length)pack(band);
 if(relationshipShowUnconnected){cursor+=70;pack(outer);}const extent=Math.max(240,...nodes.map(p=>p.radius));
 return {focus:people.some(p=>p.id===focus)?focus:null,nodes,near,extent,unconnectedCount};
}
function centerRelationshipNetwork(){const view=$('relationshipNetworkViewport');view.scrollLeft=Math.max(0,(relationshipNetworkSize-(view.clientWidth||800))/2);view.scrollTop=Math.max(0,(relationshipNetworkSize-(view.clientHeight||500))/2);}
function renderRelationshipNetwork(){
 return withRenderMemo(drawRelationshipNetwork);
}
function drawRelationshipNetwork(){
 const wrap=$('relationshipNetworkWrap');wrap.hidden=relationshipMode!=='social'||!relationVisible(relationshipFocus);const svg=$('relationshipNetwork');svg.replaceChildren();if(wrap.hidden)return;
 if(!relationshipFocus||!relationshipPeople().some(p=>p.id===identityId(relationshipFocus))){return;}
 const model=relationshipNetworkModel(identityId(relationshipFocus)),view=$("relationshipNetworkViewport"),scale=Math.max(.4,relationshipNetworkZoom),overview=Math.min(1,relationshipNetworkZoom/.4),size=Math.max((view.clientWidth||800)+600,(view.clientWidth||800)/overview,(view.clientHeight||500)/overview,Math.ceil(model.extent*scale*2+150)),center=size/2;relationshipNetworkSize=size*overview;svg.setAttribute('width',relationshipNetworkSize);svg.setAttribute('height',relationshipNetworkSize);svg.setAttribute('viewBox','0 0 '+size+' '+size);$('relationshipNetworkZoom').textContent=Math.round(relationshipNetworkZoom*100)+' %';
 for(const radius of [...new Set(model.nodes.map(p=>p.radius))]){const ring=document.createElementNS(NS,'circle');ring.setAttribute('cx',center);ring.setAttribute('cy',center);ring.setAttribute('r',radius*scale);ring.setAttribute('fill','none');ring.setAttribute('stroke','#2b424c');ring.setAttribute('stroke-dasharray','3 8');ring.setAttribute('pointer-events','none');svg.append(ring);}
 if(!model.focus)return;
 for(const contact of model.near){const pos=model.nodes.find(p=>p.id===contact.id),g=document.createElementNS(NS,'g'),color=contact.history.length&&contact.history.every(e=>e.type==='conflict')?'#ba8492':contact.bonds.some(r=>r.category==='family')?'#d4ad70':'#85a9b3';g.classList.add('network-link');g.setAttribute('opacity',relationshipOther&&relationshipOther!==contact.id?'.15':'1');g.setAttribute('role','button');g.setAttribute('tabindex','0');g.setAttribute('data-network-contact',contact.id);g.setAttribute('aria-label','Ver historial con '+relationName(contact.id));g.innerHTML='<title>'+escapeHtml(relationName(contact.id)+' · '+contact.history.length+' interacciones documentadas')+'</title><path d="M'+center+' '+center+' L'+(center+pos.dx*scale)+' '+(center+pos.dy*scale)+'" stroke="'+color+'" stroke-width="'+Math.min(4,1+contact.score/4)+'" fill="none"/>';
  const action=()=>{relationshipOther=contact.id;renderRelationships();window.dispatchEvent(new Event('vps:enlace'));};g.onclick=action;g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();action();}};svg.append(g);
 }
 function token(id,x,y,isFocus,direct){const p=relationPerson(id),g=document.createElementNS(NS,'g'),color=relationDead(id)?'#ef6464':p.color;g.classList.add('network-person');g.setAttribute('opacity',relationshipOther&&!isFocus&&relationshipOther!==id?'.32':'1');if(isFocus||direct)g.classList.add('network-direct');g.setAttribute('data-network-person',id);g.setAttribute('data-connected',String(direct));g.setAttribute('transform','translate('+x+' '+y+')');g.setAttribute('tabindex','0');g.setAttribute('role','button');g.setAttribute('aria-label','Centrar red en '+relationName(id));g.setAttribute('aria-pressed',String(isFocus));g.innerHTML='<title>'+escapeHtml(relationName(id)+(isFocus?' · Personaje seleccionado':direct?' · Conexión documentada':' · Sin conexión directa documentada'))+'</title><circle r="'+(isFocus?27:18)+'" fill="#10212a" stroke="'+(isFocus?'#fff1c6':color)+'" stroke-width="'+(isFocus?3:1.8)+'"/><text class="network-code" text-anchor="middle" dy="4" font-size="11" fill="'+color+'">'+escapeHtml(markerCode(p))+'</text><text class="network-label" text-anchor="middle" y="'+(isFocus?45:34)+'" fill="#fff1d6" font-size="12" style="paint-order:stroke;stroke:#10212a;stroke-width:5;stroke-linejoin:round">'+networkNameLines(id).map((line,i)=>'<tspan x="0" dy="'+(i?15:0)+'">'+escapeHtml(line)+'</tspan>').join('')+'</text>';
  const front=()=>{if(g.parentNode?.lastElementChild!==g)g.parentNode?.append(g);};g.onmouseenter=front;g.onfocus=front;const action=()=>selectRelationshipPerson(id);g.onclick=action;g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();action();}};svg.append(g);
 }
 for(const p of model.nodes)token(p.id,center+p.dx*scale,center+p.dy*scale,false,p.direct);token(model.focus,center,center,true,true);
 const key=relationshipFocus+'|'+relationshipNetworkZoom+'|'+relationshipShowUnconnected+'|'+JSON.stringify(relationshipFilters);if(key!==relationshipNetworkKey){relationshipNetworkKey=key;centerRelationshipNetwork();}
 $('relationshipNetworkStatus').textContent=model.near.length+' conexiones directas · '+model.unconnectedCount+' sin conexión registrada'+(relationshipShowUnconnected?' en el exterior.':' ocultos.');$('relationshipUnconnected').checked=relationshipShowUnconnected;
}
function zoomRelationshipNetwork(delta){
 const next=Math.max(.1,Math.min(2,relationshipNetworkZoom+delta));
 if(next===relationshipNetworkZoom)return;
 relationshipNetworkZoom=next;
 renderRelationshipNetwork();
}
function initRelationshipNetwork(){
 $('relationshipUnconnected').onchange=e=>{relationshipShowUnconnected=e.target.checked;renderRelationshipNetwork();};$('relationshipClearPair').onclick=()=>{relationshipOther='';renderRelationships();};
 for(const [id,change] of [['relationshipNetworkPlus',.15],['relationshipNetworkMinus',-.15]])$(id).onclick=()=>zoomRelationshipNetwork(change);
 $('relationshipNetworkCenter').onclick=centerRelationshipNetwork;
 bindRelationshipStage($('relationshipNetworkViewport'),'[data-network-person],[data-network-contact]',centerRelationshipNetwork,zoomRelationshipNetwork);
}
function bindRelationshipStage(view,interactive,center,zoom){
 let drag=null;
 view.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest?.(interactive))return;e.preventDefault();drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:view.scrollLeft,top:view.scrollTop};view.setPointerCapture?.(e.pointerId);});
 view.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;view.scrollLeft=drag.left+drag.x-e.clientX;view.scrollTop=drag.top+drag.y-e.clientY;});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(type,()=>{drag=null;});
 view.addEventListener('wheel',e=>{if(!e.deltaY)return;e.preventDefault();zoom(e.deltaY>0?-.1:.1,e);},{passive:false});
 view.addEventListener('keydown',e=>{if(e.target!==view)return;const moves={ArrowLeft:[-80,0],ArrowRight:[80,0],ArrowUp:[0,-80],ArrowDown:[0,80]};if(moves[e.key]){view.scrollLeft+=moves[e.key][0];view.scrollTop+=moves[e.key][1];e.preventDefault();}else if(e.key==='Home'){center();e.preventDefault();}else if(e.key==='+'||e.key==='='){zoom(.1);e.preventDefault();}else if(e.key==='-'){zoom(-.1);e.preventDefault();}});
}

let familyZoom=1,familyBounds=null,familyFrame=null,familyFitMode=true,familyStageKey='',familyEqualContrast=false;
function familyViewportSize(){
 const view=$('familyViewport');
 return {width:view.clientWidth||800,height:view.clientHeight||500};
}
function familyFitScale(){
 const {width,height}=familyViewportSize();
 return Math.min(1,width/familyBounds.width,height/familyBounds.height);
}
function centerFamilyStage(){
 if(!familyFrame)return;
 const view=$('familyViewport'),{width,height}=familyViewportSize();
 view.scrollLeft=Math.max(0,(familyFrame.pixelWidth-width)/2);
 view.scrollTop=Math.max(0,(familyFrame.pixelHeight-height)/2);
}
function applyFamilyCamera(center=false,anchor=null){
 if(!familyBounds)return;
 const view=$('familyViewport'),svg=$('familyChart'),{width,height}=familyViewportSize();
 const {x:px,y:py}=anchor||{x:width/2,y:height/2};
 const old=familyFrame;
 const oldPoint=old&&{x:old.x+((view.scrollLeft||0)+px)/old.scale,y:old.y+((view.scrollTop||0)+py)/old.scale};
 const fit=familyFitScale(),min=Math.min(.15,fit);
 if(familyFitMode)familyZoom=fit;
 const pixelWidth=Math.max(width,Math.ceil(familyBounds.width*familyZoom)),pixelHeight=Math.max(height,Math.ceil(familyBounds.height*familyZoom));
 const w=pixelWidth/familyZoom,h=pixelHeight/familyZoom;
 const x=familyBounds.x-(w-familyBounds.width)/2,y=familyBounds.y-(h-familyBounds.height)/2;
 familyFrame={x,y,scale:familyZoom,pixelWidth,pixelHeight};
 svg.setAttribute('viewBox',[x,y,w,h].join(' '));
 svg.setAttribute('width',pixelWidth);svg.setAttribute('height',pixelHeight);
 $('familyZoom').textContent=Math.round(familyZoom*100)+' %';
 $('familyMinus').disabled=familyZoom<=min;$('familyPlus').disabled=familyZoom>=2;
 if(center||!oldPoint){centerFamilyStage();return;}
 view.scrollLeft=Math.max(0,(oldPoint.x-x)*familyZoom-px);
 view.scrollTop=Math.max(0,(oldPoint.y-y)*familyZoom-py);
}
function updateFamilyCamera(bounds,key){
 const center=key!==familyStageKey;
 familyBounds=bounds;
 if(center){familyStageKey=key;familyFitMode=true;}
 applyFamilyCamera(center||familyFitMode);
}
function zoomFamilyStage(delta,event){
 if(!familyBounds)return;
 const next=Math.max(Math.min(.15,familyFitScale()),Math.min(2,familyZoom*Math.pow(2,delta*2)));
 if(next===familyZoom)return;
 const box=Number.isFinite(event?.clientX)&&$('familyViewport').getBoundingClientRect();
 familyFitMode=false;familyZoom=next;
 applyFamilyCamera(false,box?{x:event.clientX-box.left,y:event.clientY-box.top}:null);
}
function initFamilyStage(){
 $('familyPlus').onclick=()=>zoomFamilyStage(.15);
 $('familyMinus').onclick=()=>zoomFamilyStage(-.15);
 $('familyCenter').onclick=centerFamilyStage;
 $('familyFit').onclick=()=>{familyFitMode=true;applyFamilyCamera(true);};
 $('familyEqualContrast').onchange=e=>{familyEqualContrast=e.target.checked;withRenderMemo(()=>renderCurrentFamily());};
 window.addEventListener?.('resize',()=>{if(atlasView==='relationships'&&relationshipMode==='family')applyFamilyCamera(familyFitMode);});
 bindRelationshipStage($('familyViewport'),'[data-person-id],[data-relationship-id],[data-family-child]',centerFamilyStage,zoomFamilyStage);
}
