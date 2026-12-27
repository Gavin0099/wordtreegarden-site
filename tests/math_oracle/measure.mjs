export function solve(block) {
 return block.items.map(item => {
  const p=item.prompt, f=item.figure??block.figure, opts=item.response.options??[];
  const choice=labels=>({kind:'choice',indexes:opts.flatMap((x,i)=>labels.includes(x)?[i]:[])});
  const uniqueChoice=labels=>labels.length===1?choice(labels):null;
  // A claimed half hour is false when the displayed hands do not match it.
  if(f?.type==='clock' && item.response.type==='choice') {
   const m=p.match(/我畫的鐘面是\s*(\d+)\s*點半/);
   if(m && Number.isFinite(f.hourHand) && Number.isFinite(f.minuteHand) && +m[1]>=1 && +m[1]<=12 && f.hourHand>=0 && f.hourHand<=12 && f.minuteHand>=0 && f.minuteHand<=12) {
    const correct=Math.abs(f.hourHand%12-(+m[1]%12+0.5))<1e-8 && f.minuteHand===6;
    return uniqueChoice([correct?'對':'不對']);
   }
  }
  // A clock with inconsistent hand positions cannot establish a valid time.
  if(f?.type==='clock' && /畫的鐘面是/.test(p)) {
   if(!Number.isFinite(f.hourHand) || !Number.isFinite(f.minuteHand)) return null;
   if(f.hourHand<0 || f.hourHand>12 || f.minuteHand<0 || f.minuteHand>12) return null;
   const minute=(f.minuteHand%12)*5;
   const hour=((f.hourHand%12)+12)%12;
   if(Math.abs((hour-Math.floor(hour))-minute/60)>1e-8) return null;
  }
  if (!f && item.response.type==='choice') {
   const m=p.match(/今天是\s*(\d+)\s*月\s*(\d+)\s*日，明天是\s*(\d+)\s*月\s*(\d+)\s*日/);
   if(m) {
    const results=[2000,2001].map(y=>{const d=new Date(Date.UTC(y,+m[1]-1,+m[2])); if(d.getUTCMonth()!==+m[1]-1||d.getUTCDate()!==+m[2])return null; d.setUTCDate(d.getUTCDate()+1); return d.getUTCMonth()+1===+m[3]&&d.getUTCDate()===+m[4];});
    return results[0]!==null&&results[0]===results[1]?uniqueChoice([results[0]?'對':'不對']):null;
   }
  }
  if (!f && item.response.type==='choice') {
   const m=p.match(/今天是\s*(\d+)\s*月\s*(\d+)\s*日，後天是\s*(\d+)\s*月\s*(\d+)\s*日/);
   if(m) {
    const results=[2001,2000].map(y=>{const d=new Date(Date.UTC(y,+m[1]-1,+m[2])); if(d.getUTCMonth()!==+m[1]-1||d.getUTCDate()!==+m[2])return null; d.setUTCDate(d.getUTCDate()+2); return d.getUTCMonth()+1===+m[3]&&d.getUTCDate()===+m[4];});
    return results[0]!==null&&results[0]===results[1]?uniqueChoice([results[0]?'對':'不對']):null;
   }
  }
  if(f?.type==='clocks' && /的時候，是哪一個鐘面/.test(p)) {
   const target=p.match(/([^，。]+)的時候，是哪一個鐘面/); if(!target)return null;
   const events=[...p.matchAll(/(\d+)\s*點(半)?([^，。]+)/g)].filter(x=>x[3]===target[1]);
   if(events.length!==1)return null;
   const h=+events[0][1]%12, min=events[0][2]?6:12;
   return uniqueChoice(f.items.filter(x=>x.minuteHand===min && x.hourHand%12===(h+(min===6?0.5:0))%12).map(x=>x.label));
  }
  if(f?.type==='clock' && /我畫的鐘面是/.test(p)) {
   const m=p.match(/我畫的鐘面是\s*(\d+)\s*點(半)?/); if(!m)return null;
   const minute=f.minuteHand%12*5, hour=f.hourHand%12;
   if(!Number.isFinite(minute)||!Number.isFinite(hour)||Math.abs(hour-(Math.floor(hour)+minute/60))>1e-8)return null;
   return uniqueChoice([Math.floor(hour)===+m[1]%12 && minute===(m[2]?30:0)?'對':'不對']);
  }
  if(!f && item.response.type==='number') {
   const m=p.match(/可以倒滿\s*(\d+)\s*個一樣大的(.+?)。已經倒滿\s*(\d+)\s*[^，。]+，還可以倒滿幾/);
   if(m) return +m[1]>=+m[3]?{kind:'number',value:+m[1]- +m[3]}:null;
  }
  if(f?.type==='balance' && /比較大，但是比較輕/.test(p)) {
   const premise=p.match(/([^，。\n]+)比([^，。\n]+)大/);
   const claim=p.match(/「([^，。]+)比較大，但是比較輕/);
   if(!premise || !claim || !['left','right'].includes(f.down)) return null;
   const heavy=f[f.down]?.label, light=f[f.down==='left'?'right':'left']?.label;
   if(!heavy || !light || heavy===light || ![heavy,light].includes(premise[1]) || ![heavy,light].includes(premise[2]) || premise[1]===premise[2] || ![heavy,light].includes(claim[1])) return null;
   return uniqueChoice(opts.filter(x=>x===(claim[1]===premise[1] && claim[1]===light?'對':'不對')));
  }
  if(f?.type==='balance' && /比較大，所以比較重/.test(p)) {
   const premise=p.match(/([^，。\n]+)比([^，。\n]+)大/);
   const claim=p.match(/「([^，。]+)比較大，所以比較重/);
   if(!premise || !claim || claim[1]!==premise[1] || !['left','right'].includes(f.down)) return null;
   const heavy=f[f.down]?.label, light=f[f.down==='left'?'right':'left']?.label;
   if(premise[1]===light && premise[2]===heavy) return uniqueChoice(opts.filter(x=>x==='不對'));
   return null;
  }
  // The balance establishes weight, but labels alone do not establish apparent size.
  if(f?.type==='balance' && /看起來比較大.*但是比.+輕/.test(p)) {
   const m=p.match(/「(.+?)看起來比較大，但是比(.+?)輕/);
   if(!m || !['left','right'].includes(f.down)) return null;
   const heavy=f[f.down]?.label, light=f[f.down==='left'?'right':'left']?.label;
   if(![heavy,light].includes(m[1]) || ![heavy,light].includes(m[2]) || m[1]===m[2]) return null;
   if(m[1]===heavy && m[2]===light) return uniqueChoice(opts.filter(x=>x==='不對'));
   return null; // Weight is correct, but the figure does not establish apparent size.
  }
  if(!f && /的水裝滿，倒進.+沒有滿/.test(p) && /裝得最少|裝得最多/.test(p)){const edges=[...p.matchAll(/([^，。\n]+?)的水裝滿，倒進([^，。\n]+)，[^，。\n]+沒有滿/g)].map(m=>[m[1],m[2]]);const reach=(a,b,seen=new Set())=>a===b||(!seen.has(a)&&(seen.add(a),edges.some(([x,y])=>x===a&&reach(y,b,new Set(seen)))));return uniqueChoice(opts.filter(x=>opts.every(y=>p.includes('最少')?reach(x,y):reach(y,x))));}
  if(f?.type==='cups' && /一定裝得比較多/.test(p)) { const a=f.items; if(a.length!==2)return null; if(a.some(x=>x.big))return choice(['不對']); return choice([a[0].count>a[1].count?'對':'不對']); }
  if(!f && /用一樣重的積木量/.test(p) && /最輕|最重/.test(p)) {const a=opts.map(label=>({label, match:p.match(new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'和\\s*(\\d+)\\s*個積木'))})); if(a.some(x=>!x.match))return null; const v=(p.includes('最輕')?Math.min:Math.max)(...a.map(x=>+x.match[1]));return uniqueChoice(a.filter(x=>+x.match[1]===v).map(x=>x.label));}
  if(f?.type==='balances' && /最輕|最重/.test(p)) {const edges=f.items.filter(x=>['left','right'].includes(x.down)).map(x=>[x[x.down].label,x[x.down==='left'?'right':'left'].label]); const reach=(a,b,seen=new Set())=>a===b||(!seen.has(a)&&(seen.add(a),edges.some(([x,y])=>x===a&&reach(y,b,new Set(seen)))));return uniqueChoice(opts.filter(x=>opts.every(y=>p.includes('最重')?reach(x,y):reach(y,x))));}
  if(f?.type==='balance' && /看起來比較大，所以比.+重/.test(p)){const m=p.match(/「(.+?)看起來比較大，所以比(.+?)重/);if(!m||!['left','right'].includes(f.down))return null;return choice([f[f.down].label===m[1]&&f[f.down==='left'?'right':'left'].label===m[2]?'對':'不對']);}
  if(!f && /銅板一樣重/.test(p) && /比較重/.test(p)){const m=p.match(/「(.+?)和\s*(\d+)\s*個銅板一樣重，(.+?)和\s*(\d+)\s*個同樣的銅板一樣重，所以(.+?)比較重/);if(m)return choice([(m[5]===m[1]&&+m[2]>+m[4])||(m[5]===m[3]&&+m[4]>+m[2])?'對':'不對']);}
  if(!f && /迴紋針一樣重/.test(p) && /積木一樣重/.test(p) && /一定比較重/.test(p))return choice(['不對']);
  if(f?.type==='balance' && item.response.type==='number' && /天平才會平/.test(p)){const m=p.match(/和\s*(\d+)\s*個積木一樣重/);const n=f.right?.units;if(m&&Number.isFinite(n)){const d=+m[1]-n;if(/再放幾個或拿走幾個/.test(p))return {kind:'number',value:Math.abs(d)};if(/再放/.test(p)&&d>=0)return {kind:'number',value:d};if(/拿走/.test(p)&&d<=0)return {kind:'number',value:-d};}return null;}
  if(!f && /最後一天是\s*\d+\s*日/.test(p)){const m=p.match(/(\d+)\s*月的最後一天是\s*(\d+)/);if(m){const d=[31,28,31,30,31,30,31,31,30,31,30,31][+m[1]-1];if(!d||+m[1]===2)return null;return choice([d===+m[2]?'對':'不對']);}}
  if(f?.type==='table' && f.rows.length===1){const data=f.head.slice(1).map((label,i)=>({label,v:parseFloat(f.rows[0][i+1])}));if(data.every(x=>Number.isFinite(x.v))){let m;if((m=p.match(/要一次裝\s*(\d+)\s*杯水/)))return choice(data.filter(x=>x.v>=+m[1]).map(x=>x.label));if((m=p.match(/^(.+?)比(.+?)多裝幾杯/))){const a=data.find(x=>x.label===m[1]),b=data.find(x=>x.label===m[2]);if(a&&b)return {kind:'number',value:a.v-b.v};}if((m=p.match(/^哪些.+?比(.+?)重/))){const x=data.find(x=>x.label===m[1]);if(x)return choice(data.filter(y=>y.v>x.v).map(y=>y.label));}if(/最重的比最輕的重幾個/.test(p))return {kind:'number',value:Math.max(...data.map(x=>x.v))-Math.min(...data.map(x=>x.v))};}}
  if(f?.type==='cups' && /哪兩個容器/.test(p)){const m=p.match(/可以裝\s*(\d+)\s*杯/);if(m){const labels=[];for(let i=0;i<f.items.length;i++)for(let j=i+1;j<f.items.length;j++){const a=f.items[i],b=f.items[j];if(a.count+b.count===+m[1])labels.push(...opts.filter(o=>o===a.label+'和'+b.label||o===b.label+'和'+a.label));}return uniqueChoice(labels);}}
  if(f?.type==='cups' && /一定裝得比較多/.test(p)){if(f.items.some(x=>x.big))return null;return null;}
  if(f?.type==='glasses' && /水面一樣高，所以水一樣多/.test(p)){const [a,b]=f.items;if(a&&b&&a.level===b.level)return choice([a.width===b.width&&a.height===b.height?'對':'不對']);return null;}
  if(!f && /裝滿，倒進.+沒有滿/.test(p)){const edges=[...p.matchAll(/([^，。\n]+?)的水裝滿，倒進([^，。\n]+)，\2沒有滿/g)].map(m=>[m[1],m[2]]);const reach=(a,b,seen=new Set())=>a===b||(!seen.has(a)&&(seen.add(a),edges.some(([x,y])=>x===a&&reach(y,b,new Set(seen)))));return uniqueChoice(opts.filter(x=>opts.every(y=>reach(y,x))));}
  if(f?.type==='balance'){if(f.down==='even'&&item.response.type==='number'){const sides=[f.left,f.right];const x=sides.find(x=>Number.isFinite(x.units));if(x)return {kind:'number',value:x.units};}if(['left','right'].includes(f.down)&&/比較[輕重]/.test(p)){const side=p.includes('比較重')?f.down:(f.down==='left'?'right':'left');return uniqueChoice([f[side].label]);}}
  if(!f && /用一樣重的積木量/.test(p)){const a=[...p.matchAll(/([^。 ，]+)和\s*(\d+)\s*個積木一樣重/g)].map(m=>({label:m[1],v:+m[2]}));if(/最重/.test(p)&&a.length){const max=Math.max(...a.map(x=>x.v));return uniqueChoice(a.filter(x=>x.v===max).map(x=>x.label));}const m=p.match(/([^。 ，]+)比([^。 ，]+)重幾個/);if(m){const x=a.find(x=>x.label===m[1]),y=a.find(x=>x.label===m[2]);if(x&&y)return {kind:'number',value:x.v-y.v};}}
  if(!f && /兩個一起放在天平左邊/.test(p)){const a=[...p.matchAll(/和\s*(\d+)\s*個彈珠一樣重/g)];if(a.length===2)return {kind:'number',value:+a[0][1]+ +a[1][1]};}
  if(!f && /平年的\s*1\s*年有幾天/.test(p)) return {kind:'number',value:365};
  if(!f && /月.*(?:生日|有\s*\d+\s*天)/.test(p) && /說得對嗎/.test(p)){const m=p.match(/(\d+)\s*月\s*(?:有\s*)?(\d+)\s*(日|天)/);if(m){const month=+m[1],day=+m[2],max=[31,28,31,30,31,30,31,31,30,31,30,31][month-1];if(!max)return null;if(month===2&&(day===29||m[3]==='天'))return null;return choice([((m[3]==='日'?day>=1&&day<=max:day===max)?'對':'不對')]);}}
  if(f?.type==='gridshapes') {const a=f.items, area=x=>x.cells.length+(x.halves?.length||0)/2;if(item.response.type==='number'){if(a.length===1&&/半格/.test(p)){const n=area(a[0]);return Number.isInteger(n)?{kind:'number',value:n}:null;}const pair=p.match(/^(.+?)比(.+?)大幾格/);if(pair){const x=a.find(x=>x.label===pair[1]),y=a.find(x=>x.label===pair[2]);if(x&&y)return {kind:'number',value:area(x)-area(y)};}}if(/面積一樣大/.test(p)&&a.length===2)return choice([area(a[0])===area(a[1])?'對':'不對']);if(/菜園最大/.test(p)){const max=Math.max(...a.map(area));return uniqueChoice(a.filter(x=>area(x)===max).map(x=>x.label));}}
  if(f?.type==='floor' && /空白/.test(p)) return {kind:'number',value:f.cols*f.rows-f.filled.length};
  if(!f && /桌.*鋪.*桌.*鋪.*說得對嗎/.test(p)){const nums=[...p.matchAll(/(\d+)\s*張/g)].map(x=>+x[1]);if(nums.length===2){if(/同樣的/.test(p))return choice([nums[0]>nums[1]?'對':'不對']);if(/一定比較大/.test(p))return choice(['不對']);}}
  if(f?.type==='cups'){if(item.response.type==='number'&&f.items.length===1)return {kind:'number',value:f.items[0].count};if(/最多|最少/.test(p)){const v=(p.includes('最多')?Math.max:Math.min)(...f.items.map(x=>x.count));return uniqueChoice(f.items.filter(x=>x.count===v).map(x=>x.label));}}
  if(f?.type==='glasses' && /最多|最少/.test(p) && f.items.every(x=>x.width===f.items[0].width&&x.height===f.items[0].height)){const v=(p.includes('最多')?Math.max:Math.min)(...f.items.map(x=>x.level));return uniqueChoice(f.items.filter(x=>x.level===v).map(x=>x.label));}
  if(!f && /裝滿水，全部倒進空的/.test(p)){const m=p.match(/^(.+?)裝滿水，全部倒進空的(.+?)。/);if(m){const label=/水還流出來/.test(p)?m[1]:/還沒有滿/.test(p)?m[2]:null;if(label)return uniqueChoice([label]);}}
  if(!f && item.response.type==='number' && /多裝幾杯|還可以倒幾杯|還剩下幾碗/.test(p)){const n=[...p.matchAll(/(\d+)\s*(?:杯|碗)/g)].map(x=>+x[1]);if(n.length===2)return {kind:'number',value:n[0]-n[1]};}
  if(!f && item.response.type==='numbers'){const m=p.match(/今天是\s*(\d+)\s*月\s*(\d+)\s*日.*再過\s*(\d+)\s*天/);if(m){const advance=feb=>{let month=+m[1],day=+m[2],n=+m[3];const days=[31,feb,31,30,31,30,31,31,30,31,30,31];if(month<1||month>12||day<1||day>days[month-1])return null;while(n--){if(++day>days[month-1]){day=1;month=month%12+1;}}return [month,day];};const a=advance(28),b=advance(29);return a&&b&&a.join()===b.join()?{kind:'numbers',values:a}:null;}}
  if(!f && item.response.type==='number' && /^\d+\s*年有幾個月/.test(p)) return {kind:'number',value:+p.match(/^\d+/)[0]*12};
  if(!f && item.response.type==='number' && /民國/.test(p)){const t=[...p.matchAll(/民國\s*(\d+)\s*年\s*(\d+)\s*月\s*(\d+)\s*日/g)].map(m=>m.slice(1).map(Number));if(/已經滿幾年/.test(p)&&t.length===2){const [x,y]=t,before=y[1]<x[1]||(y[1]===x[1]&&y[2]<x[2]);return {kind:'number',value:y[0]-x[0]-(before?1:0)};}const a=[...p.matchAll(/民國\s*(\d+)\s*年\s*(\d+)\s*月/g)];if(a.length===2&&a[0][2]===a[1][2])return {kind:'number',value:+a[1][1]- +a[0][1]};}
  if(!f && item.response.type==='choice' && /每個月都剛好有\s*4\s*個星期/.test(p)) return choice(['不對']);
  if(!f && item.response.type==='choice' && /大月.*一定是小月/.test(p)){const a=[...p.matchAll(/(\d+)\s*月/g)].map(x=>+x[1]);if(a.length===2&&[1,3,4,5,6,7,8,9,10,11,12].includes(a[0])&&[1,3,4,5,6,7,8,9,10,11,12].includes(a[1]))return choice([[1,3,5,7,8,10,12].includes(a[0])&&[4,6,9,11].includes(a[1])?'對':'不對']);}
  if(!f && item.response.type==='choice'){const m=p.match(/今天是星期([日一二三四五六]).*再過\s*(\d+)\s*天/);if(m)return uniqueChoice(['星期'+'日一二三四五六'[('日一二三四五六'.indexOf(m[1])+ +m[2])%7]]);}
  if(f?.type==='gridshapes'){if(item.response.type==='number'){const a=f.items.filter(x=>p.startsWith(x.label));if(a.length===1)return {kind:'number',value:a[0].cells.length};}if(item.response.type==='choice'&&/面積最[大小]/.test(p)){const v=f.items.map(x=>x.cells.length), n=(p.includes('最大')?Math.max:Math.min)(...v);return uniqueChoice(f.items.filter(x=>x.cells.length===n).map(x=>x.label));}}
  if(f?.type==='overlap' && /面積比較大/.test(p)){const a=[f.front,f.back], v=a.map(x=>x.width*x.height), max=Math.max(...v);return uniqueChoice(a.filter((x,i)=>v[i]===max).map(x=>x.label));}
  if(!f && item.response.type==='number' && /沒有重疊/.test(p)){let a=[...p.matchAll(/和\s*(\d+)\s*個方格一樣大/g)];if(a.length===2&&/拼起來/.test(p))return {kind:'number',value:+a[0][1]+ +a[1][1]};a=[...p.matchAll(/([^，。]+?)用了\s*(\d+)\s*張/g)];const m=p.match(/([^。]+?)比([^。]+?)大幾張/);if(a.length===2&&m){const x=a.find(t=>t[1]===m[1]),y=a.find(t=>t[1]===m[2]);if(x&&y)return {kind:'number',value:+x[2]- +y[2]};}}
  if(!f && item.response.type==='choice' && /大樹的高大約是/.test(p)){const m=p.match(/大約是\s*(\d+)/);if(m){const v=+m[1];return uniqueChoice(opts.filter(o=>{const cm=v*(o==='公尺'?100:o==='公分'?1:0);return cm>=300&&cm<=2000}));}}
  if(!f && item.response.type==='choice' && /我的身高大約/.test(p)){const m=p.match(/身高大約\s*(\d+)\s*(公尺|公分)/);if(m){const cm=+m[1]*(m[2]==='公尺'?100:1);return choice([cm>=100&&cm<=200?'對':'不對']);}}
  const daysInMonth=m=>[4,6,9,11].includes(m)?30:[1,3,5,7,8,10,12].includes(m)?31:null;
  if(!f && item.response.type==='choice' && /大約/.test(p)) {
   const ranges=[[/水壺/,[10,40]],[/手機/,[6,25]],[/椅子/,[30,120]],[/跑道/,[10000,100000]],[/公車/,[600,2000]],[/課桌/,[40,120]]];
   const range=ranges.find(([re])=>re.test(p))?.[1];
   if(range){const m=p.match(/(\d+)\s*(公尺|公分)/), n=p.match(/大約(?:是|長|高)?\s*(\d+)/); const valid=(v,u)=>{const cm=v*(u==='公尺'?100:1);return cm>=range[0]&&cm<=range[1]}; if(m&&/說得對嗎/.test(p))return choice([valid(+m[1],m[2])?'對':'不對']); if(n)return uniqueChoice(opts.filter(o=>['公尺','公分'].includes(o)&&valid(+n[1],o)));}
  }
  if(f?.type==='table' && /現在是.*最快可以搭到/.test(p)){const m=p.match(/現在是(?:上午|下午)?\s*(\d+)\s*時(?:\s*(\d+)\s*分)?/);if(m){const now=+m[1]*60+ +(m[2]||0);const a=f.head.slice(1).map((label,i)=>{const t=String(f.rows[0][i+1]).match(/(\d+)\s*時(?:\s*(\d+)\s*分)?/);return {label,t:t?+t[1]*60+ +(t[2]||0):NaN}}).filter(x=>x.t>=now);if(a.length){const min=Math.min(...a.map(x=>x.t));return uniqueChoice(a.filter(x=>x.t===min).map(x=>x.label));}return null;}}
  if(f?.type==='clocks' && /畫對了/.test(p)){const m=p.match(/(\d+)\s*時\s*(\d+)\s*分/);if(m){const h=+m[1]%12, min=+m[2];return uniqueChoice(f.items.filter(x=>Math.abs((x.hourHand%12)-(h+min/60)%12)<1e-6 && Math.abs(x.minuteHand%12-min/5)<1e-6).map(x=>x.label));}}
  if(!f && item.response.type==='number') {let m=p.match(/從上午\s*(\d+)\s*時到下午\s*(\d+)\s*時/);if(m)return {kind:'number',value:12+(+m[2]%12)-(+m[1]%12)};m=p.match(/(\d+)\s*月有幾天/);if(m){const d=daysInMonth(+m[1]);return d===null?null:{kind:'number',value:d};}m=p.match(/(\d+)\s*個星期一共有幾天/);if(m)return {kind:'number',value:+m[1]*7};m=p.match(/今天是\s*(\d+)\s*月\s*(\d+)\s*日，\s*(\d+)\s*月\s*(\d+)\s*日.*再過幾天/);if(m&&m[1]===m[3]&&+m[4]>=+m[2])return {kind:'number',value:+m[4]- +m[2]};}
  if(!f && item.response.type==='choice' && /月份是[大小]月/.test(p)){const wanted=p.includes('小月')?30:31;return choice(opts.filter(o=>{const m=o.match(/(\d+)\s*月/);return m&&daysInMonth(+m[1])===wanted}));}
  if(!f && item.response.type==='numbers'){const m=p.match(/今天是\s*(\d+)\s*月\s*(\d+)\s*日，再過\s*(\d+)\s*天/);if(m){let month=+m[1],day=+m[2]+ +m[3],d;while((d=daysInMonth(month))!==null&&day>d){day-=d;month=month%12+1;}return d===null?null:{kind:'numbers',values:[month,day]};}}
  if(f?.type==='calendar' && /下個月第一個星期/.test(p)){const m=p.match(/星期([日一二三四五六])/);if(m){const target='日一二三四五六'.indexOf(m[1]), next=(f.first+f.days)%7;return {kind:'numbers',values:[f.month%12+1,1+(target-next+7)%7]};}}
  if(f?.type==='table' && /生日/.test(block.context||'')){const a=f.head.slice(1).map((label,i)=>{const m=String(f.rows[0][i+1]).match(/(\d+)\s*月\s*(\d+)\s*日/);return {label,month:m?+m[1]:NaN,day:m?+m[2]:NaN}});if(a.some(x=>!Number.isFinite(x.month)))return null;if(/最早/.test(p)){const min=Math.min(...a.map(x=>x.month*100+x.day));return uniqueChoice(a.filter(x=>x.month*100+x.day===min).map(x=>x.label));}if(/小月/.test(p))return choice(a.filter(x=>daysInMonth(x.month)===30).map(x=>x.label));}
  const magnitude=s=>{const m=s.match(/(\d+)\s*(公尺|公分)/);return m?+m[1]*(m[2]==='公尺'?100:1):null;};
  const estimate=s=>/筷子/.test(s)?[15,30]:/手掌/.test(s)?[6,12]:/郵票/.test(s)?[1,5]:/旗竿/.test(s)?[300,2000]:/雜誌/.test(s)?[15,40]:/鉛筆/.test(s)?[8,25]:/教室的門/.test(s)?[150,250]:/教室/.test(s)?[500,1500]:null;
  if(!f && item.response.type==='choice' && /大約/.test(p)) {
   const range=estimate(p), n=p.match(/大約(?:是|長|高)\s*(\d+)/);
   if(range && /說得對嗎/.test(p)){const v=magnitude(p);if(v!==null)return choice([v>=range[0]&&v<=range[1]?'對':'不對']);}
   if(range && n && opts.every(x=>/^(公尺|公分)$/.test(x))) return uniqueChoice(opts.filter(x=>{const v=+n[1]*(x==='公尺'?100:1);return v>=range[0]&&v<=range[1]}));
   if(range && /是多少/.test(p)) return uniqueChoice(opts.filter(x=>{const v=magnitude(x);return v!==null&&v>=range[0]&&v<=range[1]}));
  }
  if(!f && item.response.type==='number' && /已經走了.*還要走/.test(p)){const a=[...p.matchAll(/(\d+)\s*公尺/g)].map(x=>+x[1]);if(a.length===2&&a[0]>=a[1])return {kind:'number',value:a[0]-a[1]};}
  if(f?.type==='table' && /兩根.*接起來.*剛好是/.test(p)){const target=magnitude(p);const data=f.head.slice(1).map((label,i)=>({label,v:magnitude(f.rows[0][i+1])}));if(target!==null&&data.every(x=>x.v!==null))return uniqueChoice(opts.filter(o=>data.some((a,i)=>data.some((b,j)=>i<j && (o===a.label+'和'+b.label||o===b.label+'和'+a.label)&&a.v+b.v===target))));}
  if(f?.type==='clock' && item.response.type==='numbers' && /幾時幾分/.test(p) && Number.isFinite(f.hourHand)&&Number.isFinite(f.minuteHand))return {kind:'numbers',values:[Math.floor(f.hourHand)%12||12,Math.round(f.minuteHand*5)%60]};
  if(f?.type==='clock' && item.response.type==='draw'){const m=p.match(/畫出\s*(\d+)\s*時\s*(\d+)\s*分/);if(m&&+m[1]>=1&&+m[1]<=12&&+m[2]<60)return {kind:'draw',valid:true};}
  if(f?.type==='clock' && /說得對嗎/.test(p)){const m=p.match(/現在是\s*(\d+)\s*時\s*(\d+)\s*分/);if(m&&Number.isFinite(f.hourHand)&&Number.isFinite(f.minuteHand))return choice([(Math.floor(f.hourHand)%12||12)===+m[1]&&Math.round(f.minuteHand*5)%60===+m[2]?'對':'不對']);}
  if(!f && item.response.type==='number'){let m=p.match(/長針指著數字\s*(\d+).*幾分/);if(m&&+m[1]>=1&&+m[1]<=12)return {kind:'number',value:(+m[1]%12)*5};m=p.match(/(\d+)\s*分時，長針指著哪一個數字/);if(m&&+m[1]<60&&+m[1]%5===0)return {kind:'number',value:+m[1]/5||12};m=p.match(/(上午|下午)\s*(\d+)\s*時開始.*?(上午|下午)\s*(\d+)\s*時結束/);if(m){const t=(h,period)=>(+h%12)+(period==='下午'?12:0);const d=t(m[4],m[3])-t(m[2],m[1]);if(d>=0)return {kind:'number',value:d};}}
  if(!f && /長針從\s*12\s*走一圈回到\s*12.*短針從/.test(p)){const m=p.match(/短針從\s*(\d+)\s*走到/);if(m&&+m[1]>=1&&+m[1]<=12)return uniqueChoice(opts.filter(x=>x.trim()===String(+m[1]%12+1)));}
  if(f?.type==='table' && /現在是.*最快可以搭到/.test(p)){const m=p.match(/現在是.*?(\d+)\s*時\s*(\d+)\s*分/);if(m){const now=+m[1]*60+ +m[2], a=f.head.slice(1).map((label,i)=>{const t=f.rows[0][i+1].match(/(\d+)\s*時\s*(\d+)\s*分/);return {label,t:t?+t[1]*60+ +t[2]:NaN}}).filter(x=>x.t>=now);if(a.length){const min=Math.min(...a.map(x=>x.t));return uniqueChoice(a.filter(x=>x.t===min).map(x=>x.label));}return null;}}
  const cm=s=>{const a=[...s.matchAll(/(\d+)\s*(公尺|公分)/g)]; return a.length?a.reduce((t,x)=>t+ +x[1]*(x[2]==='公尺'?100:1),0):null;};
  if(!f && item.response.type==='compare' && /公尺|公分/.test(item.response.left+item.response.right)){const a=cm(item.response.left),b=cm(item.response.right); if(a!==null&&b!==null)return {kind:'compare',value:a>b?'>':a<b?'<':'='};}
  if(!f && item.response.type==='number') {
   let x=p.match(/^(\d+)\s*(公尺|公分)\s*＝.*(公尺|公分)/); if(x){const v=+x[1]*(x[2]==='公尺'?100:1)/(x[3]==='公尺'?100:1);return Number.isInteger(v)?{kind:'number',value:v}:null;}
   const ns=[...p.matchAll(/(\d+)\s*(公尺|公分)/g)]; if(ns.length===2&&ns[0][2]===ns[1][2]){if(/一共/.test(p))return {kind:'number',value:+ns[0][1]+ +ns[1][1]};if(/剩下|比.+高幾/.test(p))return {kind:'number',value:+ns[0][1]- +ns[1][1]};}
  }
  if(!f && item.response.type==='numbers' && item.response.units?.join()==='公尺,公分') {const parts=p.split(/[，。]/).map(cm).filter(x=>x!==null);let v;if(parts.length===1&&/是幾公尺/.test(p))v=parts[0];else if(parts.length===2&&/接起來|剩下/.test(p))v=/接起來/.test(p)?parts[0]+parts[1]:parts[0]-parts[1];if(v!==undefined&&v>=0)return {kind:'numbers',values:[Math.floor(v/100),v%100]};}
  if(!f && item.response.type==='choice' && /說得對嗎/.test(p)){const x=p.match(/(\d+\s*(?:公尺|公分))比\s*(\d+\s*(?:公尺|公分))([長短])/);if(x){let ok=x[3]==='長'?cm(x[1])>cm(x[2]):cm(x[1])<cm(x[2]);if(/因為/.test(p)) {const r=p.match(/因為\s*(\d+)\s*比\s*(\d+)\s*([大小])/);if(!r||x[1].match(/公尺|公分/)[0]!==x[2].match(/公尺|公分/)[0])ok=false;else ok&&=r[3]==='大'?+r[1]>+r[2]:+r[1]<+r[2];}return choice([ok?'對':'不對']);}}
  if(!f && item.response.type==='choice' && /大約是/.test(p)){let range=/湯匙/.test(p)?[10,25]:/椅子.*高/.test(p)?[30,60]:null;if(range){const a=opts.filter(o=>cm(o)!==null&&cm(o)>=range[0]&&cm(o)<=range[1]);return a.length===1?choice(a):null;}const n=+(p.match(/大約是\s*(\d+)/)?.[1]??0);let bounds=/教室.*長/.test(p)?[500,1500]:/門.*高/.test(p)?[150,250]:/鞋子.*長/.test(p)?[10,40]:null;if(bounds){const a=opts.filter(o=>{const v=n*(o==='公尺'?100:o==='公分'?1:0);return v>=bounds[0]&&v<=bounds[1]});return a.length===1?choice(a):null;}}
  if(f?.type==='gridpaths' && /哪一條比較長/.test(p) && f.items.length===2){const len=x=>x.points.slice(1).reduce((s,q,i)=>s+Math.abs(q[0]-x.points[i][0])+Math.abs(q[1]-x.points[i][1]),0);const [a,b]=f.items;return choice([len(a)===len(b)?'一樣長':`${len(a)>len(b)?a.label:b.label}比較長`]);}
  if(f?.type==='table' && f.rows.length===1 && /公尺|公分/.test(f.rows[0].join(' '))){const data=f.head.slice(1).map((label,i)=>({label,value:cm(f.rows[0][i+1])}));if(data.every(x=>x.value!==null)){if(/最遠/.test(p)){const max=Math.max(...data.map(x=>x.value)),a=data.filter(x=>x.value===max);return a.length===1?choice([a[0].label]):null;}if(item.response.type==='number'){const a=data.filter(x=>p.startsWith(x.label));if(a.length===1)return {kind:'number',value:a[0].value};}if(/以上才能玩/.test(p)){const threshold=cm(p);if(threshold!==null)return choice(data.filter(x=>x.value>=threshold).map(x=>x.label));}}}
  if(f?.type==='clocks' && /同一天早上.*最[早晚]/.test(p)){const a=f.items.map(x=>({label:x.label,t:(Math.floor(x.hourHand)%12||12)*60+x.minuteHand%12*5}));const v=(p.includes('最早')?Math.min:Math.max)(...a.map(x=>x.t));const matches=a.filter(x=>x.t===v);return matches.length===1?choice([matches[0].label]):null;}
  let m;
  if(!f && (m=p.match(/長針指著\s*6.*短針在\s*(\d+)\s*和\s*(\d+)\s*的中間/))) return choice([`${m[1]} 點半`]);
  if(f?.type==='calendar' && (m=p.match(/(\d+)\s*日以後，是星期([日一二三四五六])/))) {let d=+m[1]+1; while((f.first+d-1)%7!=='日一二三四五六'.indexOf(m[2])) d++; return d<=f.days?{kind:'numbers',values:[f.month,d]}:null;}
  if(f?.type==='segment' && item.response.type==='number') return {kind:'number',value:f.cm};
  if(!f && item.response.type==='draw' && /畫一條\s*\d+\s*公分的線段/.test(p)) return {kind:'draw',valid:true};
  if(f?.type==='ruler') {
   const a=f.items, length=x=>x.to-x.from;
   if(!a.length && /最多可以量/.test(p)) return {kind:'number',value:f.to-f.from};
   if(item.response.type==='number') {if(a.length===1) return {kind:'number',value:length(a[0])}; const pair=a.flatMap(x=>a.filter(y=>p.includes(`${x.label}比${y.label}長`)).map(y=>[x,y])); if(pair.length===1) return {kind:'number',value:length(pair[0][0])-length(pair[0][1])};}
   if(item.response.type==='choice' && /最長/.test(p)) {const max=Math.max(...a.map(length)), found=a.filter(x=>length(x)===max); return found.length===1?choice([found[0].label]):null;}
   if(item.response.type==='choice' && (m=p.match(/「(.+?)長\s*(\d+)\s*公分/))) {const x=a.find(x=>x.label===m[1]); if(x) return choice([length(x)===+m[2]?'對':'不對']);}
  }
  if(f?.type==='table' && /長高最多/.test(p) && f.rows.length===1) {const vals=f.rows[0].slice(1).map(parseFloat); const scores=opts.map(o=>{const parts=o.split('到'); const i=f.head.indexOf(parts[0]),j=f.head.indexOf(parts[1]); return i>0&&j>0?vals[j-1]-vals[i-1]:NaN;}); if(scores.some(Number.isNaN)) return null; const max=Math.max(...scores); return scores.filter(v=>v===max).length===1?choice([opts[scores.indexOf(max)]]):null;}
  if(!f && item.response.type==='number') {const n=[...p.matchAll(/(?:長|高)\s*(\d+)\s*公分/g)].map(x=>+x[1]); if(n.length===2 && /接起來.*沒有重疊.*一共長/.test(p)) return {kind:'number',value:n[0]+n[1]}; if(n.length===2 && /相差/.test(p)) return {kind:'number',value:Math.abs(n[0]-n[1])}; if(n.length===2 && /比.+高幾公分/.test(p)) return {kind:'number',value:n[0]-n[1]};}
  if(!f && item.response.type==='choice' && /大約是多少/.test(p)) {const ranges=/圖畫書/.test(p)?[10,40]:/新鉛筆/.test(p)?[10,25]:/橡皮擦/.test(p)?[2,8]:null; if(ranges){const a=opts.filter(o=>{const v=parseFloat(o);return v>=ranges[0]&&v<=ranges[1]});return a.length===1?choice(a):null;}}
  if(f?.type==='clock' && /有沒有趕上/.test(p) && (m=p.match(/上午\s*(\d+)\s*時\s*(\d+)\s*分/))) {const actual=(Math.floor(f.hourHand)%12)*60+f.minuteHand*5, target=(+m[1]%12)*60+ +m[2]; return choice([actual<=target?'趕上了':'太晚了']);}
  if(f?.type==='clocks' && /時間最[早晚]/.test(p)) {const val=x=>(Math.floor(x.hourHand)%12)*60+x.minuteHand*5, vs=f.items.map(val), t=(p.includes('最晚')?Math.max:Math.min)(...vs), a=f.items.filter(x=>val(x)===t);return a.length===1?choice([a[0].label]):null;}
  const extreme=(a,key,max)=>{const v=(max?Math.max:Math.min)(...a.map(key)), b=a.filter(x=>key(x)===v); return b.length===1?choice(b.map(x=>x.label)):null;};
  const clockTime=x=>(Math.floor(x.hourHand)%12||12)*60+(x.minuteHand===6?30:0);
  const parseTime=s=>{const m=s.match(/(\d+)\s*(?:點|時)(?:\s*(半|\d+\s*分))?/); return m?(+m[1]%12||12)*60+(m[2]==='半'?30:parseInt(m[2]||'0',10)):null;};
  const table=block.figure;
  if(table?.type==='table' && /活動/.test(p) && (f?.type==='clock'||/最早/.test(p))) {
   const a=table.head.slice(1).map((label,i)=>({label,time:parseTime(table.rows[0][i+1])}));
   if(a.some(x=>x.time===null)) return null;
   if(f?.type==='clock') {const matches=a.filter(x=>x.time===clockTime(f)); return matches.length===1?choice(matches.map(x=>x.label)):null;}
   return extreme(a,x=>x.time,false);
  }
  if(f?.type==='clocks' && /最早|最晚/.test(p)) return extreme(f.items,clockTime,p.includes('最晚'));
  if(!f && /短針指著.*下一個數/.test(p)) {const m=p.match(/短針指著\s*(\d+)\s*的下一個數/); if(m&&/長針指著\s*12/.test(p)) return choice([`${+m[1]%12+1} 點`]);}
  const weekdays='日一二三四五六';
  if(!f && item.response.type==='choice') {
   let m; const only=ok=>choice(item.response.options.filter(o=>{const t=o.match(/^(\d+) 月(?: (\d+) 日)?$/); return t&&ok(+t[1],+t[2]);}));
   if((m=p.match(/今天是 (\d+) 月 (\d+) 日，(昨天|明天)是幾月幾日/))) return only((a,b)=>a===+m[1]&&b===+m[2]+(m[3]==='明天'?1:-1));
   if((m=p.match(/昨天是 (\d+) 月 (\d+) 日，明天是 (\d+) 月 (\d+) 日/))) return choice([m[1]===m[3]&&+m[4]-+m[2]===2?'對':'不對']);
   if((m=p.match(/比 (\d+) 月 (\d+) 日晚，比 (\d+) 月 (\d+) 日早/))) return only((a,b)=>a*100+b>+m[1]*100+ +m[2]&&a*100+b<+m[3]*100+ +m[4]);
   if((m=p.match(/這個月有 (\d+) 天，下個月也?有 (\d+) 天/))) return only(a=>daysInMonth(a)===+m[1]&&daysInMonth(a%12+1)===+m[2]);
  }
  if(!f && item.response.type==='number' && /每天都|個星期又/.test(p)) {let m=p.match(/(\d+) 月和 (\d+) 月每天/); if(m) return {kind:'number',value:daysInMonth(+m[1])+daysInMonth(+m[2])}; m=p.match(/(\d+) 個星期又 (\d+) 天。一共是幾天/); if(m) return {kind:'number',value:+m[1]*7+ +m[2]};}
  if(!f && /今天是星期/.test(p)) {const m=p.match(/今天是星期([日一二三四五六]).*?(昨天|前天|明天|後天)/); if(m) return choice(['星期'+weekdays[(weekdays.indexOf(m[1])+({昨天:-1,前天:-2,明天:1,後天:2}[m[2]])+7)%7]]);}
  if(f?.type==='calendar') {
   const weekday=d=>(f.first+d-1)%7, label=d=>'星期'+weekdays[weekday(d)];
   let m;
   if(/下個月的\s*1\s*日/.test(p)) return choice([label(f.days+1)]);
   if(/★/.test(p) && f.hidden?.length===1) return item.response.type==='number'?{kind:'number',value:f.hidden[0]}:choice([label(f.hidden[0])]);
   if((m=p.match(/第\s*(\d+)\s*個星期([日一二三四五六])/))) {const d=1+(weekdays.indexOf(m[2])-f.first+7)%7+7*(+m[1]-1); return d<=f.days?{kind:'numbers',values:[f.month,d]}:null;}
   if((m=p.match(/有幾個星期([日一二三四五六])/))) {const d=1+(weekdays.indexOf(m[1])-f.first+7)%7; return {kind:'number',value:1+Math.floor((f.days-d)/7)};}
   if((m=p.match(/(\d+)\s*日是星期([日一二三四五六])，再過\s*(\d+)\s*天也是星期([日一二三四五六])/))) return choice([weekday(+m[1])===weekdays.indexOf(m[2]) && weekday(+m[1]+ +m[3])===weekdays.indexOf(m[4])?'對':'不對']);
   if((m=p.match(/(\d+)\s*月\s*(\d+)\s*日/))) {let d=+m[2]; if(+m[1]!==f.month) return null; if(/前一天/.test(p)) d--; if(/後一天/.test(p)) d++; const n=p.match(/再過\s*(\d+)\s*天/); if(n) d+=+n[1]; if(item.response.type==='choice') return choice([label(d)]); if(item.response.type==='numbers') {let month=f.month; if(d>f.days){d-=f.days; month=month%12+1;} if(d<1) return null; return {kind:'numbers',values:[month,d]};}}
  }
  if(f?.type==='clock' && item.response.type==='choice') {
   const t=clockTime(f); let m;
   if(/開始了嗎/.test(p)) {m=p.match(/早上\s*(\d+\s*點(?:半)?)/); const start=m&&parseTime(m[1]); if(start!==null&&start!==false) return choice([t>=start?'已經開始':'還沒開始']);}
   if(/說得對嗎/.test(p) && (m=p.match(/現在是\s*(\d+\s*點(?:半)?)/))) return choice([t===parseTime(m[1])?'對':'不對']);
   if(/有沒有趕上/.test(p) && (m=p.match(/上午\s*(\d+\s*時\s*\d+\s*分)/))) return choice([t<=parseTime(m[1])?'趕上了':'太晚了']);
  }
  if(f?.type==='gridpaths') {
   const length=x=>x.points.slice(1).reduce((s,q,i)=>s+Math.abs(q[0]-x.points[i][0])+Math.abs(q[1]-x.points[i][1]),0);
   if(f.items.length===1&&item.response.type==='number') return {kind:'number',value:length(f.items[0])};
   if(/最短|最長/.test(p)) return extreme(f.items,length,p.includes('最長'));
  }
  if(f?.type==='wires'&&p.includes('最長')) return extreme(f.items,x=>x.points.slice(1).reduce((s,q,i)=>s+Math.hypot(q[0]-x.points[i][0],q[1]-x.points[i][1]),0),true);
  if(f?.type==='units'&&item.response.type==='choice'&&/接起來一樣長/.test(p)) {const x=f.items[0], n=p.match(/和\s*(\d+)\s*個/); if(n) return choice([x.gap===0&&x.count===+n[1]?'對':'不對']);}
  if(f?.type==='clock') {
   if(item.response.type==='draw') return /畫出\s*\d+\s*點(?:半)?/.test(p)?{kind:'draw',valid:true}:null;
   if(f.minuteHand===12&&item.response.type==='number') return {kind:'number',value:f.hourHand||12};
   if(item.response.type==='choice'&&[6,12].includes(f.minuteHand)) {const h=Math.floor(f.hourHand)%12||12; return choice([`${h} 點${f.minuteHand===6?'半':''}`]);}
  }
  if(f?.type==='clocks') {const m=p.match(/(\d+)\s*點(半)?/); if(m) {const h=+m[1]%12, minute=m[2]?6:12; return choice(f.items.filter(x=>x.hourHand%12===(h+(m[2]?0.5:0))%12&&x.minuteHand===minute).map(x=>x.label));}}
  if(f?.type==='table'&&f.rows.length===1) {
   const data=f.head.slice(1).map((label,i)=>({label,value:parseFloat(f.rows[0][i+1])}));
   const threshold=p.match(/比\s*(\d+)\s*[^，。？]*長/);
   if(threshold&&item.response.type==='choice') return choice(data.filter(x=>x.value>+threshold[1]).map(x=>x.label));
   const m=p.match(/^(.+?)比(.+?)長幾/); if(m) {const a=data.find(x=>x.label===m[1]),b=data.find(x=>x.label===m[2]); if(a&&b) return {kind:'number',value:a.value-b.value};}
  }
  if(!f&&item.response.type==='number') {const m=[...p.matchAll(/和\s*(\d+)\s*個[^，。]+?一樣長/g)]; if(m.length===2&&/長幾個/.test(p)) return {kind:'number',value:+m[0][1]- +m[1][1]};}
  if(!f&&item.response.type==='choice') {
   const m=p.match(/和(.+?)一樣長。拿.+?去比，.+?比(.+?)還(長|短)/); if(m) return choice([m[3]==='長'?m[1]:m[2]]);
   if(/說得對嗎/.test(p)) {const n=[...p.matchAll(/和\s*(\d+)\s*(個|支)([^，。]+?)一樣長/g)]; if(n.length===2) {const same=n[0][2]===n[1][2]&&(n[1][3]===`同樣的${n[0][3]}`||n[0][3]===n[1][3]); if(!same) return choice(['不對']); if(/所以.+?比較長/.test(p)) return choice([+n[0][1]>+n[1][1]?'對':'不對']);}}
  }
  if(['bars','stand','units'].includes(f?.type)) {
   const a=f.items, key=x=>f.type==='bars'?x.length:f.type==='stand'?x.height:x.count;
   if(f.type==='units'&&item.response.type==='number'&&a.length===1) return {kind:'number',value:a[0].count};
   if(f.type==='stand'&&p.includes('說：')) {
    let m=p.match(/「(.+?)站在箱子上，所以不能只看頭頂來比高矮/);
    if(m) {const x=a.find(x=>x.label===m[1]); return x?choice([x.base>0?'對':'不對']):null;}
    m=p.match(/^(.+?)說：「我的頭頂比較高，所以我比較高/);
    if(m&&a.length===2) {const x=a.find(x=>x.label===m[1]), y=a.find(x=>x.label!==m[1]); return x&&y?choice([x.base+x.height>y.base+y.height&&x.height>y.height?'對':'不對']):null;}
   }
   const ref=a.find(x=>p.includes('比'+x.label));
   if(ref&&/比.+[短長高矮]/.test(p)) {const greater=/比.+[長高]/.test(p); return choice(a.filter(x=>greater?key(x)>key(ref):key(x)<key(ref)).map(x=>x.label));}
   if(/最長|最高/.test(p)) return extreme(a,key,true);
   if(/最短|最矮/.test(p)) return extreme(a,key,false);
  }
  if(f?.type==='wires') {
   const length=x=>x.points.slice(1).reduce((s,q,i)=>s+Math.hypot(q[0]-x.points[i][0],q[1]-x.points[i][1]),0);
   if(p.includes('直的線')) return choice(f.items.filter(x=>{const pts=x.points, first=pts[0], last=pts.at(-1); return pts.every(q=>Math.abs((q[0]-first[0])*(last[1]-first[1])-(q[1]-first[1])*(last[0]-first[0]))<1e-8);}).map(x=>x.label));
   if(p.includes('最短')) return extreme(f.items,length,false);
  }
  if(!f&&p.includes('要怎麼做')) {const a=opts.filter(x=>/一端對齊/.test(x)); return a.length===1?choice(a):null;}
  if(!f&&/最長|最短/.test(p)) {
   const edges=[]; for(const line of p.split(/[。\n]/)) {const m=line.match(/^(.+?)比(.+?)(長|短)$/); if(m) edges.push(m[3]==='長'?[m[1],m[2]]:[m[2],m[1]]);}
   const reach=(a,b,seen=new Set())=>a===b||(!seen.has(a)&&(seen.add(a),edges.some(([x,y])=>x===a&&reach(y,b,new Set(seen)))));
   const a=opts.filter(x=>opts.every(y=>x===y||(/最長/.test(p)?reach(x,y):reach(y,x)))); return a.length===1?choice(a):null;
  }
  return null;
 });
}
