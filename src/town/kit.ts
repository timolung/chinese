// @ts-nocheck
// Draws a building as SVG text: build(kind, x, y of its base, stage 0 to 4). Taken over
// from the sketch as it is; to be split up and typed before this goes live.

const n=v=>+v.toFixed(1);
export const A=(d,f,o='')=>`<path d="${d}" fill="var(--${f})" ${o}/>`;
const R=(x,y,w,h,f,o='')=>`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="var(--${f})" ${o}/>`;
export const L=(d,c,w=1.4)=>`<path d="${d}" fill="none" stroke="var(--${c})" stroke-width="${w}" stroke-linecap="round"/>`;
const C=(x,y,r,f,o='')=>`<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="var(--${f})" ${o}/>`;
const roof=(x,e,w,h,c='roof',c2='tile')=>{const l=x-w/2-10,r=x+w/2+10,a=x-w*.31,b=x+w*.31,t=e-h;let s=A(`M${l} ${e-7}Q${l+7} ${e+1} ${l+18} ${e+1}H${r-18}Q${r-7} ${e+1} ${r} ${e-7}Q${b+9} ${e-h*.4} ${b} ${t}H${a}Q${a-9} ${e-h*.4} ${l} ${e-7}Z`,c);
const k=Math.max(5,Math.round(w/11));for(let i=0;i<=k;i++){const q=i/k*2-1;s+=L(`M${n(x+q*w*.29)} ${t+3}Q${n(x+q*w*.34)} ${n(e-h*.35)} ${n(x+q*w*.47)} ${e-1}`,c2,.9)}
s+=`<path d="M${x+w*.08} ${t}H${b}Q${b+9} ${e-h*.4} ${r} ${e-7}Q${r-7} ${e+1} ${r-18} ${e+1}H${x+w*.14}Z" opacity=".17"/>`;
return s+(c==='thatch'?A(`M${a-2} ${t+3}Q${x} ${t-7} ${b+2} ${t+3}z`,c):A(`M${a-6} ${t-5}Q${a-1} ${t-1} ${a+5} ${t-1}H${b-5}Q${b+1} ${t-1} ${b+6} ${t-5}L${b+3} ${t+3}H${a-3}Z`,c==='gilt'?c2:'ridge'))};
const wind=(x,y,on,w=11,h=12)=>R(x-w/2,y,w,h,on?'lit':'win')+L(`M${x} ${y}v${h}M${x-w/2} ${y+h/2}h${w}`,'trim',.9)+`<rect x="${x-w/2}" y="${y}" width="${w}" height="${h}" fill="none" stroke="var(--trim)" stroke-width="1.4"/>`;
const wall=(x,b,w,h,s,o)=>{const y=b-h;let g=R(x-w/2,y,w,h,'wall')+`<rect x="${n(x+w*.16)}" y="${y}" width="${n(w*.34)}" height="${h}" opacity=".09"/>`+(s>2?`<rect x="${x-w/2}" y="${y}" width="${w}" height="5" opacity=".2"/>`:'');
const posts=o.posts||2;for(let i=0;i<posts;i++)g+=R(x-w/2+i*(w-2.6)/(posts-1),y,2.6,h,'trim');
if(h>14)for(const q of o.win||[])g+=wind(n(x+q*w),n(y+(h-12)/2-1),s>3);else if(h>10)g+=R(x-w*.3,y+4,w*.6,h-8,s>3?'lit':'win');
if(o.door==='moon')g+=C(x,b-13,11,'stone')+C(x,b-13,8.5,s>3?'lit':'win');else if(o.door)g+=R(x-7,b-20,14,20,s>3?'lit':'win')+L(`M${x} ${b-20}v20`,'trim',1.2)+`<rect x="${x-7}" y="${b-20}" width="14" height="20" fill="none" stroke="var(--trim)" stroke-width="1.6"/>`;return g};
const K={house:{t:[[78,32,20]],o:{door:1,win:[-.32,.32]},gab:1},tea:{t:[[84,27,12],[58,20,17]],o:{door:1,win:[-.33,.33]},x:(x,b)=>L(`M${x-52} ${b}V${b-46}`,'trim',2)+R(x-66,b-45,14,24,'cloth')+`<text x="${x-59}" y="${b-28}" font-size="11" text-anchor="middle" style="fill:var(--cloth2)">茶</text>`},
shop:{t:[[84,34,18]],o:{door:1,win:[-.33,.33]},x:(x,b)=>{let s='';for(let i=0;i<8;i++)s+=A(`M${x-42+i*10.5} ${b-27}h10.5l1 9q-5.7 4 -11.5 0z`,i%2?'cloth2':'cloth');return s}},
school:{t:[[98,31,21]],o:{door:'moon',win:[-.34,.34]},gab:1},tower:{t:[[56,20,9],[46,17,9],[37,15,8],[28,13,14]],o:{win:[-.26,.26]},x:(x,b)=>L(`M${x} ${b-101}v-13`,'ridge',2)+C(x,b-114,2.6,'cloth')},
workshop:{t:[[64,31,19]],o:{door:1,win:[-.32,.32]},x:(x,b)=>R(x+32,b-19,20,19,'wall')+A(`M${x+28} ${b-25}L${x+58} ${b-16}v4L${x+28} ${b-20}Z`,'roof')+`<g fill="none" stroke="var(--trim)" stroke-width="2"><circle cx="${x-41}" cy="${b-15}" r="14"/><path d="M${x-55} ${b-15}h28M${x-41} ${b-29}v28M${x-51} ${b-25}l20 20M${x-31} ${b-25}l-20 20"/></g>`},
temple:{t:[[98,29,14],[66,13,21]],o:{door:1,win:[-.27,.27],posts:6},x:(x,b)=>R(x-20,b-3,40,4,'stone')+R(x-25,b,50,4,'stone')},market:{},stage:{},gate:{},
hut:{t:[[56,23,25]],c:['thatch','thatch2'],o:{door:1,win:[.31]},x:(x,b)=>L(`M${x-56} ${b}v-13M${x-46} ${b}v-13M${x-60} ${b-9}h22M${x-60} ${b-4}h22`,'trim',2)},
mansion:{t:[[84,29,14],[62,21,20]],o:{door:1,win:[-.33,.33],posts:4},x:(x,b)=>[-1,1].map(z=>R(x+z*46-16,b-15,32,15,'wall')+R(x+z*46-18,b-18,36,4,'ridge')+C(x+z*46,b-7,4,'win')).join('')},
palace:{t:[[108,29,14],[80,15,25]],c:['gilt','gilt2'],o:{door:1,win:[-.38,-.2,.2,.38],posts:8},x:(x,b)=>R(x-62,b-3,124,5,'stone')+R(x-68,b+2,136,5,'stone')+R(x-14,b-3,28,10,'wall')}};
export const widthOf=k=>K[k].t?K[k].t[0][0]:86;
export const KIND={hut:['小屋','Hut'],house:['房子','House'],workshop:['磨坊','Mill'],market:['市场','Market'],shop:['商店','Shop'],tea:['茶馆','Tea house'],school:['学校','School'],stage:['戏台','Opera stage'],gate:['牌坊','Gate'],temple:['寺庙','Temple'],tower:['塔','Pagoda'],mansion:['大宅','Mansion'],palace:['宫殿','Palace']};
export const ROW={west:['gate','hut','house','workshop','hut','market','shop','hut','house','temple'],water:['gate','house','tea','shop','school','market','stage','workshop','tea','tower'],north:['gate','mansion','shop','tea','tower','school','mansion','stage','temple','palace']};
const lamp=(x,y)=>L(`M${x} ${y-8}v4`,'trim',1)+C(x,y,11,'glow')+`<ellipse cx="${x}" cy="${y}" rx="5" ry="5.6" fill="var(--lan)"/>`+R(x-2.5,y-6.6,5,1.8,'lit')+R(x-2.5,y+4.8,5,1.8,'lit')+L(`M${x} ${y+7}v4`,'lan',1);
export function build(k,x,b,s,lan=false){const d=K[k],w=d.t?d.t[0][0]:86;
if(!s)return `<rect x="${x-w/2}" y="${b-22}" width="${w}" height="26" rx="9" fill="var(--field)" stroke="var(--stone)" stroke-width="1.6" stroke-dasharray="5 5"/>`;
let g=A(`M${x-w/2} ${b}h${w+4}l16 9h${-w}z`,'cast');if(s>3)g+=`<ellipse cx="${x}" cy="${b-16}" rx="${w*.85}" ry="46" fill="url(#town-glow)"/>`;
if(k==='stage'){g+=R(x-43,b-12,86,12,'stone')+R(x-43,b-14,86,3,s>1?'trim':'stone');if(s>1){if(s>2)g+=R(x-37,b-48,74,34,s>3?'lit':'win')+R(x-24,b-42,48,28,s>3?'lan':'trim','opacity=".75"');for(const q of[-38,-14,12,36])g+=R(x+q,b-49,3,36,'trim');g+=s>2?roof(x,b-48,80,24):L(`M${x-38} ${b-49}h77`,'trim',2.5)}}
else if(k==='market'){g+=R(x-w/2-3,b-4,w+6,4,'stone');if(s>1)for(const q of [-23,23]){g+=R(x+q-19,b-34,2.4,32,'trim')+R(x+q+17,b-34,2.4,32,'trim')+R(x+q-19,b-15,38,11,'trim');if(s>2){for(let i=0;i<5;i++)g+=A(`M${x+q-17+i*7} ${b-46}h7l${(i-1.5)*1.2} 14q-3.8 4 -8 0z`,(i+(q>0))%2?'cloth2':'cloth')}
if(s>3)for(let i=0;i<5;i++)g+=C(x+q-13+i*6.5,b-18,3.6,['lit','lan','tree2'][i%3])}}
else if(k==='gate'){g+=s<2?[-42,-17,17,42].map(q=>R(x+q-6,b-8,12,8,'stone')).join(''):[-42,-17,17,42].map(q=>R(x+q-3.2,b-(Math.abs(q)<20?56:42),6.4,Math.abs(q)<20?56:42,'trim')+R(x+q-6,b-8,12,8,'stone')).join('')+R(x-44,b-38,88,5,'trim')+R(x-20,b-52,40,5,'trim');
if(s>2)g+=R(x-14,b-47,28,9,s>3?'lit':'win')+roof(x-33,b-41,22,10)+roof(x+33,b-41,22,10)+roof(x,b-55,42,14)}
else if(s<2){g+=R(x-w/2-5,b-8,w+10,8,'stone');for(let i=1;i<6;i++)g+=L(`M${n(x-w/2-5+i*(w+10)/6)} ${b-8}v8`,'ground',1);g+=L(`M${x-w/2-9} ${b}v-17M${x+w/2+9} ${b}v-17M${x-w/2-9} ${b-14}h${w+18}`,'trim',1.4)+R(x-8,b-14,16,6,'cloth')+R(x-4,b-20,10,6,'cloth')}
else{let y=b,q=[];for(const[tw,h,rh]of d.t){q.push([tw,h,rh,y]);y=s>2?y-h-rh+4:y-h}
for(let i=q.length-1;i>=0;i--){const[tw,h,rh,yy]=q[i];g+=wall(x,yy,tw,h,s,i?{win:d.t.length>2?[]:[-.25,.25],posts:d.o.posts?4:2}:d.o);if(s>2)g+=roof(x,yy-h+1,tw,rh,...(d.c||[]))}
g+=R(x-w/2-4,b-4,w+8,4,'stone');
if(s>2&&d.gab){const h=d.t[0][1];g+='<g class="town-gable">';for(const z of[-1,1])for(const[o,up]of[[2,6],[-7,15]]){const c=x+z*(w/2+o);g+=R(c-4.5,b-h-up,9,h+up-4-(o<0?h-4:0),'wall')+R(c-7,b-h-up-3,14,4,'ridge')}g+='</g>'}
if(s===2)g+=L(`M${x-w/2-7} ${b}V${y-8}M${x+w/2+7} ${b}V${y-8}M${x-w/2-11} ${b-16}h${w+22}M${x-w/2-11} ${y+3}h${w+22}M${x-w/2-7} ${b}L${x-w/2+9} ${b-16}`,'cloth',1.8);if(s>2&&d.x)g+=d.x(x,b)}
if(s>3&&lan){const h=d.t?d.t[0][1]:36,o=w/2+5;g+=lamp(x-o,b-h+12)+lamp(x+o,b-h+12)}
return g}
export const tree=(x,y,k)=>k===2?[0,7,13].map((q,i)=>L(`M${x+q} ${y}q${i-1} -20 ${i*2-2} -${36+i*5}`,'tree',2.2)+A(`M${x+q} ${y-26}q-12 -2 -14 5q9 1 14 -5q10 -5 13 1q-7 5 -13 -1M${x+q+i-1} ${y-37}q-9 -6 -13 0q7 4 13 0q9 -7 14 -2q-7 6 -14 2`,'tree2')).join(''):R(x-2,y-14,4,14,'trim')+(k?A(`M${x-15} ${y-10}Q${x} ${y-14} ${x} ${y-46}Q${x} ${y-14} ${x+15} ${y-10}Z`,'tree')+A(`M${x-10} ${y-24}Q${x} ${y-28} ${x} ${y-50}Q${x} ${y-28} ${x+10} ${y-24}Z`,'tree2'):C(x,y-23,13,'tree')+C(x-5,y-28,9,'tree2'));
