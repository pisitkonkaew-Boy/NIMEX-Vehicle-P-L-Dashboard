'use strict';
/* ---------- หน้า "สรุป YTD" (เฉพาะผู้ดูแล) ----------
   ใช้ตัวแปรและสูตรเดิมของ app.js (applyFilters, kpiCalc, dcAgg, zoneAgg, vehAgg, costOf) ไม่คำนวณผลสุทธิใหม่
   ช่วง YTD = ม.ค. ของปีเดียวกับเดือนที่เลือก ถึงเดือนที่เลือก · ตัวกรองภาค/DC/ประเภทรถ/สถานะรายได้/ทะเบียน ใช้ตามด้านบน
   ผลปีก่อน (ยอดรวมทั้งบริษัท) นำเข้าครั้งเดียวจากไฟล์ Excel แล้วเก็บในแท็บ Settings ของ Google Sheet ชื่อ ytdBase
   (ไม่ฝังตัวเลขใน repo เพราะ repo เป็นสาธารณะ) · เทียบเป็นค่าเฉลี่ยต่อเดือนและสัดส่วน เพราะจำนวนเดือนไม่เท่ากัน */
const YCAT=[['fuel','ค่าน้ำมัน'],['driver','ค่าจ้างคนขับ'],['repair','ค่าซ่อมแซม'],['installment','ค่างวดรถ']];
const YB=(()=>{const b=SETTINGS.ytdBase;return b&&b.n>0&&Number.isFinite(+b.revenue)?b:null})();
const YS={dim:'dc',imp:null,msg:''};
const yEnd=()=>S.m==='ALL'||!months.includes(S.m)?lastM:S.m;
const yYear=()=>yEnd().slice(0,4);
const yInRange=(r,end)=>r.date>=end.slice(0,4)+'-01'&&r.date<=end;
/* rows of the YTD range with every other filter; o overrides filters (e.g. {dc:''}) */
function yRows(o={}){const end=yEnd();return applyFilters({mode:'month',m:'ALL',...o}).filter(r=>yInRange(r,end))}
const yMonths=()=>{const end=yEnd();return months.filter(m=>m>=end.slice(0,4)+'-01'&&m<=end)};
const thY=y=>String(+y+543);
const yLabel=()=>{const ms=yMonths();return ms.length?`${thMonthNames[+ms[0].slice(5)]}–${thMonthLabel(yEnd())}`:thMonthLabel(yEnd())};
const yFiltered=()=>!!(S.zone||S.dc||S.type||S.rev||(S.plate||'').trim());
/* base applies to the year right after it, and only to company-wide figures */
const yBaseOn=()=>!!YB&&+YB.y===+yYear()-1&&!yFiltered();
const yBaseLabel=()=>YB?`${thMonthNames[+YB.from.slice(5)]}–${thMonthNames[+YB.to.slice(5)]} ${thY(YB.y)}`:'';
const pctOf=(a,b)=>b>0?a/b*100:NaN;
const chgPct=(c,p)=>Number.isFinite(c)&&Number.isFinite(p)&&p!==0?(c-p)/Math.abs(p)*100:NaN;
const yArw=d=>d>0?'▲':d<0?'▼':'=';
/* everything the page, LINE text and exports need, from one place */
function ytdModel(){const rows=yRows(),ms=yMonths(),n=ms.length||1,o=kpiCalc(rows),vm=rows.length,end=yEnd(),mEnd=+end.slice(5);
 const cat=YCAT.map(([k,l])=>({k,l,v:o[k],pc:pctOf(o[k],o.totalCost),pr:pctOf(o[k],o.revenue),pm:o[k]/n,pv:vm?o[k]/vm:NaN,pt:o.totalTrips?o[k]/o.totalTrips:NaN}));
 const tot={k:'cost',l:'ค่าใช้จ่ายรวม',v:o.totalCost,pc:100,pr:pctOf(o.totalCost,o.revenue),pm:o.totalCost/n,pv:vm?o.totalCost/vm:NaN,pt:o.totalTrips?o.totalCost/o.totalTrips:NaN};
 const base=yBaseOn()?(()=>{const b=YB,bc=b.fuel+b.driver+b.repair+b.installment,g=k=>k==='cost'?bc:+b[k];return{b,cost:bc,pm:k=>g(k)/b.n,pr:k=>pctOf(g(k),b.revenue),pv:k=>b.vm?g(k)/b.vm:NaN,margin:pctOf(b.net,b.revenue),veh:b.vm/b.n}})():null;
 const per=ms.map(m=>{const R=rows.filter(r=>r.date===m),x={m,revenue:0,net:0,cost:0,n:R.length};YCAT.forEach(([k])=>x[k]=R.reduce((s,r)=>s+r[k],0));x.revenue=R.reduce((s,r)=>s+r.revenue,0);x.net=R.reduce((s,r)=>s+r.net,0);x.cost=R.reduce((s,r)=>s+costOf(r),0);return x});
 const last3=per.slice(-3),l3=k=>last3.length?last3.reduce((s,x)=>s+x[k],0)/last3.length:NaN,left=Math.max(0,12-ms.length);
 const fc=[['revenue','รายได้',1],...YCAT.map(([k,l])=>[k,l,0]),['cost','ค่าใช้จ่ายรวม',0],['net','ผลสุทธิ',1]].map(([k,l,hi])=>{const y=k==='cost'?o.totalCost:o[k];return{k,l,hi,y,avg:y/n,fa:y/n*12,f3:y+l3(k)*left}});
 const norevR=rows.filter(r=>r.hasRevenue==='ไม่มีรายได้'&&costOf(r)>0),nr={};norevR.forEach(r=>{const k=vk(r),x=nr[k]=nr[k]||{key:k,plate:r.plate,dcName:r.dcName,vtype:r.vtype,cost:0,count:0,installment:0,driver:0,fuel:0,repair:0};x.cost+=costOf(r);x.count++;YCAT.forEach(([c])=>x[c]+=r[c])});
 const norev=Object.values(nr).sort((a,b)=>b.cost-a.cost),norevSum=norev.reduce((s,x)=>s+x.cost,0),norevCat=YCAT.map(([k,l])=>({k,l,v:norevR.reduce((s,r)=>s+r[k],0)}));
 const rp={};rows.forEach(r=>{const k=vk(r),x=rp[k]=rp[k]||{key:k,plate:r.plate,dcName:r.dcName,vtype:r.vtype,repair:0,revenue:0,months:new Set()};x.repair+=r.repair;x.revenue+=r.revenue;x.months.add(r.date);x.dcName=r.dcName});
 const repTop=Object.values(rp).filter(x=>x.repair>0).sort((a,b)=>b.repair-a.repair).slice(0,10).map(x=>({...x,mc:x.months.size,pr:pctOf(x.repair,x.revenue)}));
 const lossTop=vehAgg(rows).filter(x=>x.net<0).sort((a,b)=>a.net-b.net).slice(0,10);
 return{rows,ms,n,o,vm,end,mEnd,cat,tot,base,per,fc,left,norev,norevSum,norevCat,norevN:norevR.length,repTop,lossTop}}
/* same month(s) of the previous year: needs the monthly rows of ytdBase, company-wide only */
const YQ=[['revenue','รายได้','b',1],['fuel','ค่าน้ำมัน','b',0],['driver','ค่าจ้างคนขับ','b',0],['repair','ค่าซ่อมแซม','b',0],['installment','ค่างวดรถ','b',0],['cost','ค่าใช้จ่ายรวม','b',0],['net','ผลสุทธิ','n',1],['margin','อัตรากำไร','p',1],['costpr','ค่าใช้จ่ายต่อรายได้','p',0],['vm','รถ (คัน)','c',null],['cpv','ค่าใช้จ่ายต่อคัน','b',0]];
function yqVals(a){const o={revenue:0,fuel:0,driver:0,repair:0,installment:0,net:0,vm:0};a.forEach(x=>Object.keys(o).forEach(k=>o[k]+=+x[k]||0));o.cost=o.fuel+o.driver+o.repair+o.installment;o.margin=pctOf(o.net,o.revenue);o.costpr=pctOf(o.cost,o.revenue);o.cpv=o.vm?o.cost/o.vm:NaN;return o}
const yqHas=()=>yBaseOn()&&Array.isArray(YB.months)&&YB.months.length>0;
function yqModel(M){if(!yqHas())return null;const shift=m=>(+m.slice(0,4)-1)+m.slice(4),bm={};YB.months.forEach(x=>bm[x.m]=x);const cm={};M.per.forEach(x=>cm[x.m]={...x,vm:x.n});
 const pairs=M.ms.filter(m=>bm[shift(m)]).map(m=>({m,c:cm[m],p:bm[shift(m)]}));
 /* the single month to compare is picked on the page (any month of this year that the previous year also has); default = the YTD end month */
 const avail=months.filter(m=>m.slice(0,4)===yYear()&&bm[shift(m)]),sel=avail.includes(YS.qmo)?YS.qmo:avail.includes(M.end)?M.end:avail.filter(m=>m<=M.end).pop()||avail[avail.length-1]||null;
 const selRows=sel?applyFilters({mode:'month',m:sel}):[],selC=sel?(()=>{const x={vm:selRows.length,revenue:0,net:0};YCAT.forEach(([k])=>x[k]=selRows.reduce((a,r)=>a+r[k],0));x.revenue=selRows.reduce((a,r)=>a+r.revenue,0);x.net=selRows.reduce((a,r)=>a+r.net,0);return x})():null;
 return{pairs,avail,end:sel?{m:sel,c:yqVals([selC]),p:yqVals([bm[shift(sel)]])}:null,rng:pairs.length?{c:yqVals(pairs.map(x=>x.c)),p:yqVals(pairs.map(x=>x.p)),from:pairs[0].m,to:pairs[pairs.length-1].m}:null,bm,shift}}
/* change text + good/bad for one row of YQ */
function yqChg(q,c,p){const[k,,t,hi]=q;if(!Number.isFinite(c)||!Number.isFinite(p))return{t:'–',g:null};
 if(t==='p'){const d=c-p;return{t:(d>0?'+':d<0?'−':'')+fmtN(Math.abs(d),1)+' pt',g:Math.abs(d)<.05?null:hi?d>0:d<0}}
 if(t==='n'){const d=c-p;return{t:(d>0?'+':d<0?'−':'')+fmt(Math.abs(d)),g:d===0?null:d>0}}
 const d=chgPct(c,p);return Number.isFinite(d)?{t:yArw(d)+' '+fmtN(Math.abs(d),1)+'%',g:hi===null||d===0?null:hi?d>0:d<0}:{t:'–',g:null}}
const yqFmt=(q,v)=>q[2]==='p'?fmtP(v):q[2]==='n'?fmtSigned(v):fmt(v);
const yqRange=r=>r?(r.from===r.to?thMonthLabel(r.from).split(' ')[0]:thMonthNames[+r.from.slice(5)]+'–'+thMonthNames[+r.to.slice(5)]):'';
/* DC / ภาค with each cost line as % of revenue */
function ytdDim(dim){const agg=dim==='zone'?zoneAgg(yRows({zone:'',dc:''})):dcAgg(yRows({dc:''}));
 return agg.map(x=>({...x,pFuel:pctOf(x.fuel,x.revenue),pDriver:pctOf(x.driver,x.revenue),pRepair:pctOf(x.repair,x.revenue),pInst:pctOf(x.installment,x.revenue),pCost:pctOf(x.cost,x.revenue),perVeh:x.vehicleCount?x.cost/x.vehicleCount:NaN}))}
/* KPI cards: amounts compare monthly averages, rates compare points */
function ytdCards(M){const o=M.o,B=M.base,n=M.n,mm=v=>fmtN(v/1e6,2)+' ลบ.';
 const amt=(id,l,v,hi,sub)=>{let d='',up=null;if(B){const cur=v/n,prv=B.pm(id),c=id==='net'?cur-prv:chgPct(cur,prv);if(Number.isFinite(c)){up=c===0?null:(hi?c>0:c<0);d=id==='net'?`${yArw(c)} ${mm(Math.abs(c))}/เดือน`:`${yArw(c)} ${fmtN(Math.abs(c),1)}% เฉลี่ย/เดือน`}}return{id,l,txt:id==='net'?fmtSigned(v):fmt(v),sub,d,up,cls:id==='net'?(v<0?'bad':'good'):''}};
 const rate=(id,l,v,prv,hi,sub)=>{let d='',up=null;if(B&&Number.isFinite(prv)&&Number.isFinite(v)){const c=v-prv;up=Math.abs(c)<0.05?null:(hi?c>0:c<0);d=`${yArw(Math.round(c*10))} ${fmtN(Math.abs(c),1)} pt`}return{id,l,txt:fmtP(v),sub,d,up,cls:''}};
 const L=[amt('revenue','รายได้ YTD',o.revenue,1,'เฉลี่ย '+mm(o.revenue/n)+'/เดือน'),amt('cost','ค่าใช้จ่าย YTD',o.totalCost,0,'เฉลี่ย '+mm(o.totalCost/n)+'/เดือน'),amt('net','ผลสุทธิ YTD',o.net,1,'เฉลี่ย '+(o.net<0?'−':'+')+mm(Math.abs(o.net)/n)+'/เดือน'),
  rate('margin','อัตรากำไร',o.marginPct,B&&B.margin,1,'ผลสุทธิ ÷ รายได้'),rate('costpr','ค่าใช้จ่ายต่อรายได้',pctOf(o.totalCost,o.revenue),B&&B.pr('cost'),0,'ค่าใช้จ่าย ÷ รายได้')];
 const cpv=M.vm?o.totalCost/M.vm:NaN;let d='',up=null;if(B){const c=chgPct(cpv,B.pv('cost'));if(Number.isFinite(c)){up=c===0?null:c<0;d=`${yArw(c)} ${fmtN(Math.abs(c),1)}%`}}
 L.push({id:'cpv',l:'ค่าใช้จ่ายต่อคันต่อเดือน',txt:fmt(cpv),sub:'บาท · ค่าใช้จ่าย ÷ คัน-เดือน',d,up,cls:''});
 const veh=M.vm/n;let d2='';if(B){const c=chgPct(veh,B.veh);if(Number.isFinite(c))d2=`${yArw(c)} ${fmtN(Math.abs(c),1)}% (ปีก่อน ${fmtN(B.veh,0)} คัน)`}
 L.push({id:'veh',l:'รถเฉลี่ยต่อเดือน',txt:fmtN(veh,0),sub:'คัน · '+fmt(o.vehicles)+' คันที่มีข้อมูลใน YTD',d:d2,up:null,cls:''});
 L.push({id:'loss',l:'รถขาดทุนสะสม',txt:fmt(o.losers),sub:'คัน จาก '+fmt(o.vehicles)+' คัน ('+fmtP(pctOf(o.losers,o.vehicles),0)+')',d:'',up:null,cls:o.losers?'bad':'good'});
 return L}
/* stacked monthly costs with a revenue line and an optional dashed reference */
function stackBars({labels,stacks,line,ref,refL,W=720,H=300,P,acts,mark}){const m={l:62,r:16,t:14,b:34},iw=W-m.l-m.r,ih=H-m.t-m.b,n=labels.length;
 const tops=labels.map((_,i)=>stacks.reduce((s,x)=>s+Math.max(0,x.vals[i]||0),0)),mx=niceMax(Math.max(1,...tops,...(line?line.vals.filter(Number.isFinite):[]),ref||0)),st=mx/4,y=v=>m.t+ih*(1-v/mx),slot=iw/Math.max(1,n),bw=Math.min(46,slot*.62);
 let s=`<svg viewBox="0 0 ${W} ${H}" role="img" ${F}>`;for(let k=0;k<=4;k++){const v=k*st;s+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y(v)}" y2="${y(v)}" stroke="${P.line}"/><text x="${m.l-6}" y="${y(v)+4}" text-anchor="end" font-size="12" fill="${P.muted}">${esc(fmtS(v))}</text>`}
 labels.forEach((l,i)=>{const cx=m.l+slot*i+slot/2;let acc=0;if(i===mark)s+=`<rect x="${cx-slot/2+2}" y="${m.t}" width="${slot-4}" height="${ih}" rx="6" fill="${P.s[1]}" opacity=".12"/>`;
  stacks.forEach(x=>{const v=Math.max(0,x.vals[i]||0);if(!v)return;s+=`<rect x="${cx-bw/2}" y="${y(acc+v)}" width="${bw}" height="${Math.max(.5,y(acc)-y(acc+v))}" fill="${x.color}"/>`;acc+=v});
  s+=`<text x="${cx}" y="${H-12}" text-anchor="middle" font-size="12" fill="${P.muted}">${esc(l)}</text>`});
 if(ref)s+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y(ref)}" y2="${y(ref)}" stroke="${P.ink}" stroke-dasharray="6 5" opacity=".55"/><text x="${W-m.r}" y="${y(ref)-6}" text-anchor="end" font-size="11.5" fill="${P.muted}">${esc(refL||'')}</text>`;
 if(line){let d='';line.vals.forEach((v,i)=>{if(Number.isFinite(v))d+=(d?'L':'M')+(m.l+slot*i+slot/2).toFixed(1)+' '+y(v).toFixed(1)});s+=`<path d="${d}" fill="none" stroke="${line.color}" stroke-width="2.4" stroke-linejoin="round"/>`;line.vals.forEach((v,i)=>{if(Number.isFinite(v))s+=`<circle cx="${m.l+slot*i+slot/2}" cy="${y(v)}" r="3.6" fill="${line.color}" stroke="${P.panel}" stroke-width="1.5"/>`})}
 labels.forEach((l,i)=>{const tip=l+'\n'+(line?line.name+': '+fmt(line.vals[i])+' บาท\n':'')+stacks.map(x=>x.name+': '+fmt(x.vals[i])+' บาท').join('\n')+'\nรวมค่าใช้จ่าย: '+fmt(tops[i])+' บาท';s+=`<rect x="${m.l+slot*i}" y="${m.t}" width="${slot}" height="${ih}" fill="transparent" data-tip="${esc(tip)}"${acts&&acts[i]?` data-act="${esc(acts[i])}" style="cursor:pointer"`:''}/>`});
 return s+'</svg>'}
const yColors=P=>[P.s[0],P.s[1],P.s[2],P.s[3]];
const ySvgStack=(M,P,W,H)=>{const C=yColors(P),ref=M.base?M.base.pm('cost'):null;return stackBars({labels:M.per.map(x=>thMonthNames[+x.m.slice(5)]),stacks:YCAT.map(([k,l],i)=>({name:l,color:C[i],vals:M.per.map(x=>x[k])})),line:{name:'รายได้',color:P.s[4],vals:M.per.map(x=>x.revenue)},ref,refL:ref?'ค่าใช้จ่ายเฉลี่ย/เดือน '+yBaseLabel():'',W,H,P})};
const ySvgRatio=(M,P,W,H)=>{const C=yColors(P);return lineChart({labels:M.per.map(x=>thMonthNames[+x.m.slice(5)]),series:YCAT.map(([k,l],i)=>({name:l,color:C[i],vals:M.per.map(x=>pctOf(x[k],x.revenue))})),fmt:v=>fmtN(v,0)+'%',P,W,H})};
/* cumulative net: actual, then a dotted run-rate line to December */
const ySvgRun=(M,P,W,H)=>{const y=yYear(),labs=[],act=[],fa=[],f3=[];let c=0;const byM={};M.per.forEach(x=>byM[x.m]=x);const avg=M.o.net/M.n,l3=M.per.slice(-3),a3=l3.length?l3.reduce((s,x)=>s+x.net,0)/l3.length:0;let ca=null,c3=null;
 for(let i=1;i<=12;i++){const m=y+'-'+String(i).padStart(2,'0');labs.push(thMonthNames[i]);if(m<=M.end){if(byM[m])c+=byM[m].net;act.push(byM[m]||m<M.ms[0]?c:NaN);fa.push(m===M.end?c:NaN);f3.push(m===M.end?c:NaN);ca=c;c3=c}else{ca+=avg;c3+=a3;act.push(NaN);fa.push(ca);f3.push(c3)}}
 return lineChart({labels:labs,series:[{name:'ผลสุทธิสะสมจริง',color:P.s[0],vals:act},{name:'คาดการณ์ (เฉลี่ย YTD)',color:P.s[2],vals:fa},{name:'คาดการณ์ (เฉลี่ย 3 เดือนล่าสุด)',color:P.s[3],vals:f3}],fmt:(v,f)=>f?fmtSigned(v)+' บาท':fmtS(v),P,W,H})};
const gb=(good,t)=>`<span class="${good===null?'mut':good?'good':'badt'}">${esc(t)}</span>`;
function yCostTable(M){const B=M.base,rows=[...M.cat,M.tot];
 const th=['หมวด','YTD (บาท)','% ของค่าใช้จ่าย','% ของรายได้','เฉลี่ย/เดือน','บาท/คัน/เดือน','บาท/เที่ยว',...(B?['ปีก่อน % รายได้','เปลี่ยน (pt)','ปีก่อน บาท/คัน/เดือน','เปลี่ยน %']:[])];
 const tr=x=>{const cells=[esc(x.l),fmt(x.v),fmtP(x.pc),fmtP(x.pr),fmt(x.pm),fmt(x.pv),fmtN(x.pt,1)];if(B){const pr=B.pr(x.k),pv=B.pv(x.k),dp=x.pr-pr,dv=chgPct(x.pv,pv);cells.push(fmtP(pr),Number.isFinite(dp)?gb(Math.abs(dp)<.05?null:dp<0,(dp>0?'+':dp<0?'−':'')+fmtN(Math.abs(dp),1)):'–',fmt(pv),Number.isFinite(dv)?gb(Math.abs(dv)<.05?null:dv<0,yArw(dv)+' '+fmtN(Math.abs(dv),1)+'%'):'–')}return`<tr${x.k==='cost'?' class="sum"':''}>${cells.map((c,i)=>`<td${i?'':' style="text-align:left"'}>${c}</td>`).join('')}</tr>`};
 return`<div class="tw"><table class="t" id="tb-ycost"><thead><tr>${th.map(t=>`<th>${esc(t)}</th>`).join('')}</tr></thead><tbody>${rows.map(tr).join('')}</tbody></table></div>`}
function yBaseCard(){const im=YS.imp;let h='';
 if(YB)h+=`<p class="note">ใช้อยู่: <b>${esc(yBaseLabel())}</b> · ${YB.n} เดือน · รายได้ ${fmt(YB.revenue)} · ค่าใช้จ่าย ${fmt(YB.fuel+YB.driver+YB.repair+YB.installment)} · ผลสุทธิ ${fmtSigned(YB.net)} บาท · ใช้เทียบกับปี ${thY(+YB.y+1)}${Array.isArray(YB.months)&&YB.months.length?' · มียอดรายเดือน (เทียบเดือนเดียวกันได้)':' · <b>มีแค่ยอดรวม</b> นำเข้าไฟล์อีกครั้งเพื่อเทียบเดือนเดียวกัน'}</p>`;
 else h+=`<p class="note">ยังไม่มีผลปีก่อน เลือกไฟล์ Excel สรุปรายเดือน (คอลัมน์ YTD · เดือน · จำนวนคัน · รายได้ · ค่าน้ำมัน · ค่าจ้างคนขับ · ค่าซ่อมแซม · ค่างวดและประกันภัย · ผลสุทธิ) ระบบเก็บเฉพาะยอดรวมไว้ในแท็บ Settings ของ Google Sheet</p>`;
 h+=`<input type="file" id="ytd-base-f" accept=".xlsx,.xls" aria-label="ไฟล์ผลปีก่อน">`;
 if(im){const c=im.fuel+im.driver+im.repair+im.installment;h+=`<div class="stats" style="margin-top:10px"><div class="stat"><span>ช่วง</span><b>${esc(thMonthNames[+im.from.slice(5)]+'–'+thMonthNames[+im.to.slice(5)]+' '+thY(im.y))}</b><em class="mut">${im.n} เดือน · ${fmt(im.vm)} คัน-เดือน</em></div><div class="stat"><span>รายได้</span><b>${fmt(im.revenue)}</b><em class="mut">บาท</em></div><div class="stat"><span>ค่าใช้จ่าย</span><b>${fmt(c)}</b><em class="mut">น้ำมัน ${fmt(im.fuel)} · คนขับ ${fmt(im.driver)} · ซ่อม ${fmt(im.repair)} · งวด ${fmt(im.installment)}</em></div><div class="stat"><span>ผลสุทธิ</span><b>${fmtSigned(im.net)}</b><em class="${Math.abs(im.revenue-c-im.net)>im.n?'badt':'mut'}">${Math.abs(im.revenue-c-im.net)>im.n?'ไม่เท่ากับรายได้ลบค่าใช้จ่าย':'ตรงกับรายได้ลบค่าใช้จ่าย'}</em></div></div><button class="btn" data-ytd="save" style="width:100%;margin-top:8px">บันทึกผลปีก่อน</button>`}
 if(YB)h+=`<div class="btnrow" style="margin-top:8px"><button class="btn alt" data-ytd="del">${YS.del?'กดอีกครั้งเพื่อยืนยันการลบ':'ลบผลปีก่อน'}</button></div>`;
 return h+`<p class="msg" id="ytd-base-m" role="status">${esc(YS.msg)}</p>`}
YS.qm='net';
const YQM=[['net','ผลสุทธิ'],['revenue','รายได้'],['cost','ค่าใช้จ่ายรวม'],['fuel','ค่าน้ำมัน'],['driver','ค่าจ้างคนขับ'],['repair','ค่าซ่อมแซม'],['installment','ค่างวดรถ'],['margin','อัตรากำไร %'],['costpr','ค่าใช้จ่ายต่อรายได้ %'],['cpv','ค่าใช้จ่ายต่อคัน']];
function yqSvg(M,Q,P,W,H){const y=+yYear(),k=YS.qm,pc=k==='margin'||k==='costpr',labs=[],a=[],b=[],cm={};M.per.forEach(x=>cm[x.m]=yqVals([{...x,vm:x.n}]));
 for(let i=1;i<=12;i++){const mm=String(i).padStart(2,'0');labs.push(thMonthNames[i]);a.push(cm[y+'-'+mm]?cm[y+'-'+mm][k]:NaN);const bp=Q.bm[(y-1)+'-'+mm];b.push(bp?yqVals([bp])[k]:NaN)}
 const mk=Q.end?+Q.end.m.slice(5)-1:-1;return lineChart({labels:labs,series:[{name:thY(y),color:P.s[0],vals:a},{name:thY(y-1),color:P.s[1],vals:b}],fmt:(v,f)=>pc?fmtN(v,1)+'%':f?fmtSigned(v)+' บาท':fmtS(v),P,W,H,mark:mk})}
function yqSection(M,P){if(!YB||+YB.y!==+yYear()-1)return'';
 if(yFiltered())return`<section class="card"><h2>เทียบเดือนเดียวกันของปีก่อน</h2><p class="note">ผลปีก่อนเป็นยอดรวมทั้งบริษัท จึงเทียบได้เฉพาะเมื่อไม่ได้กรองภาค DC ประเภทรถ สถานะรายได้ หรือทะเบียน</p></section>`;
 if(!Array.isArray(YB.months)||!YB.months.length)return`<section class="card"><h2>เทียบเดือนเดียวกันของปีก่อน</h2><p class="note">ผลปีก่อนที่บันทึกไว้มีแค่ยอดรวม นำเข้าไฟล์ Excel ปีก่อนอีกครั้งที่ท้ายหน้านี้ ระบบจะเก็บยอดรายเดือนเพิ่มเพื่อเปิดการเทียบนี้</p></section>`;
 const Q=yqModel(M),E=Q.end,R=Q.rng,em=E?thMonthLabel(E.m).split(' ')[0]:'–',y0=thY(yYear()),y1=thY(+yYear()-1);
 if(!R)return`<section class="card"><h2>เทียบเดือนเดียวกันของปีก่อน</h2><p class="note">ปีก่อนมีข้อมูล ${esc(yBaseLabel())} แต่ช่วง YTD ที่เลือกยังไม่มีเดือนเดียวกัน</p></section>`;
 const cell=(q,o)=>o?`<td>${yqFmt(q,o.c[q[0]])}</td><td>${yqFmt(q,o.p[q[0]])}</td><td>${(c=>gb(c.g,c.t))(yqChg(q,o.c[q[0]],o.p[q[0]]))}</td>`:'<td>–</td><td>–</td><td>–</td>';
 const th=`<tr><th rowspan="2">รายการ</th><th colspan="3">${esc(em)} (เดือนที่เลือก)</th><th colspan="3">ช่วงเดียวกัน ${esc(yqRange(R))}</th></tr><tr><th>${y0}</th><th>${y1}</th><th>เปลี่ยน</th><th>${y0}</th><th>${y1}</th><th>เปลี่ยน</th></tr>`;
 const body=YQ.map(q=>`<tr${q[0]==='net'||q[0]==='cost'?' class="sum"':''}><td style="text-align:left">${esc(q[1])}</td>${cell(q,E)}${cell(q,R)}</tr>`).join('');
 const mrow=x=>{const c=yqVals([{...x.c,vm:x.c.n}]),p=yqVals([x.p]),ch=q=>(o=>gb(o.g,o.t))(yqChg(q,c[q[0]],p[q[0]]));return`<tr${E&&x.m===E.m?' class="sel"':''} data-ytd="qmo:${x.m}" style="cursor:pointer"><td style="text-align:left">${esc(thMonthLabel(x.m))}</td><td>${fmt(c.revenue)}</td><td>${ch(YQ[0])}</td><td>${fmt(c.cost)}</td><td>${ch(YQ[5])}</td><td>${fmtSigned(c.net)}</td><td>${ch(YQ[6])}</td><td>${fmtP(c.costpr)}</td><td>${ch(YQ[8])}</td></tr>`};
 const msel=`<div class="tools" style="justify-content:center"><label style="display:flex;align-items:center;gap:8px">เลือกเดือนที่จะเทียบ <select id="f-yqmo" aria-label="เดือนที่จะเทียบกับปีก่อน">${Q.avail.map(m=>`<option value="${m}"${E&&m===E.m?' selected':''}>${esc(thMonthLabel(m))} เทียบ ${esc(thMonthLabel(Q.shift(m)))}</option>`).join('')}</select></label></div>`;
 const sel=`<select id="f-yqm" aria-label="ตัวชี้วัดในกราฟ" style="flex:0 1 240px">${YQM.map(([k,t])=>`<option value="${k}"${k===YS.qm?' selected':''}>${esc(t)}</option>`).join('')}</select>`;
 return`<section class="card"><h2>เทียบเดือนเดียวกันของปีก่อน</h2><p class="note">${esc(y0)} เทียบ ${esc(y1)} · เลือกเดือนเองได้ (หรือกดแถวในตารางรายเดือนด้านล่าง) · ปีก่อนมีข้อมูล ${esc(yBaseLabel())} · ยอดเงินเทียบเป็น % ผลสุทธิเทียบเป็นบาท อัตราเทียบเป็น pt · น้ำเงิน = ดีขึ้น แดง = แย่ลง</p>
 ${msel}<div class="tw"><table class="t" id="tb-yq"><thead>${th}</thead><tbody>${body}</tbody></table></div>
 <div style="margin-top:14px"><div class="tools" style="justify-content:center">${sel}</div><div class="chart">${yqSvg(M,Q,P,WF(),Math.round(Math.min(300,Math.max(230,WF()*.3))))}</div>${LEG([[P.s[0],y0],[P.s[1],y1]])}</div><div style="margin-top:10px">
 <div class="tw"><table class="t" id="tb-yqm"><thead><tr><th>เดือน</th><th>รายได้</th><th>เทียบ</th><th>ค่าใช้จ่าย</th><th>เทียบ</th><th>ผลสุทธิ</th><th>เทียบ</th><th>ค่าใช้จ่าย/รายได้</th><th>เทียบ</th></tr></thead><tbody>${Q.pairs.map(mrow).join('')}</tbody></table></div></div></section>`}
VIEW.ytd=()=>{const M=ytdModel(),P=pal(),o=M.o,B=M.base,w=WF(),wh=WH(),C=yColors(P),dim=YS.dim,D=ytdDim(dim);
 const cmpNote=B?`ลูกศรเทียบ ${esc(yBaseLabel())} · ยอดเงินเทียบค่าเฉลี่ยต่อเดือน · อัตราเทียบเป็น pt (น้ำเงิน = ดีขึ้น แดง = แย่ลง)`:!YB?'ยังไม่มีผลปีก่อนให้เทียบ (นำเข้าได้ที่ท้ายหน้านี้)':+YB.y!==+yYear()-1?`ผลปีก่อนที่มี (${esc(yBaseLabel())}) ใช้เทียบกับปี ${thY(+YB.y+1)} เท่านั้น`:'ผลปีก่อนเป็นยอดรวมทั้งบริษัท จึงเทียบเฉพาะเมื่อไม่ได้กรองภาค DC ประเภทรถ สถานะรายได้ หรือทะเบียน';
 const cards=ytdCards(M),kh=`<div class="kpis">${cards.map(k=>`<div class="kpi" style="--bar:${barOf(k.cls)}"><span class="l">${esc(k.l)}</span><span class="v">${esc(k.txt)}</span><span class="d">${esc(k.sub)}</span><span class="s">${k.d?`<b class="${k.up===null?'':k.up?'up':'dn'}">${esc(k.d)}</b>`:'&nbsp;'}</span></div>`).join('')}</div><p class="note" style="margin:6px 0 0">${cmpNote}</p>`;
 const steps=[{l:'รายได้',v:o.revenue,total:1,first:1},...M.cat.map(x=>({l:x.l,v:-x.v,c:P.s[1]})),{l:'ผลสุทธิ',v:o.net,total:1}],parts=costParts(o,P);
 const pc=k=>({k,t:{pFuel:'น้ำมัน %',pDriver:'คนขับ %',pRepair:'ซ่อม %',pInst:'งวดรถ %',pCost:'รวม %'}[k],v:x=>x[k],txt:x=>fmtP(x[k]),dir:'low',heat:-1});
 const dcols=[{k:'name',t:dim==='zone'?'ภาค':'DC',v:x=>dim==='zone'?x.zone:x.dcName,dir:'text'},...(dim==='zone'?[{k:'dcCount',t:'DC',v:x=>x.dcCount,dir:'high'}]:[{k:'zone',t:'ภาค',v:x=>x.zone,dir:'text'}]),{k:'vehicleCount',t:'คัน',v:x=>x.vehicleCount,txt:x=>fmt(x.vehicleCount),dir:'high'},{k:'revenue',t:'รายได้',v:x=>x.revenue,txt:x=>fmt(x.revenue),dir:'high'},{k:'cost',t:'ค่าใช้จ่าย',v:x=>x.cost,txt:x=>fmt(x.cost),dir:'low'},pc('pFuel'),pc('pDriver'),pc('pRepair'),pc('pInst'),pc('pCost'),{k:'perVeh',t:'ค่าใช้จ่าย/คัน',v:x=>x.perVeh,txt:x=>fmt(x.perVeh),dir:'low'},{k:'net',t:'ผลสุทธิ',v:x=>x.net,txt:x=>fmtSigned(x.net),dir:'high',heat:1}];
 const T=allAgg(yRows({zone:'',dc:''}))||{},tsum={dcCount:fmt(T.dcCount||0),vehicleCount:fmt(T.vehicleCount||0),revenue:fmt(T.revenue||0),cost:fmt(T.cost||0),pFuel:fmtP(pctOf(T.fuel,T.revenue)),pDriver:fmtP(pctOf(T.driver,T.revenue)),pRepair:fmtP(pctOf(T.repair,T.revenue)),pInst:fmtP(pctOf(T.installment,T.revenue)),pCost:fmtP(pctOf(T.cost,T.revenue)),perVeh:fmt(T.vehicleCount?T.cost/T.vehicleCount:NaN),net:fmtSigned(T.net||0)};
 const seg=`<div class="seg2">${[['dc','DC'],['zone','ภาค']].map(([v,t])=>`<button data-ytd="dim:${v}" aria-pressed="${v===dim}">${t}</button>`).join('')}</div>`;
 const fcRow=x=>`<tr${x.k==='net'?' class="sum"':''}><td style="text-align:left">${esc(x.l)}</td><td>${x.k==='net'?fmtSigned(x.y):fmt(x.y)}</td><td>${x.k==='net'?fmtSigned(x.avg):fmt(x.avg)}</td><td>${x.k==='net'?fmtSigned(x.fa):fmt(x.fa)}</td><td>${x.k==='net'?fmtSigned(x.f3):fmt(x.f3)}</td></tr>`;
 const dsel=x=>dim==='zone'?x.zone===S.zone:x.dcCode===S.dc,dact=x=>dim==='zone'?'zone:'+x.zone:'dc:'+x.dcCode;
 return`<p class="eyebrow">NIMEX Vehicle P&amp;L Dashboard · เฉพาะผู้ดูแล</p>${header('สรุป YTD '+thY(yYear()),esc(yLabel()+' · '+M.ms.length+' เดือนที่มีข้อมูล · '+[typeLabel(),S.rev,S.zone?'ภาค '+S.zone:'',S.dc?dcLabel(S.dc):'',S.plate?'ทะเบียน "'+S.plate+'"':''].filter(Boolean).join(' · ')))}
 <div class="btnrow" style="justify-content:flex-end;margin:-4px 0 10px"><button class="btn alt" data-ytd="export" style="flex:0 0 auto">แชร์และส่งออก YTD</button></div>
 ${kh}
 <section class="card"><h2>โครงสร้างค่าใช้จ่าย YTD</h2><p class="note">ค่าใช้จ่ายรวม ${fmt(o.totalCost)} บาท · ${fmt(M.vm)} คัน-เดือน · ${fmt(o.totalTrips)} เที่ยว${B?' · ปีก่อน = '+esc(yBaseLabel())+' (ค่างวดรถของปีก่อนคือค่างวดและประกันภัย) · ต้นทุน: ลดลง = น้ำเงิน':''}</p>${yCostTable(M)}</section>
 ${yqSection(M,P)}
 <div class="grid2 g73"><section class="card fl"><h2>ค่าใช้จ่ายรายเดือนแยกหมวด</h2><p class="note">แท่ง = ค่าใช้จ่าย 4 หมวด · เส้น = รายได้${B?' · เส้นประ = ค่าใช้จ่ายเฉลี่ยต่อเดือนของปีก่อน':''} · กดแท่งเพื่อดูตัวเลข</p><div class="chart grow">${ySvgStack(M,P,Math.max(320,innerWidth>=960?(($('#view').clientWidth||360)-14)*.7-60:w),innerWidth>=960?300:240)}</div>${LEG([...YCAT.map(([,l],i)=>[C[i],l]),[P.s[4],'รายได้']])}</section>
 <section class="card fl"><h2>สัดส่วนค่าใช้จ่าย YTD</h2><p class="note">รวม ${fmt(o.totalCost)} บาท</p><div class="chart" style="max-width:210px;width:100%;margin:4px auto">${donut({parts,center:fmtS(o.totalCost),sub:'บาท',P})}</div><div class="clist">${parts.map(p=>`<div><i style="background:${p.c}"></i><span>${esc(p.l)}</span><b>${fmt(p.v)}</b><em>${o.totalCost>0?fmtP(p.v/o.totalCost*100,0):'–'}</em></div>`).join('')}</div></section></div>
 <div class="grid2"><section class="card"><h2>จากรายได้ถึงผลสุทธิ YTD</h2><p class="note">ผลสุทธิ ${fmtSigned(o.net)} บาท · อัตรากำไร ${fmtP(o.marginPct)}</p><div class="chart">${waterfall({steps,P,W:wh,H:Math.round(Math.max(260,wh*.5))})}</div></section>
 <section class="card"><h2>ค่าใช้จ่ายแต่ละหมวดต่อรายได้ รายเดือน</h2><p class="note">% ของรายได้เดือนนั้น · เส้นที่ไต่ขึ้น = หมวดที่กินรายได้มากขึ้น</p><div class="chart">${ySvgRatio(M,P,wh,Math.round(Math.max(240,wh*.5)))}</div>${LEG(YCAT.map(([,l],i)=>[C[i],l]))}</section></div>
 <section class="card"><div class="tools" style="justify-content:center">${seg}</div><h2>ค่าใช้จ่ายต่อรายได้ ราย${dim==='zone'?'ภาค':' DC'} (YTD)</h2><p class="note">สีแดงเข้ม = สัดส่วนสูงกว่า${dim==='zone'?'ภาค':' DC '}อื่นในคอลัมน์เดียวกัน · กดหัวตารางเพื่อเรียง · กดแถวเพื่อกรองเฉพาะ${dim==='zone'?'ภาค':' DC '}นั้น</p>${table(dim==='zone'?'yzn':'ydc',dcols,D,{act:dact,sel:dsel,sort:{k:'pCost',d:-1},search:dim==='zone'?'':'ค้นหา DC',sums:[{label:'รวม',v:tsum}]})}</section>
 <div class="grid3"><section class="card"><h2>ไม่มีรายได้แต่มีค่าใช้จ่าย<span class="pill${M.norev.length?'':' ok'}">${M.norev.length}</span></h2><p class="note">รวม ${fmt(M.norevSum)} บาท (${fmtP(pctOf(M.norevSum,o.totalCost))} ของค่าใช้จ่าย) · ${fmt(M.norevN)} คัน-เดือน</p><div class="clist" style="margin:0 0 8px">${M.norevCat.map((x,i)=>`<div><i style="background:${C[i]}"></i><span>${esc(x.l)}</span><b>${fmt(x.v)}</b><em>${fmtP(pctOf(x.v,M.norevSum),0)}</em></div>`).join('')}</div>${table('ynr',[{k:'plate',t:'ทะเบียน',v:x=>x.plate,dir:'text'},{k:'dcName',t:'DC',v:x=>x.dcName,dir:'text'},{k:'count',t:'เดือน',v:x=>x.count,dir:'low'},{k:'cost',t:'ค่าใช้จ่าย',v:x=>x.cost,txt:x=>fmt(x.cost),dir:'low'}],M.norev.slice(0,10),{act:x=>'car:'+x.key,sort:{k:'cost',d:-1}})}</section>
 <section class="card"><h2>ค่าซ่อมแซมสูงสุด 10 คัน</h2><p class="note">ค่าซ่อมสะสม YTD · % = ค่าซ่อม ÷ รายได้ของคันนั้น</p>${table('yrp',[{k:'plate',t:'ทะเบียน',v:x=>x.plate,dir:'text'},{k:'dcName',t:'DC',v:x=>x.dcName,dir:'text'},{k:'repair',t:'ค่าซ่อม',v:x=>x.repair,txt:x=>fmt(x.repair),dir:'low'},{k:'pr',t:'% รายได้',v:x=>x.pr,txt:x=>fmtP(x.pr),dir:'low'}],M.repTop,{act:x=>'car:'+x.key,sort:{k:'repair',d:-1}})}</section>
 <section class="card"><h2>ขาดทุนสะสมสูงสุด 10 คัน</h2><p class="note">ผลสุทธิรวม YTD ของคันนั้น</p>${table('ylo',[{k:'plate',t:'ทะเบียน',v:x=>x.plate,dir:'text'},{k:'dcName',t:'DC',v:x=>x.dcName,dir:'text'},{k:'monthCount',t:'เดือน',v:x=>x.monthCount,dir:'high'},{k:'net',t:'ผลสุทธิ',v:x=>x.net,txt:x=>fmtSigned(x.net),dir:'high'}],M.lossTop,{act:x=>'car:'+x.key,sort:{k:'net',d:-1}})}</section></div>
 <section class="card"><h2>คาดการณ์ทั้งปี ${thY(yYear())}</h2><p class="note">${M.left?`ยังเหลือ ${M.left} เดือน · แบบที่ 1 = ค่าเฉลี่ยต่อเดือนของ YTD × 12 · แบบที่ 2 = YTD + ค่าเฉลี่ย 3 เดือนล่าสุด × เดือนที่เหลือ · เป็นการประมาณจากแนวโน้ม ไม่ใช่เป้าหมาย`:'มีข้อมูลครบ 12 เดือนแล้ว ตัวเลขเป็นผลจริงทั้งปี'}</p>
 <div class="grid2" style="align-items:start"><div class="tw"><table class="t" id="tb-yfc"><thead><tr><th>รายการ</th><th>YTD จริง</th><th>เฉลี่ย/เดือน</th><th>ทั้งปี (เฉลี่ย YTD)</th><th>ทั้งปี (3 เดือนล่าสุด)</th></tr></thead><tbody>${M.fc.map(fcRow).join('')}</tbody></table></div>
 <div class="chart">${ySvgRun(M,P,wh,Math.round(Math.max(230,wh*.48)))}</div></div>${LEG([[P.s[0],'ผลสุทธิสะสมจริง'],[P.s[2],'คาดการณ์ (เฉลี่ย YTD)'],[P.s[3],'คาดการณ์ (3 เดือนล่าสุด)']])}</section>
 <section class="card"><h2>ผลปีก่อนสำหรับเทียบ</h2><div id="ytd-base">${yBaseCard()}</div></section>`};
/* ---------- import / save / delete the previous-year totals ---------- */
const YMON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12,'ม.ค.':1,'ก.พ.':2,'มี.ค.':3,'เม.ย.':4,'พ.ค.':5,'มิ.ย.':6,'ก.ค.':7,'ส.ค.':8,'ก.ย.':9,'ต.ค.':10,'พ.ย.':11,'ธ.ค.':12};
function ytdParseBase(R){const h=(R[0]||[]).map(x=>String(x==null?'':x).trim()),ix=f=>h.findIndex(f),iY=Math.max(0,ix(x=>/^ytd$|^ปี/i.test(x))),iM=ix(x=>x==='เดือน'),iV=ix(x=>x.includes('จำนวนคัน')),iR=ix(x=>x==='รายได้'),iF=ix(x=>x.includes('น้ำมัน')),iD=ix(x=>x.includes('คนขับ')),iP=ix(x=>x.includes('ซ่อม')),iI=ix(x=>x.includes('งวด')),iN=ix(x=>x.includes('ผลสุทธิ'));
 if([iM,iR,iF,iD,iP,iI,iN].some(i=>i<0))throw new Error('ไม่พบคอลัมน์ เดือน / รายได้ / ค่าน้ำมัน / ค่าจ้างคนขับ / ค่าซ่อมแซม / ค่างวด / ผลสุทธิ');
 const L=[];for(let i=1;i<R.length;i++){const r=R[i]||[];if(r.every(c=>c==null||c===''))continue;let y=+r[iY];if(y>2400)y-=543;const mk=String(r[iM]==null?'':r[iM]).trim().toLowerCase(),mo=YMON[mk.slice(0,3)]||YMON[mk]||(+mk>=1&&+mk<=12?+mk:0);if(!y||!mo)continue;const n=k=>+r[k]||0;L.push({m:y+'-'+String(mo).padStart(2,'0'),y,vm:iV>=0?n(iV):0,revenue:n(iR),fuel:n(iF),driver:n(iD),repair:n(iP),installment:n(iI),net:n(iN)})}
 if(!L.length)throw new Error('ไม่พบแถวข้อมูลรายเดือน');const ys=[...new Set(L.map(x=>x.y))];if(ys.length>1)throw new Error('ไฟล์มีหลายปี ('+ys.join(', ')+') ใช้ได้ทีละปี');
 L.sort((a,b)=>a.m.localeCompare(b.m));const s=k=>L.reduce((a,x)=>a+x[k],0);
 return{y:ys[0],from:L[0].m,to:L[L.length-1].m,n:new Set(L.map(x=>x.m)).size,vm:s('vm'),revenue:s('revenue'),fuel:s('fuel'),driver:s('driver'),repair:s('repair'),installment:s('installment'),net:s('net'),months:L.map(x=>({m:x.m,vm:x.vm,revenue:x.revenue,fuel:x.fuel,driver:x.driver,repair:x.repair,installment:x.installment,net:x.net}))}}
const yBaseRefresh=()=>{const b=document.getElementById('ytd-base');if(b)b.innerHTML=yBaseCard()};
document.addEventListener('change',e=>{if(e.target.id==='f-yqm'){YS.qm=e.target.value;render(true)}else if(e.target.id==='f-yqmo'){YS.qmo=e.target.value;render(true)}});
document.addEventListener('change',async e=>{if(e.target.id!=='ytd-base-f'||!e.target.files.length)return;YS.imp=null;try{const f=e.target.files[0],wb=XLSX.read(await f.arrayBuffer(),{type:'array'}),R=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:true,defval:null});YS.imp=ytdParseBase(R);YS.msg='ตรวจยอดด้านล่างแล้วกดบันทึก'}catch(x){YS.msg='อ่านไฟล์ไม่สำเร็จ: '+x.message}yBaseRefresh()});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-ytd]');if(!b)return;const[a,v]=b.dataset.ytd.split(':');
 if(a==='dim'){YS.dim=v;render(true);return}
 if(a==='qmo'){YS.qmo=b.dataset.ytd.slice(4);render(true);return}
 if(a==='export'){ytdExport();return}
 if(a==='save'&&YS.imp){b.disabled=true;YS.msg='กำลังบันทึก…';yBaseRefresh();try{await api({a:'settings',data:{ytdBase:{...YS.imp,at:new Date().toISOString().slice(0,10)}}});YS.msg='บันทึกแล้ว กำลังโหลดใหม่…';yBaseRefresh();setTimeout(()=>location.reload(),600)}catch(x){YS.msg='บันทึกไม่สำเร็จ: '+x.message;yBaseRefresh()}return}
 if(a==='del'){if(!YS.del){YS.del=1;yBaseRefresh();return}YS.msg='กำลังลบ…';yBaseRefresh();try{await api({a:'settings',data:{ytdBase:null}});location.reload()}catch(x){YS.msg='ลบไม่สำเร็จ: '+x.message;YS.del=0;yBaseRefresh()}return}
 if(a.startsWith('x'))ytdDo(a)});

/* ---------- share / export (uses the drawing helpers of share.js) ---------- */
const yStamp=()=>`NIMEX-Vehicle-PL-YTD-${yEnd()}${S.type?'-'+S.type:''}${S.zone?'-'+S.zone.replace(/[^\wก-๙-]/g,''):''}${S.dc?'-DC'+S.dc.replace(/[^\w-]/g,''):''}`;
function ytdText(){const M=ytdModel(),o=M.o,c=ytdCards(M),k=id=>c.find(x=>x.id===id),ln=(e,id,u)=>{const x=k(id);return`${e} ${x.l}: ${x.txt}${u||''}${x.d?` (${x.d}${x.up===null?'':x.up?' ✅':' ⚠️'})`:''}`};
 const L=['📊 NIMEX Vehicle P&L · สรุป YTD '+thY(yYear()),`🗓️ ${yLabel()} (${M.ms.length} เดือน)  |  🚚 ${typeLabel()}${S.zone?'  |  ภาค '+S.zone:''}${S.dc?'  |  📍 '+dcLabel(S.dc):''}${S.rev?'  |  '+S.rev:''}`,M.base?'🔁 เทียบ '+yBaseLabel()+' (ยอดเงินเทียบเฉลี่ยต่อเดือน)':'',
  '','💰 ภาพรวม',ln('💵','revenue',' บาท'),ln('🧾','cost',' บาท'),ln(o.net>=0?'🔵':'🔴','net',' บาท'),ln('📐','margin'),ln('📊','costpr'),ln('🚛','cpv',' บาท'),ln('🔻','loss',' คัน'),
  '','🧾 ค่าใช้จ่ายแยกหมวด (% ของรายได้)',...M.cat.map((x,i)=>{const e=['⛽','👷','🔧','🚚'][i];let d='';if(M.base){const dp=x.pr-M.base.pr(x.k);d=` · ปีก่อน ${fmtP(M.base.pr(x.k))} (${dp>=0?'+':'−'}${fmtN(Math.abs(dp),1)} pt${Math.abs(dp)<.05?'':dp<0?' ✅':' ⚠️'})`}return`${e} ${x.l}: ${fmt(x.v)} บาท · ${fmtP(x.pr)}${d}`}),
  ...(()=>{const Q=yqModel(M);if(!Q||!Q.rng)return[];const L2=['','📅 เทียบเดือนเดียวกันปีก่อน'],ln2=(lab,o)=>{const q=n=>YQ.find(x=>x[0]===n),c=n=>yqChg(q(n),o.c[n],o.p[n]),e=x=>x.g===null?'':x.g?' ✅':' ⚠️';L2.push(`${lab}: ผลสุทธิ ${fmtSigned(o.c.net)} vs ${fmtSigned(o.p.net)} (${c('net').t}${e(c('net'))}) · รายได้ ${c('revenue').t} · ค่าใช้จ่าย ${c('cost').t}${e(c('cost'))}`)};if(Q.end)ln2('🗓️ '+thMonthLabel(Q.end.m),Q.end);ln2('📆 ช่วงเดียวกัน '+yqRange(Q.rng),Q.rng);return L2})(),
  '','🔎 จุดที่ควรดู',`⛔ รถไม่มีรายได้แต่มีค่าใช้จ่าย ${M.norev.length} คัน รวม ${fmt(M.norevSum)} บาท`,...(M.repTop[0]?[`🔧 ค่าซ่อมสูงสุด: ${M.repTop.slice(0,3).map(x=>x.plate+' '+fmtS(x.repair)).join(', ')}`]:[]),...(M.lossTop[0]?[`📉 ขาดทุนสะสมสูงสุด: ${M.lossTop.slice(0,3).map(x=>x.plate+' '+fmtS(x.net)).join(', ')}`]:[]),
  '',M.left?`🔮 คาดการณ์ผลสุทธิทั้งปี: ${fmtSigned(M.fc.find(x=>x.k==='net').fa)} บาท (เฉลี่ย YTD) · ${fmtSigned(M.fc.find(x=>x.k==='net').f3)} บาท (3 เดือนล่าสุด)`:`✅ ผลสุทธิทั้งปี ${fmtSigned(o.net)} บาท`,
  '','——','📈 สร้างจาก NIMEX Vehicle P&L Dashboard'];return L.filter((x,i)=>x!==''||L[i-1]!=='').join('\n')}
function ytdExport(){openSheet(`<h2>แชร์และส่งออก YTD</h2><p class="say" style="margin:0">${esc(yLabel())} · ใช้ตัวกรองที่เลือกอยู่</p>
 <div class="btns" style="margin-top:12px"><button class="btn" data-ytd="x169">อินโฟกราฟิก 16:9</button><button class="btn" data-ytd="xpptx">PowerPoint</button><button class="btn" data-ytd="xxlsx">Excel</button></div>
 <label for="ytd-text" style="display:block;margin-top:12px"><b>ข้อความสรุป</b></label><textarea id="ytd-text" style="width:100%;min-height:240px">${esc(ytdText())}</textarea><div class="btns"><button class="btn alt" data-ytd="xcopy">คัดลอกข้อความ</button><button class="btn alt" data-ytd="xline">ส่ง LINE</button></div><p class="msg" id="xmsg" role="status"></p>`)}
/* light-theme pieces for the images */
const YL={...LIGHT,s:['#1d57b8','#b8860b','#6e93d6','#b8334a','#2f8f8f']};
function yCostMini(M,W,h){const B=M.base,cols=[{t:'หมวด',w:2.4,f:x=>x.l},{t:'YTD (บาท)',w:2.4,r:1,f:x=>fmt(x.v)},{t:'% รายได้',w:1.5,r:1,f:x=>fmtP(x.pr)},{t:'บาท/คัน/เดือน',w:2,r:1,f:x=>fmt(x.pv)}];
 if(B)cols.push({t:'ปีก่อน %',w:1.5,r:1,f:x=>fmtP(B.pr(x.k))},{t:'เปลี่ยน',w:1.6,r:1,f:x=>{const d=x.pr-B.pr(x.k);return Number.isFinite(d)?(d>=0?'+':'−')+fmtN(Math.abs(d),1)+' pt':'–'},col:x=>{const d=x.pr-B.pr(x.k);return Math.abs(d)<.05?'#55657f':d<0?'#1d57b8':'#b8334a'}});
 return miniTable(cols,[...M.cat,M.tot],W,h)}
function yDcMini(W,h,n){const D=ytdDim('dc').filter(x=>x.revenue>0).sort((a,b)=>b.pCost-a.pCost).slice(0,n);return miniTable([{t:'#',w:.7,c:1,rank:1,f:()=>''},{t:'DC',w:3.6,f:x=>x.dcName},{t:'คัน',w:.9,r:1,f:x=>fmt(x.vehicleCount)},{t:'รวม %',w:1.4,r:1,f:x=>fmtP(x.pCost),col:()=>'#b8334a'},{t:'น้ำมัน %',w:1.4,r:1,f:x=>fmtP(x.pFuel)},{t:'ซ่อม %',w:1.3,r:1,f:x=>fmtP(x.pRepair)},{t:'งวด %',w:1.3,r:1,f:x=>fmtP(x.pInst)},{t:'ผลสุทธิ',w:1.9,r:1,f:x=>fmtSigned(x.net)}],D,W,h)}
function yFcMini(M,W,h){return miniTable([{t:'รายการ',w:2.4,f:x=>x.l},{t:'YTD จริง',w:2.2,r:1,f:x=>x.k==='net'?fmtSigned(x.y):fmt(x.y)},{t:'ทั้งปี (เฉลี่ย YTD)',w:2.4,r:1,f:x=>x.k==='net'?fmtSigned(x.fa):fmt(x.fa)},{t:'ทั้งปี (3 ด.ล่าสุด)',w:2.4,r:1,f:x=>x.k==='net'?fmtSigned(x.f3):fmt(x.f3),col:x=>x.k==='net'&&x.f3<0?'#b8334a':'#0b1f3f'}],M.fc,W,h)}
function yLeakMini(M,W,h){const L=[...M.norev.slice(0,4).map(x=>({g:'ไม่มีรายได้',p:x.plate,d:x.dcName,v:fmt(x.cost)})),...M.repTop.slice(0,3).map(x=>({g:'ค่าซ่อมสูง',p:x.plate,d:x.dcName,v:fmt(x.repair)})),...M.lossTop.slice(0,3).map(x=>({g:'ขาดทุนสะสม',p:x.plate,d:x.dcName,v:fmtSigned(x.net)}))];
 return miniTable([{t:'ประเด็น',w:1.8,f:x=>x.g,col:x=>x.g==='ค่าซ่อมสูง'?'#b8860b':'#b8334a'},{t:'ทะเบียน',w:1.8,f:x=>x.p},{t:'DC',w:3.4,f:x=>x.d},{t:'บาท',w:1.8,r:1,f:x=>x.v}],L,W,h)}
function yHead(W,h,title,sub){const where=S.dc?dcLabel(S.dc):S.zone?'ภาค '+S.zone:'ทุกภาค',wl=where.length>22?where.slice(0,21)+'…':where;
 return`<rect width="${W}" height="${h}" fill="#0a2a5e"/><rect y="${h-4}" width="${W}" height="4" fill="#d4af37"/><rect x="28" y="${(h-76)/2}" width="170" height="76" rx="12" fill="#fff"/><image href="${LOGO}" x="38" y="${(h-76)/2+8}" width="150" height="60" preserveAspectRatio="xMidYMid meet"/>`+TX(226,h/2-6,title,{fs:32,fw:600,c:'#fff'})+TX(226,h/2+28,sub,{fs:17,c:'#f0d57a'})+`<rect x="${W-360}" y="${h/2-26}" width="332" height="52" rx="26" fill="#d4af37"/>`+svgI('pin',W-340,h/2-13,26,'#0a2a5e')+TX(W-180,h/2+8,wl,{fs:20,fw:600,c:'#0a2a5e',a:'middle'})}
const ySub=M=>yLabel()+' ('+M.ms.length+' เดือน)  ·  '+(M.base?'เทียบ '+yBaseLabel()+' เฉลี่ยต่อเดือน':YB&&yFiltered()?'ปีก่อนเทียบได้เฉพาะยอดรวมบริษัท':'ไม่มีช่วงก่อนหน้า')+'  ·  '+[typeLabel(),S.rev].filter(Boolean).join(' · ');
const yFoot=(W,H)=>`<rect y="${H-40}" width="${W}" height="40" fill="#0a2a5e"/>`+TX(28,H-14,'YTD = ม.ค. ถึงเดือนที่เลือก · ผลสุทธิ = รายได้ − (ค่าน้ำมัน + ค่าจ้างคนขับ + ค่าซ่อมแซม + ค่างวดรถ) · คาดการณ์เป็นการประมาณจากแนวโน้ม ไม่ใช่เป้าหมาย',{fs:13.5,c:'#dfe8f7'});
function ytd169(){const W=1920,H=1080,M=ytdModel(),K=ytdCards(M);let s=`<rect width="${W}" height="${H}" fill="#eef2f9"/>`+yHead(W,120,'NIMEX Vehicle P&L · สรุป YTD '+thY(yYear()),ySub(M));
 const gap=12,cw=(W-56-gap*7)/8,cy=140,chh=150;
 K.forEach((t,i)=>{const x=28+i*(cw+gap),dc=t.up===null?'#cfdcf2':t.up?'#8fb8ff':'#ff8a98',neg=(t.id==='net'||t.id==='margin')&&parseFloat(String(t.txt).replace(/[^\d.\-−]/g,'').replace('−','-'))<0;
  s+=`<g transform="translate(${x} ${cy})"><rect width="${cw}" height="${chh}" rx="16" fill="#0a2a5e"/><rect y="${chh-6}" width="${cw}" height="6" rx="3" fill="${BAR[t.cls]}"/>`+TX(cw/2,32,t.l,{fs:14.5,fw:500,c:'#f0d57a',a:'middle'})+TX(cw/2,80,t.txt,{fs:t.txt.length>11?26:t.txt.length>9?30:34,fw:600,c:neg?'#ff9aa8':'#fff',a:'middle'})+TX(cw/2,106,t.sub.length>26?t.sub.slice(0,25)+'…':t.sub,{fs:12,c:'#cfdcf2',a:'middle'})+TX(cw/2,132,t.d||(M.base?'':'ไม่มีช่วงก่อนหน้า'),{fs:13,fw:600,c:t.d?dc:'#cfdcf2',a:'middle'})+'</g>'});
 const top=cy+chh+20,pw=(W-56-20)/2,ph=(H-top-52-20)/2,xs=[28,28+pw+20],ys=[top,top+ph+20],P=YL,C=yColors(P);
 s+=panel169(xs[0],ys[0],pw,ph,'ค่าใช้จ่ายรายเดือนแยกหมวด + รายได้',M.base?'เส้นประ = เฉลี่ย/เดือน '+yBaseLabel():'บาท');const e1=embed(ySvgStack(M,P,860,Math.round((ph-96)*860/(pw-40))),xs[0]+20,ys[0]+52,pw-40);s+=e1.s;
 let lx=xs[0]+24;[...YCAT.map(([,l],i)=>[C[i],l]),[P.s[4],'รายได้']].forEach(([c,l])=>{s+=`<rect x="${lx}" y="${ys[0]+ph-26}" width="14" height="14" rx="3" fill="${c}"/>`+TX(lx+20,ys[0]+ph-14,l,{fs:13.5});lx+=40+l.length*13});
 s+=panel169(xs[1],ys[0],pw,ph,'โครงสร้างค่าใช้จ่าย YTD',M.base?'ปีก่อน = '+yBaseLabel()+' · ลดลง = น้ำเงิน':'ค่าใช้จ่ายรวม '+fmtS(M.o.totalCost)+' บาท');const t1=yCostMini(M,pw-48,ph-74);s+=`<g transform="translate(${xs[1]+24} ${ys[0]+56})">${t1.s}</g>`;
 s+=panel169(xs[0],ys[1],pw,ph,'DC ค่าใช้จ่ายต่อรายได้สูงสุด 8 DC','ทุก DC ตามตัวกรอง · YTD');const t2=yDcMini(pw-48,ph-74,8);s+=`<g transform="translate(${xs[0]+24} ${ys[1]+56})">${t2.s}</g>`;
 s+=panel169(xs[1],ys[1],pw,ph,'คาดการณ์ทั้งปี '+thY(yYear()),M.left?'เหลือ '+M.left+' เดือน':'ครบ 12 เดือน');const t3=yFcMini(M,pw-48,(ph-74)*.78);s+=`<g transform="translate(${xs[1]+24} ${ys[1]+56})">${t3.s}</g>`;
 s+=TX(xs[1]+24,ys[1]+ph-18,`⛔ รถไม่มีรายได้แต่มีค่าใช้จ่าย ${fmt(M.norev.length)} คัน · ${fmt(M.norevSum)} บาท (${fmtP(pctOf(M.norevSum,M.o.totalCost))} ของค่าใช้จ่าย)`,{fs:15,fw:600,c:'#b8334a'});
 return wrap(W,H,s+yFoot(W,H))}
/* one 16:9 slide per section for PowerPoint */
function ySlide(title,body){const W=1600,H=900,head=104,M=ytdModel();let s=yHead(W,head,title,ySub(M));s+=`<g transform="translate(40 ${head+30})"><rect x="-14" y="-14" width="${W-52}" height="${H-head-40-32}" rx="16" fill="#fff" stroke="#dbe3f0"/>${body(W-80,H-head-40-60)}</g>`;return wrap(W,H,s+yFoot(W,H))}
function ytdSlides(){const M=ytdModel(),P=YL,C=yColors(P),leg=(y,items)=>{let x=0,s='';items.forEach(([c,l])=>{s+=`<rect x="${x}" y="${y}" width="14" height="14" rx="3" fill="${c}"/>`+TX(x+20,y+12,l,{fs:14});x+=44+l.length*13});return s};
 const Q=yqModel(M),y0=thY(yYear()),y1=thY(+yYear()-1),yqS=Q&&Q.rng?[ySlide('เทียบเดือนเดียวกันของปีก่อน ('+y0+' vs '+y1+')',(w,h)=>{const col=(o,q)=>o?[yqFmt(q,o.c[q[0]]),yqFmt(q,o.p[q[0]]),yqChg(q,o.c[q[0]],o.p[q[0]])]:['–','–',{t:'–',g:null}],em=Q.end?thMonthLabel(Q.end.m).split(' ')[0]:'—',rg=yqRange(Q.rng),gc=x=>x.g===null?'#55657f':x.g?'#1d57b8':'#b8334a';
  return miniTable([{t:'รายการ',w:2.6,f:q=>q[1]},{t:em+' '+y0,w:1.9,r:1,f:q=>col(Q.end,q)[0]},{t:em+' '+y1,w:1.9,r:1,f:q=>col(Q.end,q)[1]},{t:'เปลี่ยน',w:1.6,r:1,f:q=>col(Q.end,q)[2].t,col:q=>gc(col(Q.end,q)[2])},{t:rg+' '+y0,w:2,r:1,f:q=>col(Q.rng,q)[0]},{t:rg+' '+y1,w:2,r:1,f:q=>col(Q.rng,q)[1]},{t:'เปลี่ยน',w:1.6,r:1,f:q=>col(Q.rng,q)[2].t,col:q=>gc(col(Q.rng,q)[2])}],YQ,w,h).s})]:[];
 return[...yqS,ySlide('ค่าใช้จ่ายรายเดือนแยกหมวด',(w,h)=>embed(ySvgStack(M,P,w,h-30),0,0,w).s+leg(h-14,[...YCAT.map(([,l],i)=>[C[i],l]),[P.s[4],'รายได้']])),
  ySlide('ค่าใช้จ่ายแต่ละหมวดต่อรายได้ รายเดือน (%)',(w,h)=>embed(ySvgRatio(M,P,w,h-30),0,0,w).s+leg(h-14,YCAT.map(([,l],i)=>[C[i],l]))),
  ySlide('DC ค่าใช้จ่ายต่อรายได้สูงสุด 15 DC',(w,h)=>yDcMini(w,h,15).s),
  ySlide('จุดที่ควรดู: ไม่มีรายได้ · ค่าซ่อมสูง · ขาดทุนสะสม',(w,h)=>yLeakMini(M,w,h).s),
  ySlide('คาดการณ์ทั้งปี '+thY(yYear()),(w,h)=>yFcMini(M,w*.46,h).s+`<g transform="translate(${w*.5} 0)">${embed(ySvgRun(M,P,760,Math.round(h*760/(w*.5)-30)),0,0,w*.5).s}</g>`+`<g transform="translate(${w*.5} ${h-14})">${leg(0,[[P.s[0],'สะสมจริง'],[P.s[2],'เฉลี่ย YTD'],[P.s[3],'3 เดือนล่าสุด']])}</g>`)]}
function ytdSheets(){const M=ytdModel(),B=M.base,N=v=>Number.isFinite(v)?Math.round(v*100)/100:'',K=ytdCards(M),out=[];
 out.push(['สรุป',[['NIMEX Vehicle P&L · สรุป YTD '+thY(yYear())],['ช่วง',yLabel()+' ('+M.ms.length+' เดือน)'],['ตัวกรอง',[typeLabel(),S.rev,S.zone?'ภาค '+S.zone:'',S.dc?dcLabel(S.dc):'',S.plate].filter(Boolean).join(' · ')],['เทียบ',B?yBaseLabel()+' (ยอดเงินเทียบเฉลี่ยต่อเดือน)':'ไม่มี'],[],['ตัวชี้วัด','ค่า','คำอธิบาย','เทียบปีก่อน'],...K.map(k=>[k.l,k.txt,k.sub,k.d])]]);
 out.push(['โครงสร้างต้นทุน',[['หมวด','YTD (บาท)','% ของค่าใช้จ่าย','% ของรายได้','เฉลี่ย/เดือน','บาท/คัน/เดือน','บาท/เที่ยว',...(B?['ปีก่อน รวม (บาท)','ปีก่อน % รายได้','ปีก่อน บาท/คัน/เดือน','เปลี่ยน % รายได้ (pt)']:[])],...[...M.cat,M.tot].map(x=>[x.l,N(x.v),N(x.pc),N(x.pr),N(x.pm),N(x.pv),N(x.pt),...(B?[N(x.k==='cost'?B.cost:B.b[x.k]),N(B.pr(x.k)),N(B.pv(x.k)),N(x.pr-B.pr(x.k))]:[])]),...(B?[[],['ปีก่อน '+yBaseLabel()+': รายได้',N(B.b.revenue),'ผลสุทธิ',N(B.b.net),'คัน-เดือน',N(B.b.vm)]]:[])]]);
 {const Q=yqModel(M);if(Q&&Q.rng){const y0=thY(yYear()),y1=thY(+yYear()-1),row=(q,o)=>o?[N(o.c[q[0]]),N(o.p[q[0]]),yqChg(q,o.c[q[0]],o.p[q[0]]).t]:['','',''];
  out.push(['เทียบเดือนเดียวกัน',[['รายการ',(Q.end?thMonthLabel(Q.end.m).split(' ')[0]:'เดือนที่เลือก')+' '+y0,y1,'เปลี่ยน','ช่วงเดียวกัน '+yqRange(Q.rng)+' '+y0,y1,'เปลี่ยน'],...YQ.map(q=>[q[1],...row(q,Q.end),...row(q,Q.rng)]),[],['เดือน','รายได้ '+y0,'รายได้ '+y1,'ค่าใช้จ่าย '+y0,'ค่าใช้จ่าย '+y1,'ผลสุทธิ '+y0,'ผลสุทธิ '+y1],...Q.pairs.map(x=>{const c=yqVals([{...x.c,vm:x.c.n}]),p=yqVals([x.p]);return[thMonthLabel(x.m),N(c.revenue),N(p.revenue),N(c.cost),N(p.cost),N(c.net),N(p.net)]})]])}}
 out.push(['รายเดือน',[['เดือน','คัน','รายได้',...YCAT.map(c=>c[1]),'ค่าใช้จ่ายรวม','ผลสุทธิ',...YCAT.map(c=>c[1]+' % รายได้')],...M.per.map(x=>[thMonthLabel(x.m),x.n,N(x.revenue),...YCAT.map(([k])=>N(x[k])),N(x.cost),N(x.net),...YCAT.map(([k])=>N(pctOf(x[k],x.revenue)))])]]);
 const dimSheet=(nm,dim)=>out.push([nm,[[dim==='zone'?'ภาค':'DC',...(dim==='zone'?['DC']:['ภาค']),'คัน','รายได้',...YCAT.map(c=>c[1]),'ค่าใช้จ่ายรวม','ผลสุทธิ',...YCAT.map(c=>c[1]+' % รายได้'),'ค่าใช้จ่าย % รายได้','ค่าใช้จ่าย/คัน'],...ytdDim(dim).sort((a,b)=>(b.pCost||0)-(a.pCost||0)).map(x=>[dim==='zone'?x.zone:x.dcName,dim==='zone'?x.dcCount:x.zone,x.vehicleCount,N(x.revenue),N(x.fuel),N(x.driver),N(x.repair),N(x.installment),N(x.cost),N(x.net),N(x.pFuel),N(x.pDriver),N(x.pRepair),N(x.pInst),N(x.pCost),N(x.perVeh)])]]);
 dimSheet('ราย DC','dc');dimSheet('ราย ภาค','zone');
 out.push(['ไม่มีรายได้',[['รหัสรถ','ทะเบียน','DC','ประเภท','เดือนที่ไม่มีรายได้',...YCAT.map(c=>c[1]),'ค่าใช้จ่ายรวม'],...M.norev.map(x=>[x.key,x.plate,x.dcName,x.vtype,x.count,...YCAT.map(([k])=>N(x[k])),N(x.cost)])]]);
 out.push(['ค่าซ่อมสูงสุด',[['รหัสรถ','ทะเบียน','DC','ประเภท','เดือน','ค่าซ่อม YTD','รายได้ YTD','ค่าซ่อม % รายได้'],...M.repTop.map(x=>[x.key,x.plate,x.dcName,x.vtype,x.mc,N(x.repair),N(x.revenue),N(x.pr)])]]);
 out.push(['ขาดทุนสะสม',[['รหัสรถ','ทะเบียน','DC','ประเภท','เดือน','รายได้','ค่าใช้จ่าย','ผลสุทธิ'],...M.lossTop.map(x=>[x.vehKey,x.plate,x.dcName,x.vtype,x.monthCount,N(x.revenue),N(x.cost),N(x.net)])]]);
 out.push(['คาดการณ์',[['รายการ','YTD จริง','เฉลี่ย/เดือน','ทั้งปี (เฉลี่ย YTD × 12)','ทั้งปี (YTD + เฉลี่ย 3 เดือนล่าสุด × เดือนที่เหลือ)'],...M.fc.map(x=>[x.l,N(x.y),N(x.avg),N(x.fa),N(x.f3)]),[],['เดือนที่มีข้อมูล',M.ms.length,'เดือนที่เหลือ',M.left]]]);
 return out}
async function ytdDo(a){const btns=()=>document.querySelectorAll('#sheet .btn');
 if(a==='xcopy'){const t=document.getElementById('ytd-text');try{await navigator.clipboard.writeText(t.value);say('คัดลอกแล้ว นำไปวางใน LINE หรือแอปอื่นได้เลย')}catch(e){t.select();say('เลือกข้อความแล้ว กดคัดลอกจากเมนูของเครื่อง')}return}
 if(a==='xline'){window.open('https://line.me/R/msg/text/?'+encodeURIComponent(document.getElementById('ytd-text').value),'_blank');return}
 if(typeof toPng!=='function'){say('ตัวช่วยส่งออกยังโหลดไม่เสร็จ ลองอีกครั้ง');return}
 btns().forEach(b=>b.disabled=true);say('กำลังสร้างไฟล์…');
 try{await document.fonts.ready;
  if(a==='x169'){const c=ytd169();await save(yStamp()+'-Infographic-16x9.png',await toPng(c,2))}
  if(a==='xxlsx'){if(!window.XLSX)throw new Error('lib');const wb=XLSX.utils.book_new();ytdSheets().forEach(([n,d])=>{const ws=XLSX.utils.aoa_to_sheet(d);ws['!cols']=(d[5]||d[1]||d[0]).map((_,i)=>({wch:i?16:30}));XLSX.utils.book_append_sheet(wb,ws,n)});await save(yStamp()+'.xlsx',new Blob([XLSX.write(wb,{type:'array',bookType:'xlsx'})]))}
  if(a==='xpptx'){if(!window.PptxGenJS)throw new Error('lib');const p=new PptxGenJS(),M=ytdModel(),B=M.base;p.layout='LAYOUT_WIDE';
   p.addSlide().addImage({data:await blob64(await toPng(ytd169(),1.5)),x:0,y:0,w:13.33,h:7.5});
   /* editable cost table */
   const sl=p.addSlide();sl.background={color:'EEF2F9'};sl.addShape(p.ShapeType.rect,{x:0,y:0,w:13.33,h:.9,fill:{color:'0A2A5E'},line:{color:'0A2A5E'}});sl.addShape(p.ShapeType.rect,{x:0,y:.87,w:13.33,h:.04,fill:{color:'D4AF37'},line:{color:'D4AF37'}});
   sl.addText('โครงสร้างค่าใช้จ่าย YTD · '+yLabel(),{x:.4,y:.12,w:12.5,h:.66,color:'FFFFFF',fontFace:'Tahoma',fontSize:24,bold:true});
   const hd=['หมวด','YTD (บาท)','% ค่าใช้จ่าย','% รายได้','บาท/คัน/เดือน',...(B?['ปีก่อน % รายได้','เปลี่ยน (pt)']:[])],cell=(t,o={})=>({text:String(t),options:{fontFace:'Tahoma',fontSize:13,align:o.l?'left':'right',bold:!!o.b,color:o.c||'0B1F3F',fill:o.f?{color:o.f}:undefined}});
   const rows=[hd.map((t,i)=>cell(t,{b:1,c:'FFFFFF',f:'0A2A5E',l:!i})),...[...M.cat,M.tot].map((x,j)=>{const last=x.k==='cost',f=last?'E8EEF8':j%2?'F2F5FB':'FFFFFF',r=[cell(x.l,{l:1,b:last,f}),cell(fmt(x.v),{b:last,f}),cell(fmtP(x.pc),{f}),cell(fmtP(x.pr),{b:last,f}),cell(fmt(x.pv),{f})];if(B){const d=x.pr-B.pr(x.k);r.push(cell(fmtP(B.pr(x.k)),{f}),cell((d>=0?'+':'−')+fmtN(Math.abs(d),1),{f,b:1,c:Math.abs(d)<.05?'55657F':d<0?'1D57B8':'B8334A'}))}return r})];
   sl.addTable(rows,{x:.4,y:1.25,w:12.5,colW:B?[2.6,2.1,1.5,1.5,1.9,1.5,1.4]:[3.4,2.6,2.1,2.1,2.3],rowH:.5,border:{type:'solid',color:'DBE3F0',pt:.75}});
   sl.addText(B?'ปีก่อน = '+yBaseLabel()+' · ค่างวดรถของปีก่อน = ค่างวดและประกันภัย · เปลี่ยน: น้ำเงิน = สัดส่วนต่อรายได้ลดลง (ดีขึ้น)':'ยังไม่มีผลปีก่อนสำหรับเทียบ',{x:.4,y:6.7,w:12.5,h:.4,fontFace:'Tahoma',fontSize:12,color:'55657F'});
   for(const c of ytdSlides())p.addSlide().addImage({data:await blob64(await toPng(c,1.5)),x:0,y:0,w:13.33,h:7.5});
   const buf=await p.write({outputType:'arraybuffer'});await save(yStamp()+'.pptx',new Blob([buf]))}
 }catch(e){say(e&&e.message==='lib'?'โหลดตัวช่วยส่งออกไม่สำเร็จ ลองเปิดหน้าใหม่อีกครั้ง':'สร้างไฟล์ไม่สำเร็จ');console.error(e)}
 btns().forEach(b=>b.disabled=false)}
/* the header "export" button opens the YTD export while on this page */
document.addEventListener('click',e=>{const t=e.target.closest('[data-act="export"]');if(t&&S.page==='ytd'){e.stopImmediatePropagation();ytdExport()}},true);
window.YTD={ytdModel,ytdDim,ytdCards,ytdText,ytd169,ytdSlides,ytdSheets,ytdParseBase};
if(S.page==='ytd')render(true);
