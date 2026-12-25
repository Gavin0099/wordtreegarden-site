const names = { '圓形':'circle', '正方形':'square', '長方形':'rectangle', '三角形':'triangle' };
const shapeOf = s => names[Object.keys(names).find(k => s.includes(k))];
const choice = (options, predicate) => ({kind:'choice', indexes:options.flatMap((v,i) => predicate(v) ? [i] : [])});
export function solve(block) {
  return block.items.map(item => {
    const f = item.figure ?? block.figure, p = item.prompt, r = item.response;
    const a = f?.items ?? [];
    if (!f && r.type==='choice' && r.multi) {
      const m=p.match(/([^，。]+)放([^，。]+)，不是\1的放([^，。]+)。哪些要放([^？?]+)[？?]/);
      const categories={文具:['橡皮擦','鉛筆','原子筆','尺','剪刀','膠水','筆記本','鋼筆'],水果:['蘋果','香蕉','橘子','葡萄','西瓜','芒果','梨子'],交通工具:['腳踏車','公車','火車','汽車','機車','飛機','船'],衣物:['上衣','褲子','帽子','襪子'],餐具:['碗','盤子','筷子','湯匙','叉子'],動物:['兔子','小貓','小狗']};
      if (m && categories[m[1]] && r.options.every(v=>Object.values(categories).some(xs=>xs.includes(v))) && (m[4]===m[2] || m[4]===m[3])) {
        const members=categories[m[1]];
        return choice(r.options,v=>members.includes(v)===(m[4]===m[2]));
      }
    }
    if (f?.type==='solids' && r.type==='choice' && /彎彎的面碰著斜坡/.test(p) && /滾下去/.test(p)) {
      const hits=a.filter(x=>['cylinder','ball'].includes(x.solid));
      if (r.multi || hits.length===1) return choice(r.options,v=>hits.some(x=>x.label===v));
      return null;
    }
    if (f?.type==='solids' && r.type==='choice') {
      let solids;
      if (/面紙盒.*樣子最像/.test(p)) solids=['cuboid'];
      else if (/斜坡/.test(p) && /放對方向/.test(p) && /滾/.test(p)) solids=['ball','cylinder'];
      else if (/不管怎麼放/.test(p) && /斜坡/.test(p) && /滾/.test(p)) solids=['ball'];
      if (solids) {
        const hits=a.filter(x=>solids.includes(x.solid));
        if (!r.multi && hits.length!==1) return null;
        return choice(r.options,v=>hits.some(x=>x.label===v));
      }
    }
    const cn = {二:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10};
    const frac = n => ({kind:'fraction',numerator:1,denominator:n});
    if (!f && r.type==='fraction') { const m=p.match(/平分成\s*(\d+)\s*段，\s*1\s*段是全部的幾分之幾/); if(m && +m[1]>0) return frac(+m[1]); }
    if (!f && r.type==='number' && /都是全部的[二三四五六七八九十]分之一.*合起來才是全部/.test(p)) { const m=p.match(/都是全部的([二三四五六七八九十])分之一/); return {kind:'number',value:cn[m[1]]}; }
    if (!f && r.type==='choice' && /一樣大.*誰吃得比較多/.test(p)) { const m=p.match(/。(.+?)吃了一個的([二三四五六七八九十])分之一，(.+?)吃了另一個的([二三四五六七八九十])分之一/); if(m && cn[m[2]]!==cn[m[4]]) return choice(r.options,v=>v===(cn[m[2]]<cn[m[4]]?m[1]:m[3])); }
    if (f?.type==='parts' && a.length===1 && r.type==='choice' && /說得對嗎/.test(p)) { const m=p.match(/分成\s*(\d+)\s*份，灰色是\s*(\d+)\s*份，所以灰色是全部的([二三四五六七八九十])分之一/), x=a[0]; if(m && x.sizes.every(v=>v>0) && x.shaded.every(i=>Number.isInteger(i)&&i>=0&&i<x.sizes.length) && new Set(x.shaded).size===x.shaded.length) { const sum=x.sizes.reduce((s,v)=>s+v,0), shaded=x.shaded.reduce((s,i)=>s+x.sizes[i],0); const ok=x.sizes.length===+m[1] && x.shaded.length===+m[2] && Math.abs(shaded/sum-1/cn[m[3]])<1e-9; return choice(r.options,v=>v===(ok?'對':'不對')); } }
    if (f?.type==='solids' && a.length===1 && a[0].solid==='cube' && r.type==='choice' && /說得對嗎/.test(p)) { let m=p.match(/看到\s*(\d+)\s*個面，所以正方體只有\s*(\d+)\s*個面/); if(m) return choice(r.options,v=>v===(+m[2]===6?'對':'不對')); m=p.match(/正方體和長方體都有\s*(\d+)\s*個面/); if(m) return choice(r.options,v=>v===(+m[1]===6?'對':'不對')); }
    if (f?.type==='solids' && a.length===1 && a[0].solid==='cube' && r.type==='choice' && /說得對嗎/.test(p)) {
      let ok; if (/每一條邊都一樣長|每一個面都是正方形/.test(p)) ok=true; else if (/變大以後，邊的數量會變多/.test(p)) ok=false;
      if (ok!==undefined) return choice(r.options,v=>v===(ok?'對':'不對'));
    }
    if (!f && r.type==='choice' && /平分給.*分別得到/.test(p)) {const m=p.match(/(\d+)\s*[^\d，。]+平分給\s*(\d+)\s*個人，分別得到\s*(.+?)。/); if(m){const xs=[...m[3].matchAll(/\d+/g)].map(x=>+x[0]); const ok=xs.length===+m[2] && xs.every(x=>x===+m[1]/+m[2]); return choice(r.options,v=>v===(ok?'對':'不對'));}}
    if (f?.type==='plans' && r.type==='choice' && /盒子比較少/.test(p)) {const n=+p.match(/\d+/)?.[0], xs=f.plans.map(x=>({label:x.label,cap:+x.text.match(/\d+/)?.[0]})); if(n&&xs.every(x=>x.cap>0)){const min=Math.min(...xs.map(x=>Math.ceil(n/x.cap))), hits=xs.filter(x=>Math.ceil(n/x.cap)===min); if(hits.length===1||r.multi) return choice(r.options,v=>hits.some(x=>x.label===v));}}
    if (!f && r.type==='choice' && r.multi && /每\s*\d+\s*.+裝一袋，沒有剩下/.test(p)) {const n=+p.match(/每\s*(\d+)/)[1]; if(n && r.options.every(x=>/^\s*\d+/.test(x))) return choice(r.options,v=>parseInt(v,10)%n===0);}
    if (f?.type==='parts' && r.type==='fraction' && a.length===1) {const x=a[0]; if(x.shaded.length===1 && x.sizes.length && x.sizes.every(s=>s===x.sizes[0])) return frac(x.sizes.length);}
    if (!f && r.type==='fraction') {let m=p.match(/平分成\s*(\d+)\s*份/); if(!m) m=p.match(/(\d+)\s*個人平分一/); if(m && +m[1]>0) return frac(+m[1]); m=p.match(/對摺\s*(\d+)\s*次，每次都對齊/); if(m && +m[1]<30) return frac(2**+m[1]);}
    if (f?.type==='parts' && r.type==='draw' && a.length===1 && /平分成\s*\d+\s*份/.test(p) && ['round','bar'].includes(a[0].whole)) {const n=+p.match(/平分成\s*(\d+)/)[1], m=p.match(/([二三四五六七八九十])分之一/); if(n>1 && m && cn[m[1]]===n) return {kind:'draw',valid:true};}
    if (f?.type==='parts' && r.type==='choice') {let hits; const m=p.match(/([二三四五六七八九十])分之一/); if(m) {const n=cn[m[1]]; hits=a.filter(x=>x.shaded.length && x.shaded.every(i=>i>=0&&i<x.sizes.length) && Math.abs(x.shaded.reduce((s,i)=>s+x.sizes[i],0)/x.sizes.reduce((s,v)=>s+v,0)-1/n)<1e-9);} else if (/灰色部分最大/.test(p) && /一樣大/.test(block.context??'')) {const vals=a.map(x=>x.shaded.reduce((s,i)=>s+x.sizes[i],0)/x.sizes.reduce((s,v)=>s+v,0)); hits=a.filter((x,i)=>vals[i]===Math.max(...vals));} if(hits && (r.multi||hits.length===1)) return choice(r.options,v=>hits.some(x=>x.label===v));}
    if(f?.type==='solids' && a.length===1 && ['cube','cuboid'].includes(a[0].solid) && r.type==='number' && /個分開的/.test(p)) {const m=p.match(/做\s*(\d+)\s*個分開的/); if(m && /幾顆黏土球|幾根竹籤/.test(p)) return {kind:'number',value:+m[1]*(/幾顆黏土球/.test(p)?8:12)};}
    if (!f && r.type==='choice' && /把(.+?)的圖卡放進同一個盒子/.test(p)) {const k=p.match(/把(.+?)的圖卡放進同一個盒子/)[1]; const cats={水果:['香蕉','蘋果','橘子','葡萄','西瓜','芒果','梨子'],餐具:['碗','盤子','筷子','湯匙','叉子']}; if(cats[k] && r.options.every(x=>Object.values(cats).some(xs=>xs.includes(x)))) return choice(r.options,x=>cats[k].includes(x));}
    if (f?.type==='sides' && f.shape==='rectangle' && r.type==='number') {
      const index=/下面/.test(p)?2:/左邊/.test(p)?3:/上面/.test(p)?0:/右邊/.test(p)?1:-1;
      if(index>=0 && f.lengths?.length===4) {
        const value=f.lengths[index] ?? f.lengths[(index+2)%4];
        if(Number.isFinite(value)) return {kind:'number',value};
      }
      return null;
    }
    if (!f && r.type==='number' && /都是全部的.+分之一.*合起來才是全部/.test(p)) {
      const m=p.match(/全部的([一二三四五六七八九十]+)分之一/);
      if(m) {
        const digits={一:1,二:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9};
        const parts=m[1].split('十');
        const n=parts.length===1?digits[parts[0]]:parts.length===2?(parts[0]?digits[parts[0]]:1)*10+(parts[1]?digits[parts[1]]:0):NaN;
        if(Number.isInteger(n)&&n>0) return {kind:'number',value:n};
      }
    }
    if(f?.type==='solids' && r.type==='choice' && /哪一個是長方體/.test(p)) {const hits=a.filter(x=>x.solid==='cuboid'); if(hits.length===1) return choice(r.options,v=>v===hits[0].label);}
    if(f?.type==='solids' && r.type==='choice' && /有圓形的面/.test(p)) {const hits=a.filter(x=>x.solid==='cylinder'); if(r.multi || hits.length===1) return choice(r.options,v=>hits.some(x=>x.label===v)); return null;}
    if(f?.type==='solids' && r.type==='choice' && /長方體比較長，所以頂點比正方體多/.test(p)) return choice(r.options,v=>v==='不對');
    if(r.type==='number') {
      let total, divisor, m;
      if(f?.type==='dots') {total=f.count; m=p.match(/每\s*(\d+)\s*個圈成|平分成\s*(\d+)\s*份/); divisor=+(m?.[1] ?? m?.[2]);}
      else if(f?.type==='array') {total=f.rows*f.cols; m=p.match(/平分給\s*(\d+)\s*個人|每\s*(\d+)\s*顆給/); divisor=+(m?.[1] ?? m?.[2]);}
      else if(f?.type==='table' && /可以裝幾/.test(p)) {const row=f.rows.find(x=>p.startsWith(x[0])); if(row) {total=parseInt(row[1],10); divisor=Number(row[2].match(/\d+/)?.[0]);}}
      else if(!f) {m=p.match(/^(\d+)\s*×\s*（\s*）\s*＝\s*(\d+)/); if(m) {total=+m[2]; divisor=+m[1];} else if(/剛好(?:裝|分)完/.test(p)) {m=p.match(/^(\d+).*?(?:每|平分給)\s*(\d+)/); if(m) {total=+m[1]; divisor=+m[2];}}}
      if(Number.isFinite(total) && divisor>0 && total%divisor===0) return {kind:'number',value:total/divisor};
      if(!f && /鐵絲/.test(p)) {m=p.match(/一邊長\s*(\d+)/); const n=/正方形/.test(p)?4:/三邊一樣長的三角形/.test(p)?3:0; if(m&&n) return {kind:'number',value:+m[1]*n};}
      if(f?.type==='solids' && /分開的正方體/.test(p) && /竹籤/.test(p)) {m=p.match(/做\s*(\d+)\s*個分開的正方體/); if(m) return {kind:'number',value:+m[1]*12};}
    }
    const groups={衣物:['上衣','褲子','裙子','外套','帽子','襪子'],餐具:['湯匙','筷子','叉子','碗','盤子'],交通工具:['火車','公車','汽車','自行車']};
    if (!f && r.type==='choice' && /不同類/.test(p)) {const gs=r.options.map(o=>Object.keys(groups).find(k=>groups[k].includes(o))); if(gs.every(Boolean)) {const counts=gs.map(g=>gs.filter(x=>x===g).length); if(counts.filter(n=>n===1).length===1 && counts.filter(n=>n===3).length===3) return choice(r.options,v=>counts[r.options.indexOf(v)]===1);}}
    if (!f && r.type==='choice' && /圖卡放進同一個盒子/.test(p)) {const k=Object.keys(groups).find(k=>p.includes(k+'的圖卡')); if(k && r.options.every(o=>Object.values(groups).some(g=>g.includes(o)))) return choice(r.options,v=>groups[k].includes(v));}
    if (!f && r.type==='choice' && /第一堆：/.test(p)) {const m=p.match(/第一堆：([^。]+)。\s*第二堆：([^。]+)。/); if(m) {const corner={圓形:false,橢圓形:false,三角形:true,正方形:true,長方形:true,五邊形:true,六邊形:true}; const g=[m[1].split('、'),m[2].split('、')]; if(g.flat().every(x=>corner[x]!==undefined) && g.every(xs=>xs.every(x=>corner[x]===corner[xs[0]])) && corner[g[0][0]]!==corner[g[1][0]]) return choice(r.options,v=>v==='有沒有尖尖的角');}}
    if(f?.type==='shapes' && a.length===1 && r.type==='choice' && a[0].shape==='open' && /是四邊形/.test(p)) return choice(r.options,v=>v==='不對');
    if(!f && r.type==='number' && /鐵絲.*一邊長/.test(p)) {const n=p.match(/(\d+)\s*公分/), s=p.includes('正方形')?4:p.includes('三邊一樣長')?3:p.includes('五邊一樣長')?5:null; if(n&&s&&+n[1]%s===0) return {kind:'number',value:+n[1]/s};}
    if(f?.type==='solids' && a.length===1 && ['cube','cuboid'].includes(a[0].solid) && r.type==='number') {if(/每一面都要貼/.test(p)) {const m=p.match(/(\d+)\s*個盒子/), t=p.match(/貼\s*(\d+)\s*張/); if(m&&t) return {kind:'number',value:6*+m[1]*+t[1]};} if(/黏土球當頂點/.test(p)) {const m=p.match(/做\s*(\d+)\s*個分開/); if(m) return {kind:'number',value:8*+m[1]};} if(/有幾個面/.test(p)) return {kind:'number',value:6}; if(/有幾條邊/.test(p)) return {kind:'number',value:12}; if(/有幾個頂點/.test(p)) return {kind:'number',value:8};}
    if(f?.type==='solids' && r.type==='choice') {let ss=null; if(/是球/.test(p)) ss=['ball']; else if(/是正方體/.test(p)) ss=['cube']; else if(/沒有頂點/.test(p)) ss=['ball','cylinder']; else if(/6\s*個平平的面/.test(p)) ss=['cube','cuboid']; if(ss) {const hits=a.filter(x=>ss.includes(x.solid)); if(r.multi||hits.length===1) return choice(r.options,v=>hits.some(x=>x.label===v)); return null;}}
    if(f?.type==='table' && f.rows.length===1 && r.type==='number' && /最多的比最少的多/.test(p)) {const vals=f.rows[0].slice(1).map(x=>parseInt(x,10)); if(vals.every(Number.isFinite)) return {kind:'number',value:Math.max(...vals)-Math.min(...vals)};}
    const sides={triangle:3,triangle2:3,quad:4,square:4,rectangle:4,trapezoid:4,pentagon:5,hexagon:6};
    if(f?.type==='shapes' && a.length===1 && r.type==='number' && /有幾個角/.test(p) && sides[a[0].shape]) return {kind:'number',value:sides[a[0].shape]};
    if(f?.type==='shapes' && a.length===1 && r.type==='number' && /這個圖形有幾(條邊|個頂點)/.test(p) && sides[a[0].shape]) return {kind:'number',value:sides[a[0].shape]};
    if(f?.type==='shapes' && r.type==='choice' && /哪些是四邊形|哪些圖形剛好有\s*4\s*個頂點/.test(p) && a.every(x=>sides[x.shape])) return choice(r.options,v=>a.some(x=>x.label===v && sides[x.shape]===4));
    if(f?.type==='shapes' && r.type==='number' && /的邊合起來有幾條/.test(p)) {const m=p.match(/^(.+?)和(.+?)的邊/), x=a.find(v=>v.label===m?.[1]), y=a.find(v=>v.label===m?.[2]); if(x&&y&&sides[x.shape]&&sides[y.shape]) return {kind:'number',value:sides[x.shape]+sides[y.shape]};}
    if(f?.type==='shapes' && a.length===1 && r.type==='choice' && /說得對嗎/.test(p) && /四邊形/.test(p)) {const n=sides[a[0].shape] ?? (a[0].shape==='curved'?0:null); if(n!==null) {let ok=n===4; const m=p.match(/有\s*(\d+)\s*條直的邊/); if(m) ok=ok && n===+m[1]; if(/歪歪的，所以不是四邊形/.test(p)) ok=n!==4 && !!a[0].turn; return choice(r.options,v=>v===(ok?'對':'不對'));}}
    if(!f && r.type==='number') {let m=p.match(/排([三四五六]邊形).*一邊用\s*(\d+)\s*根.*排\s*(\d+)\s*個分開的/); const ns={'三邊形':3,'四邊形':4,'五邊形':5,'六邊形':6}; if(m) return {kind:'number',value:ns[m[1]]*+m[2]*+m[3]}; m=p.match(/(三邊一樣長的三角形|正方形).*一邊長\s*(\d+)\s*公分/); if(m) return {kind:'number',value:(m[1]==='正方形'?4:3)*+m[2]};}
    if(f?.type==='solids' && r.type==='choice' && /樣子最像/.test(p)) {const map={'乒乓球':'ball','餅乾盒':'cuboid'}; const k=Object.keys(map).find(x=>p.includes(x)); if(k) {const hits=a.filter(x=>x.solid===map[k]); if(hits.length===1) return choice(r.options,v=>v===hits[0].label);}}
    if(!f && r.type==='choice') {const cats={'文具':['橡皮擦','尺','鉛筆'],'餐具':['碗','盤子','筷子'],'衣物':['襪子'],'玩具':['皮球'],'動物':['小貓','小狗']}; if(/不同類/.test(p)) {const gs=r.options.map(v=>Object.keys(cats).find(k=>cats[k].includes(v))); if(gs.every(Boolean)) {const counts=gs.map(g=>gs.filter(x=>x===g).length); if(counts.filter(x=>x===1).length===1 && counts.filter(x=>x===3).length===3) return choice(r.options,v=>counts[r.options.indexOf(v)]===1);}} const k=Object.keys(cats).find(x=>p.includes(x+'的圖卡')); if(k && r.options.every(v=>Object.values(cats).some(xs=>xs.includes(v)))) return choice(r.options,v=>cats[k].includes(v));}
    if(!f && r.type==='choice' && /第一堆/.test(p)) {const m=p.match(/第一堆：([^。]+)。\s*第二堆：([^。]+)。/); if(m) {const groups=[m[1].split('、'),m[2].split('、')]; const colors=['紅','黃','藍','綠','黑','白']; const c=groups.map(g=>colors.find(x=>g.every(v=>v.startsWith(x+'色')))); if(c.every(Boolean)&&c[0]!==c[1]) return choice(r.options,v=>v==='是什麼顏色'); const air=['飛機','直升機'], land=['公車','火車']; if(groups.every(g=>g.every(x=>air.includes(x))||g.every(x=>land.includes(x))) && air.includes(groups[0][0])!==air.includes(groups[1][0])) return choice(r.options,v=>v==='在天上飛或在地上走');}}
    if (item.figure?.type === 'table' && block.figure?.type === 'shapes') {
      const t=item.figure, row=t.rows.find(x=>x.includes('★')), col=row?.indexOf('★'), s=shapeOf(t.head[col] ?? '');
      if (row && col>0 && s && /灰色|白色/.test(row[0])) return {kind:'number',value:block.figure.items.filter(x=>x.shape===s && !!x.dark===(row[0]==='灰色')).length};
    }
    if(f?.type==='shapes' && r.type==='choice' && /我數過了/.test(p)) {const s=shapeOf(p), m=p.match(/有\s*(\d+)\s*個/); if(s&&m) return choice(r.options,v=>v===(a.filter(x=>x.shape===s).length===+m[1]?'對':'不對'));}
    if(f?.type==='shapes' && r.type==='number' && a.length===1 && a[0].shape==='quad' && /幾條邊|幾個頂點|幾個角/.test(p)) return {kind:'number',value:4};
    if(f?.type==='shapes' && r.type==='choice' && /哪些是三角形/.test(p)) return choice(r.options,v=>a.some(x=>x.label===v && /^triangle/.test(x.shape)));
    if(!f && r.type==='choice' && /邊都是直的/.test(p)) {const m=p.match(/有\s*(\d+)\s*(?:條邊|個頂點|個角)/), names={3:'三角形',4:'四邊形',5:'五邊形',6:'六邊形'}; if(m&&names[m[1]]) return choice(r.options,v=>v===names[m[1]]);}
    if(f?.type==='solids' && r.type==='choice' && /樣子最像/.test(p)) {const objects={'汽水罐':'cylinder','鞋盒':'cuboid','彈珠':'ball'}; const key=Object.keys(objects).find(k=>p.includes(k)); if(key) return choice(r.options,v=>a.some(x=>x.label===v&&x.solid===objects[key]));}
    if(!f && r.type==='choice' && /正方形/.test(p) && /剪開摺線|邊對邊拼/.test(p)) return choice(r.options,v=>v===(/對面的角/.test(p)?'三角形':'長方形'));
    if(!f && r.type==='number' && /一共有幾/.test(p)) {const n=[...p.matchAll(/有\s*(\d+)/g)].map(x=>+x[1]); if(n.length===2) return {kind:'number',value:n[0]+n[1]};}
    if(f?.type==='rows') {const rows=f.rows; if(r.type==='choice' && /最多|最少/.test(p)) {const target=Math[/最多/.test(p)?'max':'min'](...rows.map(x=>x.count)), hits=rows.filter(x=>x.count===target); if(r.multi||hits.length===1) return choice(r.options,v=>hits.some(x=>x.label===v));} if(r.type==='number') {const m=p.match(/(.+?)比(.+?)多幾/), x=rows.find(x=>x.label===m?.[1]), y=rows.find(x=>x.label===m?.[2]); if(x&&y) return {kind:'number',value:x.count-y.count};}}
    if(f?.type==='table' && f.rows.length===1) {const vals=f.head.slice(1).map((label,i)=>({label,value:parseInt(f.rows[0][i+1],10)})); if(vals.every(x=>Number.isFinite(x.value))) {if(r.type==='number' && /一共有/.test(p)) {const hits=vals.filter(x=>p.includes(x.label)); if(hits.length===2) return {kind:'number',value:hits[0].value+hits[1].value};} if(r.type==='choice' && /最少|最多/.test(p)) {const target=Math[/最少/.test(p)?'min':'max'](...vals.map(x=>x.value)), hits=vals.filter(x=>x.value===target); if(r.multi||hits.length===1) return choice(r.options,v=>hits.some(x=>x.label===v));}}}
    if(!f && r.type==='choice') {const categories={衣物:['上衣','褲子','帽子'],文具:['橡皮擦','鉛筆'],水果:['蘋果','香蕉','橘子'],交通工具:['腳踏車','公車','火車'],動物:['兔子','小貓','小狗'],家具:['椅子']}; if(/圖卡/.test(p)) {const k=Object.keys(categories).find(k=>p.includes(k+'的圖卡')); if(k && r.options.every(v=>Object.values(categories).some(xs=>xs.includes(v)))) return choice(r.options,v=>categories[k].includes(v));} if(/其他三個不同類/.test(p)) {const groups=r.options.map(v=>Object.keys(categories).find(k=>categories[k].includes(v))); if(groups.every(Boolean)) {const counts=groups.map(g=>groups.filter(x=>x===g).length); if(counts.filter(n=>n===1).length===1 && counts.filter(n=>n===3).length===3) return choice(r.options,v=>counts[r.options.indexOf(v)]===1);}} if(/東西分成兩堆/.test(p)) {const m=p.match(/第一堆：([^。]+)。\s*第二堆：([^。]+)。/); if(m) {const groups=[m[1].split('、'),m[2].split('、')], feet={'小鳥':2,'公雞':2,'小狗':4,'兔子':4}; if(groups.flat().every(x=>feet[x]!==undefined) && groups.every(g=>g.every(x=>feet[x]===feet[g[0]])) && feet[groups[0][0]]!==feet[groups[1][0]]) return choice(r.options,v=>v==='有幾隻腳'); if(groups.flat().every(x=>/^[大小]/.test(x)) && groups.every(g=>g.every(x=>x[0]===g[0][0])) && groups[0][0][0]!==groups[1][0][0]) return choice(r.options,v=>v==='大或小');}}}
    if (item.figure?.type === 'table' && block.figure?.type === 'shapes') {
      const t=item.figure, col=t.rows[0].indexOf('★'), s=shapeOf(t.head[col] ?? '');
      if (col>=0 && s) return {kind:'number',value:block.figure.items.filter(x=>x.shape===s).length};
    }
    if (f?.type==='cubes' && r.type==='number') {
      const m=p.match(/有\s*(\d+)\s*個積木.*還剩/);
      if (m) return {kind:'number',value:+m[1]-a.reduce((n,x)=>n+x.cells.length,0)};
      const pair=p.match(/(.+?)比(.+?)多用幾個積木/);
      if (pair) {const x=a.find(v=>v.label===pair[1]), y=a.find(v=>v.label===pair[2]); if(x&&y) return {kind:'number',value:x.cells.length-y.cells.length};}
    }
    if (f?.type==='cubes' && r.type==='choice') {
      if (/積木最多/.test(p)) {const max=Math.max(...a.map(x=>x.cells.length)); const hits=a.filter(x=>x.cells.length===max); return hits.length===1?choice(r.options,v=>v===hits[0].label):null;}
      if (/樣子不同.*積木一樣多/.test(p) && a.length===2) {const norm=x=>JSON.stringify(x.cells.map(c=>c.join(',')).sort()); const ok=norm(a[0])!==norm(a[1]) && a[0].cells.length===a[1].cells.length; return choice(r.options,v=>v===(ok?'對':'不對'));}
    }
    if (f?.type==='shapes' && r.type==='number' && /而且是(白色|灰色)/.test(p)) {const s=shapeOf(p), dark=p.includes('灰色'); if(s) return {kind:'number',value:a.filter(x=>x.shape===s && !!x.dark===dark).length};}
    if (f?.type==='shapes' && r.type==='choice' && a.length===2 && a.every(x=>x.shape==='square') && /說得對嗎/.test(p)) {if (/不是正方形/.test(p)) return choice(r.options,v=>v==='不對'); if (/還是正方形/.test(p)) return choice(r.options,v=>v==='對');}
    if (f?.type==='picture' && r.type==='choice' && /比較多/.test(p)) {const counts=r.options.map(o=>a.filter(x=>x.shape===shapeOf(o)).length); if(r.options.every(shapeOf) && counts.filter(x=>x===Math.max(...counts)).length===1) return choice(r.options,v=>counts[r.options.indexOf(v)]===Math.max(...counts)); return null;}
    if (f?.type==='solids' && r.type==='choice') {
      let solids;
      if (/每一面都是平平/.test(p)) solids=['cube','cuboid'];
      else if (/有平平的面/.test(p)) solids=['cube','cuboid','cylinder'];
      else if (/有彎彎的面/.test(p)) solids=['ball','cylinder'];
      else if (/怎麼放都會滾/.test(p)) solids=['ball'];
      else if (/放倒後能直直往前滾.*立起來/.test(p)) solids=['cylinder'];
      else if (/怎麼放都站得穩/.test(p)) solids=['cube','cuboid'];
      else if (/衛生紙捲/.test(p)) solids=['cylinder'];
      else if (/皮球/.test(p)) solids=['ball'];
      if(solids) {const hits=a.filter(x=>solids.includes(x.solid)); if(!r.multi && hits.length!==1) return null; return choice(r.options,v=>hits.some(x=>x.label===v));}
    }
    if (!f && r.type==='number') {const m=p.match(/排(正方形|三角形).*一邊用\s*(\d+)\s*根.*排\s*(\d+)\s*個分開的/); if(m) return {kind:'number',value:(m[1]==='正方形'?4:3)*Number(m[2])*Number(m[3])};}
    if (!f && r.type==='choice' && /從一個角到對面的角畫直線/.test(p)) return choice(r.options,v=>v==='三角形');
    if (f?.type === 'cubes' && r.type === 'number') return {kind:'number', value:a.reduce((n,x)=>n+x.cells.length,0)};
    if (['shapes','picture'].includes(f?.type) && r.type === 'number') {
      const s = shapeOf(p); if (s) return {kind:'number', value:a.filter(x=>x.shape===s).length};
    }
    if (f?.type === 'shapes' && r.type === 'choice') {
      if (/說得對嗎/.test(p) && a.length === 2 && a.every(x=>x.shape?.startsWith('triangle'))) {
        const correct = !/不是三角形/.test(p) && /還是三角形/.test(p);
        if (correct || /不是三角形/.test(p)) return choice(r.options,v=>v===(correct?'對':'不對'));
      }
      if (/最多|最少/.test(p)) {
        const counts = r.options.map(o=>a.filter(x=>x.shape===shapeOf(o)).length);
        if (r.options.some(o=>!shapeOf(o))) return null;
        const target = /最多/.test(p) ? Math.max(...counts) : Math.min(...counts);
        if (counts.filter(n=>n===target).length!==1 && !r.multi) return null;
        return choice(r.options, v=>counts[r.options.indexOf(v)]===target);
      }
      const s=shapeOf(p);
      if (s && /哪一個/.test(p)) return choice(r.options,v=>a.some(x=>x.label===v && x.shape===s));
    }
    if (f?.type === 'pattern' && r.type === 'choice') {
      const hole=a.findIndex(x=>x===null);
      for (let period=1; period<=Math.floor(a.length/2); period++) {
        if (a.every((x,i)=>!x || a.every((y,j)=>!y || i%period!==j%period || x.shape===y.shape))) {
          const s=a.find((x,i)=>x && i%period===hole%period)?.shape;
          if (s) return choice(r.options,v=>shapeOf(v)===s);
        }
      }
    }
    if (f?.type === 'solids' && r.type === 'choice') {
      if (/描一圈/.test(p) && a.length===1) {
        const s={cylinder:'circle',cube:'square'}[a[0].solid];
        if (s) return choice(r.options,v=>shapeOf(v)===s);
      }
      if (/每一面都平平/.test(p)) return choice(r.options,v=>a.some(x=>x.label===v && ['cube','cuboid'].includes(x.solid)));
      if (/斜坡上滾/.test(p)) return choice(r.options,v=>a.some(x=>x.label===v && ['ball','cylinder'].includes(x.solid)));
      if (/牙膏盒/.test(p)) return choice(r.options,v=>a.some(x=>x.label===v && x.solid==='cuboid'));
      if (/奶粉罐/.test(p)) return choice(r.options,v=>a.some(x=>x.label===v && x.solid==='cylinder'));
    }
    return null;
  });
}
