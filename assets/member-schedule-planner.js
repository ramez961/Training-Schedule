'use strict';

window.formBuildSkipPlanner=(template,groups)=>{
 const densityTarget=template.filter(n=>n!==null).length;
 let gap=0,maxGap=0;
 for(const n of [...template,...template]){
  gap=n===null?gap+1:0;
  maxGap=Math.max(gap,maxGap);
 }
 const restLimit=Math.max(2,maxGap);
 const fromKey=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,12)};
 const key=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 const add=(s,n)=>{const d=fromKey(s);d.setDate(d.getDate()+n);return key(d)};
 const weekday=s=>(fromKey(s).getDay()+6)%7;
 const normal=s=>template[weekday(s)];
 const group=n=>groups[n];
 function seed(start,assignment){
  let up=8,low=8,streak=0,off=0,mask=0;
  for(let ago=1;ago<=8;ago++){
   const n=assignment(add(start,-ago));
   if(n!==null&&n!==undefined){if(ago<=6)mask|=1<<(ago-1);if(group(n)==='upper'&&up===8)up=ago;if(group(n)==='lower'&&low===8)low=ago;}
   if(ago===streak+1&&n!==null&&n!==undefined&&off===0)streak++;
   if(ago===off+1&&(n===null||n===undefined)&&streak===0)off++;
  }
  return {up:Math.min(up,3),low:Math.min(low,3),streak,off:Math.min(off,restLimit),mask};
 }
 function plan(start,next,assignment,blocked=[]){
  const forbidden=new Set(blocked),initial=seed(start,assignment);
  let frontier=[{...initial,next,cost:0,path:[]}],best;
  const bits=n=>{let count=0;while(n){count+=n&1;n>>=1}return count};
  const density=(mask,training)=>{const count=bits(mask)+(training?1:0);return Math.max(0,densityTarget-1-count)**2*20+Math.max(0,count-densityTarget)**2*20};
  for(let day=0;day<64;day++){
   const date=add(start,day),goal=frontier.filter(s=>day>0&&normal(date)===0&&s.next===0&&s.off>=1&&(group(0)==='upper'?s.up:s.low)>=2&&!forbidden.has(date)).sort((a,b)=>a.cost-b.cost)[0];
   if(goal){const score=goal.cost+day*0.15;if(!best||score<best.score)best={state:goal,score,restored:date};}
   const candidates=new Map();
   function keep(s){const id=[s.next,s.up,s.low,s.streak,s.off,s.mask].join(',');const prev=candidates.get(id);if(!prev||s.cost<prev.cost)candidates.set(id,s)}
   for(const s of frontier){
    const forced=forbidden.has(date);
    if(forced||s.off<restLimit)keep({next:s.next,up:Math.min(3,s.up+1),low:Math.min(3,s.low+1),streak:0,off:Math.min(restLimit,s.off+1),mask:(s.mask<<1)&63,cost:s.cost+density(s.mask,false)+(normal(date)===null?0:0.05)+(s.off?0.1:0),path:[...s.path,null]});
    const upper=group(s.next)==='upper',gap=upper?s.up:s.low;
    if(!forced&&gap>=2&&s.streak<3)keep({next:(s.next+1)%groups.length,up:upper?1:Math.min(3,s.up+1),low:upper?Math.min(3,s.low+1):1,streak:s.streak+1,off:0,mask:((s.mask<<1)|1)&63,cost:s.cost+density(s.mask,true)+(normal(date)===s.next?0:0.1),path:[...s.path,s.next]});
   }
   frontier=[...candidates.values()];if(!frontier.length)break;
  }
  if(best){const changes={};best.state.path.forEach((n,i)=>changes[add(start,i)]=n);return {changes,restored:best.restored};}
  throw Error('Unable to arrange the upcoming schedule. Your current plan has not changed.');
 }
 return {template,fromKey,key,add,weekday,normal,group,plan};
};
