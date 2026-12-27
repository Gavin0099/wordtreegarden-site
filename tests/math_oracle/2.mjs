import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

function expression(s) {
  if (typeof s === 'number') return s;
  if (typeof s !== 'string') return null;
  const t = s.replace(/\s/g, '').replace(/＋/g, '+').replace(/－/g, '-').replace(/×/g, '*');
  if (!/^\d+(?:[+*-]\d+)*$/.test(t)) return null;
  const terms = t.match(/[+-]?[^+-]+/g);
  return terms.reduce((a, term) => {
    const sign = term[0] === '-' ? -1 : 1;
    return a + sign * term.replace(/^[+-]/, '').split('*').reduce((x, y) => x * Number(y), 1);
  }, 0);
}

export function solve(block) {
  return block.items.map(item => {
    const p = item.prompt, r = item.response, f = item.figure ?? block.figure;
    const n = [...p.matchAll(/\d+/g)].map(x => Number(x[0]));
    const answer = value => Number.isInteger(value) ? {kind:'number', value} : null;
    const round100 = x => Math.round(x / 100) * 100;
    const choice = ids => (r.multi || ids.length === 1) ? {kind:'choice', indexes:ids} : null;
    if (r.type === 'number' && /最接近的整百/.test(p) && /賣出/.test(p)) {
      const sold = p.match(/賣出\s*(\d+)\s*([^，。\d]+)/);
      const asked = p.match(/，([^，。]+?)大約還有/);
      if (!sold || !asked) return null;
      const quantities = [...p.slice(0, sold.index).matchAll(/(\d+)\s*([^，。\d和]+)/g)];
      const matches = quantities.filter(x => x[2].trim() === sold[2].trim());
      if (matches.length !== 1 || !sold[2].trim().endsWith(asked[1].trim())) return null;
      return answer(round100(+matches[0][1]) - round100(+sold[1]));
    }
    if (r.type==='number' && f?.type==='prices' && /整百估算/.test(p)) {
      const m=p.match(/買(.+?)和(.+?)，/);
      if (!m) return null;
      const selected=m.slice(1).map(name=>f.items.find(x=>x.name===name.trim()));
      return selected.every(Boolean) ? answer(selected.reduce((s,x)=>s+round100(x.price),0)) : null;
    }
    if (r.type === 'number' && /最接近的整百/.test(p) && /想買/.test(p)) {
      const prefix = p.split('。')[0];
      const entries = [...prefix.matchAll(/(?:^|，)\s*([^，。\d]+?)\s*(\d+)\s*元/g)].map(m => ({name:m[1].trim(), price:+m[2]}));
      const wanted = p.match(/想買(.+?)。/);
      if (wanted && entries.length) {
        const names = wanted[1].split('和').map(x=>x.trim());
        const selected = names.map(name=>entries.find(x=>x.name===name));
        if (names.length===2 && selected.every(Boolean)) return answer(selected.reduce((s,x)=>s+round100(x.price),0));
      }
      return null;
    }
    if (r.type === 'number' && /最接近的整百/.test(p) && /(?:發出|用掉)/.test(p)) {
      const used = p.match(/(?:發出|用掉)\s*(\d+)\s*([^，。\d]+)/);
      if (used) {
        const prior = p.slice(0, used.index);
        const quantities = [...prior.matchAll(/(\d+)\s*([^，。\d和]+(?:和(?!\s*\d)[^，。\d]+)?)/g)];
        const matches = quantities.filter(x=>x[2].trim()===used[2].trim());
        if (matches.length===1) return answer(round100(+matches[0][1])-round100(+used[1]));
      }
      return null;
    }
    if (r.type==='choice' && /說得對嗎/.test(p) && /還剩/.test(p) && n.length===4 && r.options.includes('對') && r.options.includes('不對'))
      return choice([r.options.indexOf(n[0]-n[1]-n[2]===n[3] ? '對' : '不對')]);
    if (r.type==='choice' && f?.type==='plans' && /買法買到的.+比較多/.test(p)) {
      const totals=f.plans.map(x=>{const m=x.text.match(/^一[^\d]+\s*(\d+)\s*個.+，買\s*(\d+)\s*[^\d]+$/);return m ? +m[1]* +m[2] : NaN;});
      if (totals.some(x=>!Number.isFinite(x))) return null;
      const max=Math.max(...totals), ids=r.options.flatMap((o,i)=>{const j=f.plans.findIndex(x=>x.label===o);return j>=0 && totals[j]===max?[i]:[]});
      return choice(ids);
    }
    if (r.type === 'choice' && /兩樣都想買/.test(p) && /不用算出剛好的錢，就知道不夠/.test(p) && n.length === 3 && r.options.includes('對') && r.options.includes('不對')) {
      return choice([r.options.indexOf(n[0] + n[1] > n[2] ? '對' : '不對')]);
    }
    if (r.type==='number' && /^\d+ 最接近幾百？$/.test(p)) return answer(round100(n[0]));
    if (r.type==='choice' && /相差不到\s*\d+/.test(p) && n.length===2) return choice(r.options.flatMap((o,i)=>/^\d+$/.test(o) && Math.abs(+o-n[0])<n[1]?[i]:[]));
    if (r.type==='number' && /看成最接近的整百/.test(p)) {
      if (f?.type==='prices') { const names=f.items.filter(x=>p.includes(x.name)); if(names.length===2) return answer(names.reduce((s,x)=>s+round100(x.price),0)); }
      if(n.length===2) { if(/用掉|還有/.test(p) || /－/.test(p)) return answer(round100(n[0])-round100(n[1])); if(/＋|兩樣都買/.test(p)) return answer(round100(n[0])+round100(n[1])); }
    }
    if(r.type==='choice' && f?.type==='prices' && /大約\s*\d+\s*元/.test(p)) return choice(r.options.flatMap((o,i)=>{const x=f.items.find(x=>x.name===o);return x && round100(x.price)===n[0]?[i]:[]}));
    if(r.type==='choice' && f?.type==='table' && /用整百估算.*哪兩天/.test(p)) return choice(r.options.flatMap((o,i)=>{const parts=o.split('和'), ids=parts.map(x=>f.head.indexOf(x));return ids.length===2 && ids.every(x=>x>0) && ids.reduce((s,j)=>s+round100(parseInt(f.rows[0][j])),0)===n[0]?[i]:[]}));
    if(r.type==='choice' && /兩樣都想買/.test(p) && /就知道夠/.test(p) && n.length===3) return choice([r.options.indexOf(n[0]+n[1]<=n[2]?'對':'不對')].filter(i=>i>=0));
    if(r.type==='choice' && /用整百估算.*結果最接近/.test(p)) {const vals=r.options.map(o=>{const m=o.match(/^\s*(\d+)\s*([＋－])\s*(\d+)\s*$/);return m ? round100(+m[1])+(m[2]==='＋'?1:-1)*round100(+m[3]):NaN});if(vals.every(Number.isFinite)){const d=vals.map(x=>Math.abs(x-n[0])), min=Math.min(...d);return choice(d.flatMap((x,i)=>x===min?[i]:[]));}return null;}
    if(r.type==='choice' && /想了一個數/.test(p) && n.length===3 && /想的數是/.test(p)) {const m=p.match(/(?:減掉|加上)\s*\d+/);if(m){const value=m[0].startsWith('減掉')?n[1]+n[0]:n[1]-n[0];return choice([r.options.indexOf(value===n[2]?'對':'不對')].filter(i=>i>=0));}}
    if(r.type==='number' && /^\d+\s*×\s*\d+\s*和\s*\d+\s*×\s*□/.test(p) && n.length===3 && n[2]) return answer(n[0]*n[1]/n[2]);
    if (r.type === 'number' && n.length === 2 && /後來少了一些，現在有/.test(p) && /少了幾/.test(p)) return answer(n[0] - n[1]);
    if (r.type === 'number' && n.length === 2 && /又多了一些，現在有/.test(p) && /多了幾/.test(p)) return answer(n[1] - n[0]);
    if (r.type === 'number' && f?.type === 'groups' && Number.isInteger(f.groups) && Number.isInteger(f.each) && n.length === 1 && /另外還有\s*\d+\s*個，沒有畫在圖裡/.test(p) && /一共有幾個/.test(p)) return answer(f.groups * f.each + n[0]);
    if (r.type==='number' && f?.type==='prices' && /一共要付幾元/.test(p)) {
      const parts=[...p.matchAll(/(\d+)\s*個\s*([^，。、和]+)(?=和|，|。|、|$)/g)];
      if (parts.length) { const entries=parts.map(m=>({count:+m[1], item:f.items.find(x=>x.name===m[2].trim())})); if(entries.every(x=>x.item)) return answer(entries.reduce((s,x)=>s+x.count*x.item.price,0)); }
    }
    if (r.type==='number' && f?.type==='table' && /還有幾個空座位/.test(p)) {
      const a=f.head.indexOf('每排座位'), b=f.head.indexOf('排數'), row=f.rows.find(x=>p.startsWith(x[0]));
      if(a>=0 && b>=0 && row && n.length===1) {const total=parseInt(row[a])*parseInt(row[b]); if(Number.isFinite(total)&&total>=n[0]) return answer(total-n[0]);}
    }
    if (r.type==='choice' && f?.type==='plans' && /比較省錢/.test(p) && n.length===1) {
      const costs=f.plans.map(x=>{const one=x.text.match(/^一個\s*(\d+)\s*元$/); const pack=x.text.match(/^(\d+)\s*個\s*(\d+)\s*元$/); return one ? n[0]*Number(one[1]) : pack && n[0]%Number(pack[1])===0 ? n[0]/Number(pack[1])*Number(pack[2]) : NaN;});
      if(costs.every(Number.isFinite)) {const min=Math.min(...costs), ids=r.options.flatMap((o,i)=>{const j=f.plans.findIndex(x=>x.label===o);return j>=0&&costs[j]===min?[i]:[]}); if(ids.length===1) return {kind:'choice',indexes:ids};}
      return null;
    }
    if (r.type==='choice' && r.multi && f?.type==='prices' && /哪些買得起/.test(p) && n.length===1) {
      const costs=r.options.map(o=>{const parts=[...o.matchAll(/(\d+)\s*個\s*([^和，。、]+)(?=和|，|。|、|$)/g)]; if(!parts.length)return NaN; const entries=parts.map(m=>({count:+m[1], item:f.items.find(x=>x.name===m[2].trim())})); return entries.every(x=>x.item)?entries.reduce((s,x)=>s+x.count*x.item.price,0):NaN;});
      if(costs.every(Number.isFinite)) return {kind:'choice',indexes:costs.flatMap((x,i)=>x<=n[0]?[i]:[])};
      return null;
    }
    if (r.type === 'number' && /上來.*下去.*現在/.test(p) && n.length===3) return answer(n[0]+n[1]-n[2]);
    if (r.type === 'number' && /^\d+(?:\s*＋\s*\d+)+\s*＝\s*\d+\s*×/.test(p)) {
      const [left,right]=p.split('＝'); const xs=left.match(/\d+/g).map(Number); const factor=Number(right.match(/\d+/)[0]);
      return factor ? answer(xs.reduce((a,b)=>a+b,0)/factor) : null;
    }
    if (r.type==='number' && /一雙.+有\s*\d+.+\d+\s*雙.+一共有/.test(p) && n.length===2) return answer(n[0]*n[1]);
    if (r.type==='number' && f?.type==='array' && /每排有.*圖中一共有/.test(p) && n.length===2 && n[0]+n[1]===f.cols) return answer(f.rows*f.cols);
    if (r.type==='number' && f?.type==='groups' && /沒畫出來.*一共有/.test(p) && n.length===1) return answer(f.groups*f.each+n[0]);
    if (r.type==='number' && /一.+有\s*\d+.+有\s*\d+.+和零散的\s*\d+/.test(p) && n.length===3) return answer(n[0]*n[1]+n[2]);
    if (r.type==='number' && /一.+有\s*\d+.+買了\s*\d+.+(?:送出|吃掉|用掉)\s*\d+/.test(p) && n.length===3) return answer(n[0]*n[1]-n[2]);
    if (r.type==='number' && /一.+\d+\s*元.*買\s*\d+.*付\s*\d+\s*元.*找回/.test(p) && n.length===3) return answer(n[2]-n[0]*n[1]);
    if (r.type==='choice' && r.options?.includes('對') && r.options?.includes('不對')) {
      let correct=null;
      const subtract=p.match(/從\s*(\d+)\s*拿走\s*(\d+)，再拿走\s*(\d+).*先算\s*(\d+)\s*([＋－])\s*(\d+)，再從\s*(\d+)\s*減掉/);
      if(subtract) {const [,a,b,c,d,op,e,g]=subtract; correct=+a- +b- +c===+g-(op==='＋'?+d+ +e:+d- +e);}
      const equal=p.match(/「\s*([\d\s＋－×]+)\s*和\s*([\d\s＋－×]+)\s*一樣多/);
      if(equal) {const a=expression(equal[1]),b=expression(equal[2]); if(a!==null&&b!==null) correct=a===b;}
      const split=p.match(/「\s*([\d\s×]+)\s*可以想成\s*([\d\s×]+)\s*再加\s*([\d\s×]+)\s*。?」/);
      if(split) {const vals=split.slice(1).map(expression); if(vals.every(x=>x!==null)) correct=vals[0]===vals[1]+vals[2];}
      const less=p.match(/「\s*([\d\s×]+)\s*可以想成\s*([\d\s×]+)\s*再減\s*(\d+)\s*。?」/);
      if(less) {const x=expression(less[1]),y=expression(less[2]); if(x!==null&&y!==null) correct=x===y-Number(less[3]);}
      if(correct!==null) return {kind:'choice',indexes:[r.options.indexOf(correct?'對':'不對')]};
    }
    if (r.type === 'number' && /^\d+\s*×\s*\d+\s*＝\s*\d+\s*×\s*（\s*）$/.test(p)) return n[2] ? answer(n[0]*n[1]/n[2]) : null;
    if (r.type === 'number' && /□裡的數字是多少/.test(p)) {
      const m=p.match(/(\d+)\s*＋\s*([\d□]+)\s*＝\s*(\d+)/);
      if(m && (m[2].match(/□/g)||[]).length===1) {
        const candidates=Array.from({length:10},(_,i)=>i).filter(i=>Number(m[1])+Number(m[2].replace('□',String(i)))===Number(m[3]));
        return candidates.length===1 ? answer(candidates[0]) : null;
      }
    }
    if (r.type === 'number' && /有 \d+ 頁，已經看了 \d+ 頁。還有幾頁沒看/.test(p)) return answer(n[0]-n[1]);
    if (r.type === 'number' && /送出 \d+ .+，還剩下 \d+ .+原來有幾/.test(p)) return answer(n[0]+n[1]);
    if (r.type === 'number' && /又採了 \d+ .+送出 \d+ .+還剩下/.test(p)) return answer(n[0]+n[1]-n[2]);
    if (r.type === 'number' && /有 \d+ 頁，昨天看 \d+ 頁，今天看 \d+ 頁。還有幾頁沒看/.test(p)) return answer(n[0]-n[1]-n[2]);
    if (r.type === 'number' && /帶 \d+ 元，買.+付 \d+ 元，買.+付 \d+ 元。還剩下幾元/.test(p)) return answer(n[0]-n[1]-n[2]);
    if (r.type === 'number' && f?.type === 'prices' && /帶 \d+ 元，買.+還剩下幾元/.test(p)) {const items=f.items.filter(x=>p.includes(x.name));if(items.length===2 && n.length===1) return answer(n[0]-items[0].price-items[1].price);}
    if (f?.type === 'table' && f.head.includes('用掉') && f.head.includes('剩下') && /原來/.test(p)) {
      const a=f.head.indexOf('用掉'), b=f.head.indexOf('剩下');
      const rows=f.rows.map(row=>({name:row[0],total:parseInt(row[a])+parseInt(row[b])}));
      if(rows.some(x=>!Number.isFinite(x.total))) return null;
      if(r.type==='number') {const matches=rows.filter(x=>p.startsWith(x.name));return matches.length===1?answer(matches[0].total):null;}
      if(r.type==='choice' && /最多/.test(p)) {const max=Math.max(...rows.map(x=>x.total));return {kind:'choice',indexes:r.options.flatMap((o,i)=>rows.some(x=>x.name===o&&x.total===max)?[i]:[])};}
    }
    if(r.type==='choice' && /驗算/.test(p)) {const m=p.match(/(\d+)\s*－\s*(\d+)\s*＝\s*(\d+)/);if(m && +m[1]- +m[2]===+m[3]) return {kind:'choice',indexes:r.options.flatMap((o,i)=>{const q=o.match(/^\s*(\d+)\s*＋\s*(\d+)\s*$/);return q && [Number(q[1]),Number(q[2])].sort((a,b)=>a-b).join(',')===[+m[2],+m[3]].sort((a,b)=>a-b).join(',')?[i]:[];})};}
    if(r.type==='choice' && /再搬來幾張就有/.test(p)) return {kind:'choice',indexes:r.options.flatMap((o,i)=>{const m=o.match(/^\s*(\d+)\s*＋\s*□\s*＝\s*(\d+)\s*$/);return m&&+m[1]===n[0]&&+m[2]===n[1]?[i]:[];})};
    if(r.type==='choice' && /放進.+以後的/.test(p)) return {kind:'choice',indexes:r.options.flatMap((o,i)=>{const m=o.match(/^\s*(\d+)\s*＋\s*(\d+)\s*$/);return m&&[+m[1],+m[2]].sort((a,b)=>a-b).join(',')===[n[0],n[1]].sort((a,b)=>a-b).join(',')?[i]:[];})};
    if (r.type === 'compare') {
      const a = expression(r.left), b = expression(r.right);
      return a === null || b === null ? null : {kind:'compare', value:a > b ? '>' : a < b ? '<' : '='};
    }
    if(r.type==='choice' && /哪兩種顏色/.test(p) && f?.type==='table') {const vs=f.rows[0].slice(1).map(x=>parseInt(x));return {kind:'choice',indexes:r.options.flatMap((o,i)=>{const names=o.split('和');const ids=names.map(x=>f.head.indexOf(x)-1);return ids.length===2&&ids.every(x=>x>=0)&&vs[ids[0]]+vs[ids[1]]===n[0]?[i]:[]})};}
    if(r.type==='choice' && f?.type==='groups' && /每一圈有/.test(p)) return {kind:'choice',indexes:r.options.flatMap((x,i)=>expression(x)===f.groups*f.each?[i]:[])};
    if(r.type==='choice' && /哪些算式的結果是/.test(p)) return {kind:'choice',indexes:r.options.flatMap((x,i)=>expression(x)===n[0]?[i]:[])};
    if(r.type==='choice' && /哪一種買法得到的比較多/.test(p) && f?.plans){const v=f.plans.map(x=>{let z=x.text.match(/\d+/g)?.map(Number);return z?.length===2?z[0]*z[1]:NaN});if(v.some(Number.isNaN))return null;return {kind:'choice',indexes:r.options.flatMap((x,i)=>v[f.plans.findIndex(y=>y.label===x)]===Math.max(...v)?[i]:[])};}
    if(r.type==='choice' && /哪一袋最少|哪一袋最多/.test(p)) {let m=p.match(/^(.袋)的.+比(.袋)(少|多)/);if(m && ((m[3]==='少'&&/最少/.test(p))||(m[3]==='多'&&/最多/.test(p)))) {let i=r.options.indexOf(m[1]);if(i>=0)return {kind:'choice',indexes:[i]};}}
    if (r.type === 'choice' && f?.type === 'table' && /跳超過|哪一隊跳最多/.test(p)) {
      const vals = f.rows[0].slice(1).map(x => Number(String(x).match(/\d+/)?.[0]));
      if (vals.some(Number.isNaN)) return null;
      const target = /跳超過/.test(p) ? n[0] : Math.max(...vals);
      const indexes = r.options.flatMap((o,i) => { const j = f.head.indexOf(o)-1; return j >= 0 && (/跳超過/.test(p) ? vals[j] > target : vals[j] === target) ? [i] : []; });
      return {kind:'choice', indexes};
    }
    if (r.type === 'choice' && r.options?.includes('對') && r.options?.includes('不對')) {
      let correct = null;
      const m=p.match(/「\s*(\d+\s*[＋－×]\s*\d+)\s*＝\s*(\d+)」/);
      if(m) correct=expression(m[1])===Number(m[2]);
      if(/我有 \d+ 元，買 \d+ 元的蛋糕和 \d+ 元的果汁，錢夠/.test(p)) correct=n[0]>=n[1]+n[2];
      if(/我要 \d+ .+拿 \d+ .+就夠了/.test(p)) correct=n[1]*n[2]>=n[0];
      if(/一盒 \d+ 顆糖，\d+ 盒再加 \d+ 顆，一共有 \d+ 顆/.test(p)) correct=n[0]*n[1]+n[2]===n[3];
      if(correct!==null) return {kind:'choice',indexes:[r.options.indexOf(correct?'對':'不對')]};
    }
    if (r.type === 'choice' && /哪一天的人數最少/.test(p) && f?.type==='table') {
      const vals=f.rows[0].slice(1).map(x=>parseInt(x)); const min=Math.min(...vals);
      return {kind:'choice',indexes:r.options.flatMap((x,i)=>{let j=f.head.indexOf(x)-1;return j>=0&&vals[j]===min?[i]:[]})};
    }
    if (r.type !== 'number' && r.type !== 'vertical') return null;
    if(f?.type==='prices' && /一共要付幾元/.test(p) && f.items){const matches=f.items.filter(x=>p.includes(x.name));if(matches.length===2 && n.length===0)return answer(matches[0].price+matches[1].price);}
    if(f?.type==='table' && /每份的數量一樣多/.test(p)){let h=f.head.slice(1).map(Number), row=f.rows[0].slice(1), i=row.indexOf('★'), j=row.findIndex(x=>/^\d+$/.test(x));if(i>=0&&j>=0&&h[j])return answer(h[i]*Number(row[j])/h[j]);}
    if(f?.type==='table' && /賣出幾箱|剩下幾箱/.test(p) && f.head.join(',')==='水果,原有,賣出,剩下'){let row=f.rows.find(x=>p.startsWith(x[0]));if(row){if(row[2]==='★')return answer(Number(row[1])-Number(row[3]));if(row[3]==='◎')return answer(Number(row[1])-Number(row[2]));}}
    if(f?.type==='table' && /買 \d+ [盒串袋包]/.test(p) && f.head[1]==='一份的數量'){let row=f.rows.find(x=>p.includes(x[0]));if(row){let v=String(row[1]).match(/\d+/);if(v)return answer(n[0]*Number(v[0]));}}
    if(f?.type==='table' && /套中「\d+ 點」/.test(p)){if(/一共/.test(p)&&/和「/.test(p))return answer([...p.matchAll(/「(\d+) 點」/g)].reduce((t,m)=>t+m[1]*parseInt(f.rows[0][f.head.indexOf(m[1]+' 點')]),0));let j=f.head.indexOf(n[0]+' 點');if(j>=0)return answer(n[0]*parseInt(f.rows[0][j]));}
    if(f?.type==='table' && /到甲站以前/.test(p)){let row=f.rows.find(x=>x[0]==='甲站');if(row)return answer(n[0]+parseInt(row[1])-parseInt(row[2]));}
    if (/有 \d+ .+有 \d+ .+剛好是幾/.test(p)&&n.length===2) return answer(n[1]/n[0]);
    if (/一(?:袋|盒|串|包|組|排|疊|隻|輛|個星期).{0,12}\d+.{0,12}\d+ .{0,12}一共有幾/.test(p)&&n.length===2) return answer(n[0]*n[1]);
    if (/\d+ 個 \d+ 合起來，再加 \d+/.test(p)) return answer(n[0]*n[1]+n[2]);
    if (/\d+ 個 \d+ 合起來，再減掉 \d+/.test(p)) return answer(n[0]*n[1]-n[2]);
    if (/一(?:束|盒|袋|包).+有 \d+ .+有 \d+ .+零散的 \d+/.test(p)) return answer(n[0]*n[1]+n[2]);
    if (/數照固定的規律/.test(p) && f?.rows?.length===1) {
      const row=f.rows[0], known=row.map((v,i)=>({i,v:/^\d+$/.test(v)?Number(v):null})).filter(x=>x.v!==null);
      if(known.length>=2){let d=(known[1].v-known[0].v)/(known[1].i-known[0].i); if(known.every(x=>x.v===known[0].v+d*(x.i-known[0].i))) return answer(known[0].v+d*(row.indexOf('★')-known[0].i));}
    }
    if (/人數最多的一天比最少/.test(p) && f?.type==='table') {let v=f.rows[0].slice(1).map(x=>parseInt(x));return answer(Math.max(...v)-Math.min(...v));}
    if (/照表格的順序算/.test(p) && f?.head?.join(',')==='原有,又增加,再拿走,最後') {let v=f.rows[0].map(Number);return answer(v[0]+v[1]-v[2]);}
    // 11 to 19 taken 2 or 3 times.
    const parts10 = p.match(/^(\d+) 可以分成 10 和 (\d+)。\n.*\n(\d+) × (\d+) 是多少？$/);
    if (r.type==='number' && parts10) return +parts10[1]===10+ +parts10[2] && parts10[1]===parts10[3] ? answer(parts10[3]*parts10[4]) : null;
    const next = p.match(/^(\d+) × 2 ＝ (\d+)，(\d+) × 3 是多少？$/);
    if (r.type==='number' && next) return next[1]===next[3] && next[1]*2===+next[2] ? answer(+next[2]+ +next[1]) : null;
    const share = p.match(/^每(.)有 (\d+) .+，(\d+) (.)一共有幾.？$/);
    if (r.type==='number' && share) return share[1]===share[4] ? answer(share[2]*share[3]) : null;
    const bought = p.match(/買了 (\d+) 個([^\d，]+)，一共要付幾元？$/);
    if (r.type==='number' && bought && f?.type==='prices') { const hit=f.items.filter(x=>x.name===bought[2]); return hit.length===1 ? answer(hit[0].price*bought[1]) : null; }
    if (r.type==='number' && /^每.有 \d+ .+，10 .一共有幾/.test(p) && n.length===2) return answer(n[0]*n[1]);
    if (r.type==='number' && /^\d+ × \d+ 比 \d+ × \d+ 多多少/.test(p)) return answer(n[0]*n[1]-n[2]*n[3]);
    if (r.type==='number' && f?.type==='array' && /圖中一共有幾個圓圈/.test(p) && f.cols===(/少 1 個/.test(p) ? n[0]-1 : n[0])) return answer(f.rows*f.cols);
    if (f?.type==='array' && /圓圈排得很整齊/.test(p)) return answer(f.rows*f.cols);
    if (/\d+ × \d+ 比 \d+ × \d+ 多多少/.test(p)) return answer(n[0]*n[1]-n[2]*n[3]);
    if (/先拿走 \d+ 顆，再拿走 \d+ 顆，還剩下 \d+ 顆。原來/.test(p)) return answer(n[0]+n[1]+n[2]);
    if (/兩個團一共有|兩天一共|一天一共|又種了.*一共/.test(p)) return answer(n[0]+n[1]);
    if (/上車了。還有幾人|送出 \d+ 箱。還剩下|賣出 \d+ 個。還剩下/.test(p)) return answer(n[0]-n[1]);
    if (/比.+多收集 \d+ 個。兩班一共/.test(p)) return answer(2*n[0]+n[1]);
    if (/一排有 \d+ 張椅子，\d+ 排一共|一包餅乾有 \d+ 片。\d+ 包餅乾一共/.test(p)) return answer(n[0]*n[1]);
    if (/圖書角有 \d+ 本書，新買 \d+ 本，借出 \d+ 本/.test(p)) return answer(n[0]+n[1]-n[2]);
    if (/有 \d+ 張紙，做卡片用掉 \d+ 張，摺紙用掉 \d+ 張/.test(p)) return answer(n[0]-n[1]-n[2]);
    if (f?.type === 'coins' && Array.isArray(f.coins) && f.coins.every(Number.isInteger)) return answer(f.coins.reduce((a,b)=>a+b,0));
    if (/看出規律，空格是多少/.test(p)) {
      const parts = p.split('\n')[1]?.split('、');
      if (parts?.length === 5) {
        const known = parts.map((s,i)=>({i, v:/^\s*\d+\s*$/.test(s) ? Number(s) : null})).filter(x=>x.v!==null);
        if (known.length === 4) { const d=(known[1].v-known[0].v)/(known[1].i-known[0].i); if (known.every(x=>x.v===known[0].v+(x.i-known[0].i)*d)) return answer(known[0].v+(parts.findIndex(s=>s.includes('（'))-known[0].i)*d); }
      }
    }
    if (/猜猜我是哪個三位數/.test(p) && n.length===3) return answer(n[0]*100+n[1]*10+n[2]-n[1]);
    if (/三張數字卡/.test(p) && n.length>=3) {
      const candidates=[]; for(let i=0;i<3;i++) for(let j=0;j<3;j++) for(let k=0;k<3;k++) if(i!==j&&j!==k&&i!==k&&n[i]!==0) candidates.push(n[i]*100+n[j]*10+n[k]);
      const valid=candidates.filter(x=>n.length<4||x<n[3]); if(!valid.length)return null;
      return answer(/最大/.test(p)?Math.max(...valid):Math.min(...valid));
    }
    if (/□ ＋ \d+ ＝ \d+/.test(p)) return answer(n[1]-n[0]);
    if (/\d+ ＋ □ ＝ \d+/.test(p)) return answer(n[1]-n[0]);
    if (/\d+ － □ ＝ \d+/.test(p)) return answer(n[0]-n[1]);
    if (/□ － \d+ ＝ \d+/.test(p)) return answer(n[0]+n[1]);
    if (/想了一個數，加上/.test(p)) return answer(n[1]-n[0]);
    if (/想了一個數，減掉/.test(p)) return answer(n[0]+n[1]);
    if (/用掉.*還剩下.*原來|吃掉.*還剩下.*原來/.test(p)) return answer(n[0]+n[1]);
    if (/減少一些後是|增加一些後是/.test(p)) return answer(Math.abs(n[0]-n[1]));
    if (/比.+少 \d+ 下/.test(p)) return answer(n[0]+n[1]);
    if (/比.+多 \d+ 下/.test(p)) return answer(n[0]-n[1]);
    if (/從 \d+ 先拿走 \d+，再拿走 \d+/.test(p)) return answer(n[0]-n[1]-n[2]);
    if (f?.type === 'blocks' && Number.isInteger(f.hundreds) && Number.isInteger(f.tens) && Number.isInteger(f.ones)) return answer(f.hundreds * 100 + f.tens * 10 + f.ones);
    if (/的百位數字是/.test(p)) return answer(n[1] * 100);
    if (/的十位數字是/.test(p)) return answer(n[1] * 10);
    if (/用直式算算看/.test(p) || /^\d+ × \d+ ＝/.test(p)) return answer(expression(p.split('＝')[0].replace('用直式算算看：','')));
    if (/每 \d+ .*裝一箱，每 \d+ .*裝一包。有 \d+ 箱、\d+ 包和 \d+/.test(p)) return answer(n[0]*n[2]+n[1]*n[3]+n[4]);
    return null;
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const blocks = readFileSync(process.argv[2] ?? 'samples.jsonl','utf8').split(/\r?\n/).filter(x=>x.trim()).map(JSON.parse);
  const answers = blocks.flatMap(solve);
  blocks.forEach((block,i)=>console.log(JSON.stringify({line:i+1, answers:solve(block)})));
  console.log(JSON.stringify({items:answers.length, answered:answers.filter(x=>x!==null).length, unresolved:answers.filter(x=>x===null).length}));
}
