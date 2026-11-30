'use strict';
// Independent routes avoid cards and prefer to stay clear of shared lines.
function familyRoutes(positions, edges, width, height, branches=[]) {
 const cell=20,cols=Math.ceil(width/cell)+1,rows=Math.ceil(height/cell)+1;
 const cards=[...positions].map(([id,p])=>({id,x:p.x-80,y:p.y-42,right:p.x+80,bottom:p.y+62})),blocked=new Set(),used=new Map();
 const key=(x,y)=>y*cols+x;
 for(const r of cards)for(let y=Math.max(0,Math.ceil(r.y/cell));y<=Math.floor(r.bottom/cell);y++)for(let x=Math.max(0,Math.ceil(r.x/cell));x<=Math.floor(r.right/cell);x++)blocked.add(key(x,y));
 const ordered=edges.slice().sort((a,b)=>a.id.localeCompare(b.id)),ports=new Map(),reservedPorts=new Set();
 function reserve(points){
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],xa=Math.round(a.x/cell),xb=Math.round(b.x/cell),ya=Math.round(a.y/cell),yb=Math.round(b.y/cell);
   for(let x=Math.min(xa,xb);x<=Math.max(xa,xb);x++)
    for(let y=Math.min(ya,yb);y<=Math.max(ya,yb);y++){
     const k=key(x,y);
     used.set(k,(used.get(k)||0)+1);
    }
  }
 }
 for(const branch of branches){
  for(const path of branch.paths)reserve(path);
  for(const child of branch.children){
   reserve(child.points);
   reservedPorts.add(child.id+'|top');
   for(const r of child.records)reservedPorts.add(r.from+'|bottom');
  }
 }
 function side(id,r){const a=positions.get(id),b=positions.get(r.from===id?r.to:r.from);return r.kind==='parent'||a.y!==b.y?(b.y>=a.y?'bottom':'top'):(b.x>a.x?'right':'left');}
 for(const r of ordered)for(const id of [r.from,r.to]){const group=id+'|'+side(id,r);if(!ports.has(group))ports.set(group,[]);ports.get(group).push(r);}
 function port(id,r){const a=positions.get(id),s=side(id,r),group=ports.get(id+'|'+s);group.sort((l,r)=>{const a=positions.get(l.from===id?l.to:l.from),b=positions.get(r.from===id?r.to:r.from);return a.x-b.x||a.y-b.y||l.id.localeCompare(r.id);});
  const i=group.indexOf(r);
  const sharedPort=reservedPorts.has(id+'|'+s);
  let offset=(i-(group.length-1)/2)*Math.min(18,(sharedPort?84:100)/Math.max(1,group.length-1));
  if(sharedPort)offset+=offset<0?-10:10;
  const p=s==='bottom'?{x:a.x+offset,y:a.y+50}:s==='top'?{x:a.x+offset,y:a.y-30}:s==='left'?{x:a.x-68,y:a.y+10+offset/3}:{x:a.x+68,y:a.y+10+offset/3};
  const outer={x:p.x+(s==='left'?-40:s==='right'?40:0),y:p.y+(s==='top'?-40:s==='bottom'?40:0)};return {p,side:s,x:Math.round(outer.x/cell),y:Math.round(outer.y/cell)};
 }
 function search(a,b){const heap=[],best=new Map(),previous=new Map(),start=key(a.x,a.y)*5+4;
  function push(v){heap.push(v);let i=heap.length-1;while(i){const p=(i-1)>>1;if(heap[p].f<=v.f)break;heap[i]=heap[p];i=p;}heap[i]=v;}
  function pop(){const first=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1].f<heap[j].f)j++;if(heap[j].f>=last.f)break;heap[i]=heap[j];i=j;}heap[i]=last;}return first;}
  best.set(start,0);push({x:a.x,y:a.y,dir:4,g:0,f:0,state:start});let end;
  while(heap.length){const n=pop();if(n.g!==best.get(n.state))continue;if(n.x===b.x&&n.y===b.y){end=n.state;break;}
   for(const [dir,[dx,dy]] of [[1,0],[0,1],[-1,0],[0,-1]].entries()){const x=n.x+dx,y=n.y+dy,k=key(x,y);if(x<1||y<1||x>=cols-1||y>=rows-1||blocked.has(k))continue;
    const state=k*5+dir,g=n.g+1+(n.dir!==4&&n.dir!==dir ? 3 : 0)+(used.get(k)||0)*8;if(g>=(best.get(state)??Infinity))continue;best.set(state,g);previous.set(state,n.state);push({x,y,dir,g,state,f:g+Math.abs(x-b.x)+Math.abs(y-b.y)});
   }
  }
  if(end===undefined)throw new Error('No hay ruta libre para un vínculo familiar');const path=[];
  for(let state=end;state!==undefined;state=previous.get(state)){const k=Math.floor(state/5),x=k%cols,y=Math.floor(k/cols);path.push({x:x*cell,y:y*cell});used.set(k,(used.get(k)||0)+1);}return path.reverse();
 }
 function lead(port,grid,reverse){const bend=port.side==='top'||port.side==='bottom'?{x:port.p.x,y:grid.y}:{x:grid.x,y:port.p.y},points=[port.p,bend,grid];return reverse?points.reverse():points;}
 function straight(a,b,r){
  if(a.p.x!==b.p.x&&a.p.y!==b.p.y)return false;
  const x1=Math.min(a.p.x,b.p.x),x2=Math.max(a.p.x,b.p.x),y1=Math.min(a.p.y,b.p.y),y2=Math.max(a.p.y,b.p.y);
  if(cards.some(c=>c.id!==r.from&&c.id!==r.to&&x1<c.right&&x2>c.x&&y1<c.bottom&&y2>c.y))return false;
  for(let x=Math.round(x1/cell);x<=Math.round(x2/cell);x++)
   for(let y=Math.round(y1/cell);y<=Math.round(y2/cell);y++)if(used.has(key(x,y)))return false;
  return true;
 }
 return ordered.map(r=>{
  const a=port(r.from,r),b=port(r.to,r),simple=[];
  let points;
  if(straight(a,b,r)){points=[a.p,b.p];reserve(points);}
  else{
   const grid=search(a,b);
   points=[...lead(a,grid[0],false),...grid.slice(1,-1),...lead(b,grid.at(-1),true)];
  }
  for(const p of points){if(simple.length&&p.x===simple.at(-1).x&&p.y===simple.at(-1).y)continue;while(simple.length>1){const q=simple.at(-1),s=simple.at(-2);if(!((s.x===q.x&&q.x===p.x)||(s.y===q.y&&q.y===p.y)))break;simple.pop();}simple.push(p);}
  return {record:r,points:simple,d:simple.map((p,i)=>(i?'L':'M')+p.x+' '+p.y).join(' '),a:a.p,b:b.p};
 });
}



// Share a branch only when two confirmed parents and their children occupy consecutive rows.
function familyBranches(positions,edges){
 const parentsByChild=new Map(),rows=new Map(),groups=new Map();
 for(const edge of edges){
  if(edge.kind!=='parent')continue;
  if(!parentsByChild.has(edge.to))parentsByChild.set(edge.to,[]);
  parentsByChild.get(edge.to).push(edge);
 }
 for(const p of positions.values()){
  if(!rows.has(p.y))rows.set(p.y,[]);
  rows.get(p.y).push(p.x);
 }
 for(const row of rows.values())row.sort((a,b)=>a-b);
 const rowYs=[...rows.keys()].sort((a,b)=>a-b);
 for(const [id,records] of parentsByChild){
  if(records.length!==2||records.some(r=>r.status!=='confirmed'||r.certainty!=='stated'||r.state!=='known'))continue;
  const sorted=records.slice().sort((a,b)=>positions.get(a.from).x-positions.get(b.from).x);
  const [left,right]=sorted.map(r=>positions.get(r.from)),child=positions.get(id);
  if(left.y!==right.y||rowYs[rowYs.indexOf(left.y)+1]!==child.y)continue;
  const row=rows.get(left.y);
  if(row.indexOf(right.x)-row.indexOf(left.x)!==1)continue;
  const key=sorted.map(r=>r.from).join('|');
  if(!groups.has(key))groups.set(key,{left,right,childY:child.y,children:[]});
  groups.get(key).children.push({id,x:child.x,records:sorted});
 }
 const branches=[];
 for(const group of groups.values()){
  const {left,right,childY,children}=group;
  if(children.length<2)continue;
  children.sort((a,b)=>a.x-b.x);
  const childRow=rows.get(childY);
  if(childRow.indexOf(children.at(-1).x)-childRow.indexOf(children[0].x)!==children.length-1)continue;
  const minX=Math.min(left.x,children[0].x),maxX=Math.max(right.x,children.at(-1).x);
  if(branches.some(branch=>branch.parentY===left.y&&minX<branch.maxX&&maxX>branch.minX))continue;
  const start=left.y+50,end=childY-30,space=end-start,center=(left.x+right.x)/2;
  const join=start+Math.round(space*.27),fork=start+Math.round(space*.60);
  const point=(x,y)=>({x,y});
  const paths=[
   [point(left.x,start),point(left.x,join),point(right.x,join),point(right.x,start)],
   [point(center,join),point(center,fork)],
   [point(Math.min(center,children[0].x),fork),point(Math.max(center,children.at(-1).x),fork)],
  ];
  for(const child of children)child.points=[point(child.x,fork),point(child.x,end)];
  branches.push({parentY:left.y,minX,maxX,paths,join:point(center,join),fork:point(center,fork),children});
 }
 return branches;
}
