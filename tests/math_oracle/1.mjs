// A conservative solver: unsupported or ambiguous questions return null.
export function solve(block) {
  return block.items.map(item => {
    const p = item.prompt, r = item.response, f = item.figure ?? block.figure;
    const nums = [...p.matchAll(/\d+/g)].map(m => Number(m[0]));
    const number = value => Number.isInteger(value) ? {kind:'number', value} : null;
    const choice = labels => {
      const indexes = r.options.map((x,i) => labels.includes(x) ? i : -1).filter(i => i >= 0);
      return indexes.length && (r.multi || indexes.length === 1) ? {kind:'choice', indexes} : null;
    };
    const row = f?.rows?.[0];
    const sum = a => a.reduce((x,y)=>x+y,0);
    if (r.type==='choice' && r.multi && !f) {
      const m=p.match(/從左邊數起，只圈第\s*(\d+)\s*個/);
      if (m) {
        const i=Number(m[1])-1;
        return i>=0 && i<r.options.length ? {kind:'choice',indexes:[i]} : null;
      }
    }
    if (r.type==='number' && !f) {
      const m=p.match(/比\s*(\d+)\s*大，?比\s*(\d+)\s*小/);
      if (m && +m[2]- +m[1]===2) return number(+m[1]+1);
    }
    if (r.type==='choice' && r.multi && !f && /從左邊數起，把前\s*\d+\s*個全部圈起來/.test(p)) {
      const n=+p.match(/前\s*(\d+)\s*個/)[1];
      if (n<=r.options.length) return {kind:'choice',indexes:Array.from({length:n},(_,i)=>i)};
    }
    if (r.type==='number' && f?.type==='table' && !f.head.length && f.rows.length===1 && /從左到右一號接一號，越來越大/.test(p)) {
      const cells=f.rows[0], star=cells.indexOf('★');
      const known=cells.map((v,i)=>({i,m:String(v).match(/^\s*(\d+)\s*號\s*$/)})).filter(x=>x.m);
      if(star>=0 && cells.lastIndexOf('★')===star && known.length && known.every(x=>+x.m[1]-x.i===+known[0].m[1]-known[0].i)) return number(+known[0].m[1]+star-known[0].i);
    }
    if (r.type==='number' && !f) {
      const m=p.match(/照\s*(\d+)\s*號到\s*(\d+)\s*號排隊.*?(\d+)\s*號排在最前面。\s*(\d+)\s*號的(前面|後面)一個是幾號/);
      if (m) {
        const [,start,end,front,current,direction]=m;
        const lo=+start, hi=+end, first=+front, at=+current;
        if (lo>hi || (first!==lo && first!==hi) || at<lo || at>hi) return null;
        const step=first===lo ? 1 : -1;
        const answer=at+(direction==='後面' ? step : -step);
        return answer>=lo && answer<=hi ? number(answer) : null;
      }
    }
    if (r.type==='choice' && !f && /^從左邊數起，只圈第\s*\d+\s*個。?$/.test(p)) {
      const n=nums[0];
      return n>=1 && n<=r.options.length ? {kind:'choice', indexes:[n-1]} : null;
    }
    if (r.type==='choice' && r.multi && !f && /^從左邊數起，把前\s*\d+\s*個全部圈起來。?$/.test(p)) {
      const n=nums[0];
      return n<=r.options.length ? {kind:'choice', indexes:Array.from({length:n},(_,i)=>i)} : null;
    }
    if (r.type==='number') {
      const m=p.match(/^(\d+)\s*個十和\s*(\d+)\s*個一，合起來是多少？$/);
      if (m) return number(+m[1]*10 + +m[2]);
      const cards=p.match(/^從\s*([\d、\s]+)\s*三張數字卡中選兩張，排成二位數。最大的是多少？$/);
      if (cards) {
        const a=[...cards[1].matchAll(/\d+/g)].map(x=>+x[0]);
        if (a.length===3 && a.every(x=>x>=0 && x<=9)) {
          const candidates=a.flatMap((x,i)=>a.map((y,j)=>i!==j && x!==0 ? x*10+y : -1));
          const best=Math.max(...candidates);
          return best>=10 ? number(best) : null;
        }
      }
    }
    if(r.type==='number' && nums.length===2 && /要找回多少元/.test(p)) return number(nums[1]-nums[0]);
    if(r.type==='number' && nums.length===2 && /可以換成幾個/.test(p)) return number(nums[0]/nums[1]);
    if(r.type==='number' && nums.length===2 && /又上來/.test(p)) return number(nums[0]+nums[1]);
    if(r.type==='number' && nums.length===2 && /賣出|已經看了/.test(p)) return number(nums[0]-nums[1]);
    if(r.type==='number' && nums.length===3 && /號的前面一個是幾號/.test(p)) return number(nums[2]-1);
    if(r.type==='number' && /最少要用幾個硬幣/.test(p) && nums.length>1){let target=nums.at(-1),denoms=nums.slice(0,-1);if(target<=100000 && denoms.every(x=>x>0)){let dp=Array(target+1).fill(Infinity);dp[0]=0;for(let i=1;i<=target;i++)for(const d of denoms)if(i>=d)dp[i]=Math.min(dp[i],dp[i-d]+1);return number(dp[target]);}}
    if(r.type==='number' && f?.type==='coins' && /圖中一共有多少元/.test(p)) return number(sum(f.coins));
    if(r.type==='choice' && f?.type==='table' && f.head[0]==='名字' && row?.[0]==='數量' && /誰收集的比/.test(p)){let a=f.head.slice(1).filter((x,i)=>parseInt(row[i+1])>nums[0]);return {kind:'choice',indexes:r.options.map((x,i)=>a.includes(x)?i:-1).filter(i=>i>=0)};}
    if(r.type==='choice' && f?.type==='table' && !f.head.length && /把前 .* 個全部圈起來/.test(p))return choice(row.slice(0,nums[0]));
    if(r.type==='choice' && block.figure?.type==='prices' && item.figure?.type==='coins' && /哪些買得起/.test(p)){let money=sum(item.figure.coins);return {kind:'choice',indexes:r.options.map((x,i)=>block.figure.items.some(y=>y.name===x && y.price<=money)?i:-1).filter(i=>i>=0)};}
    if(r.type==='choice' && f?.type==='prices' && /最貴/.test(p)){let v=Math.max(...f.items.map(x=>x.price));return choice(f.items.filter(x=>x.price===v).map(x=>x.name));}
    if(f?.type==='coinsets'){
      let a=f.sets.map(x=>({...x,total:sum(x.coins)}));
      if(r.type==='choice' && /哪一堆的錢比較多/.test(p) && a.length>=2){
        if (a.some(x => !x.coins.every(Number.isFinite))) return null;
        const max=Math.max(...a.map(x=>x.total));
        const winners=a.filter(x=>x.total===max);
        // A tie has no uniquely greater pile, even for a multi-choice response.
        return winners.length===1 ? choice([winners[0].label]) : null;
      }
      if(r.type==='choice' && /誰帶的錢夠買/.test(p))return choice(a.filter(x=>x.total>=nums[0]).map(x=>x.label));
      if(r.type==='number' && /的錢比.*多幾元/.test(p)){let s=a.filter(x=>p.includes(x.label)).sort((x,y)=>p.indexOf(x.label)-p.indexOf(y.label));if(s.length===2)return number(s[0].total-s[1].total);}
      if(r.type==='choice' && /說：/.test(p) && a.length===2){let me=a.find(x=>p.startsWith(x.label+'說')),other=a.find(x=>x!==me);if(me&&other){let count=/比較少個/.test(p)?me.coins.length<other.coins.length:/比較多個/.test(p)?me.coins.length>other.coins.length:false;return choice([count&&me.total>other.total?'對':'不對']);}}
    }
    const expr = s => {const m=s.match(/^\s*(\d+)\s*([＋－×])\s*(\d+)\s*$/);if(!m)return null;return m[2]==='＋'?+m[1]+ +m[3]:m[2]==='－'?+m[1]- +m[3]:+m[1]* +m[3];};
    if(r.type==='number' && !f && nums.length===3 && /每.*裝成一.*桌上有.*還有.*一共有/.test(p)) return number(nums[0]*nums[1]+nums[2]);
    if(r.type==='number' && nums.length===2 && /又來了|又放進|上午採了.*下午採了|有 .*和 .*一共有/.test(p)) return number(nums[0]+nums[1]);
    if(r.type==='number' && nums.length===2 && /吃掉|用掉|送給|開走|拿走|還少幾|比.*多幾/.test(p)) return number(nums[0]-nums[1]);
    if(r.type==='choice' && /哪一個算式的答案是/.test(p) && nums.length===1) return choice(r.options.filter(x=>expr(x)===nums[0]));
    if(r.type==='choice' && /哪一個算式和.*答案一樣/.test(p) && nums.length===2){const m=p.match(/\d+\s*[＋－×]\s*\d+/),v=m?expr(m[0]):null;if(v!==null)return choice(r.options.filter(x=>expr(x)===v));}
    if(r.type==='choice' && /選出兩張，合起來是/.test(p) && nums.length>=3){const target=nums.at(-1), pairs=[];for(let i=0;i<r.options.length;i++)for(let j=i+1;j<r.options.length;j++)if(+r.options[i]+ +r.options[j]===target)pairs.push([i,j]);if(pairs.length===1)return {kind:'choice',indexes:pairs[0]};}
    if(r.type==='choice' && /比 .* 大，因為 .* 比 .* 大/.test(p)){const m=p.match(/(\d+) 比 (\d+) 大，因為 (\d+) 比 (\d+) 大/);if(m){const a=+m[1],b=+m[2],c=+m[3],d=+m[4];return choice([a>b && c>d && Math.floor(a/10)===Math.floor(b/10)?'對':'不對']);}}
    if(f?.type==='rows'){
      if(r.type==='choice' && /兩盒|拿哪兩盒/.test(p) && nums.length===1) return choice(r.options.filter(o=>{let a=f.rows.filter(x=>o.includes(x.label));return a.length===2 && (p.includes('相差')?Math.abs(a[0].count-a[1].count):sum(a.map(x=>x.count)))===nums[0];}));
      if(r.type==='number' && /比.*多幾/.test(p)){let a=f.rows.filter(x=>p.includes(x.label));if(a.length===2){a.sort((x,y)=>p.indexOf(x.label)-p.indexOf(y.label));return number(a[0].count-a[1].count);}}
    }
    if(f?.type==='prices'){
      if(r.type==='number' && /一共要付/.test(p)){let a=f.items.filter(x=>p.includes(x.name));if(a.length===2)return number(sum(a.map(x=>x.price)));}
      if(r.type==='choice' && /買得起/.test(p) && nums.length===1)return choice(r.options.filter(o=>{let a=f.items.filter(x=>o.includes(x.name));return a.length===2 && sum(a.map(x=>x.price))<=nums[0];}));
    }
    if(f?.type==='table' && row){
      if(r.type==='number' && /把 .* 顆珠子分成左右兩邊/.test(p)){let i=row.indexOf('★');if(i>=0 && /^\d+$/.test(f.head[i]))return number(nums[0]-Number(f.head[i]));}
      if(r.type==='choice' && f.head[0]==='名字' && row[0]==='數量'){let a=f.head.slice(1).map((name,i)=>({name,value:parseInt(row[i+1])}));if(/比 .* 多/.test(p))return choice(a.filter(x=>x.value>nums[0]).map(x=>x.name));if(/最少/.test(p)){let v=Math.min(...a.map(x=>x.value));return choice(a.filter(x=>x.value===v).map(x=>x.name));}}
      if(f.head.includes('第一次') && f.head.includes('第二次')){let a=f.rows.map(x=>({name:x[0],value:+x[1]+ +x[2]}));if(r.type==='number'){let x=a.find(x=>p.includes(x.name));if(x)return number(x.value);}if(r.type==='choice' && /最多/.test(p)){let v=Math.max(...a.map(x=>x.value));return choice(a.filter(x=>x.value===v).map(x=>x.name));}}
      if(f.head.includes('全部') && f.head.includes('借出')){let a=f.rows.map(x=>({name:x[0],value:+x[1]- +x[2]}));if(r.type==='number'){let x=a.find(x=>p.includes(x.name));if(x)return number(x.value);}if(r.type==='choice' && /最少/.test(p)){let v=Math.min(...a.map(x=>x.value));return choice(a.filter(x=>x.value===v).map(x=>x.name));}}
      if(r.type==='number' && /最多的班級比最少的班級/.test(p)){let a=row.slice(1).map(x=>parseInt(x));return number(Math.max(...a)-Math.min(...a));}
      if(r.type==='number' && /合起來有幾個/.test(p)){let a=f.head.map((x,i)=>({name:x,i})).filter(x=>x.i>0&&p.includes(x.name));if(a.length===2)return number(sum(a.map(x=>parseInt(row[x.i]))));}
      if(r.type==='number' && /數字表的一部分/.test(p)){let y=f.rows.findIndex(a=>a.includes('★')),x=y<0?-1:f.rows[y].indexOf('★');if(y>=0 && x+1<f.rows[y].length && /^\d+$/.test(f.rows[y][x+1]))return number(+f.rows[y][x+1]-nums[0]);if(y+1<f.rows.length && /^\d+$/.test(f.rows[y+1]?.[x]))return number(+f.rows[y+1][x]-nums[1]);}
      if(r.type==='choice' && /兩盒.*相差/.test(p)){return choice(r.options.filter(o=>{let a=f.head.map((x,i)=>({name:x,i})).filter(x=>x.i>0&&o.includes(x.name));return a.length===2 && Math.abs(parseInt(row[a[0].i])-parseInt(row[a[1].i]))===nums[0];}));}
    }
    if (r.type === 'number' && /空格是多少/.test(p) && p.includes('\n')) {
      const cells=p.split('\n').at(-1).split('、'), known=cells.map((s,i)=>({i,v:Number(s.trim())})).filter(x=>/^\d+$/.test(cells[x.i].trim()));
      if (known.length>=2) { const d=(known[1].v-known[0].v)/(known[1].i-known[0].i), j=cells.findIndex(x=>x.includes('（')); if(j>=0 && known.every(x=>x.v===known[0].v+(x.i-known[0].i)*d)) return number(known[0].v+(j-known[0].i)*d); }
    }
    if (r.type === 'order' && /中間兩個空格/.test(p) && nums.length===2 && nums[0]-nums[1]===3) return {kind:'order',values:[nums[0]-1,nums[0]-2]};
    if (r.type === 'order' && /從小排到大/.test(p)) return {kind:'order',values:nums.sort((a,b)=>a-b)};
    if (r.type === 'number' && /比 .* 大，比 .* 小/.test(p) && nums.length===2 && nums[1]-nums[0]===2) return number(nums[0]+1);
    if (r.type === 'number' && /個位數字是/.test(p) && nums.length===3) {const a=Array.from({length:Math.max(0,nums[1]-nums[0]-1)},(_,i)=>nums[0]+i+1).filter(x=>x%10===nums[2]); if(a.length===1)return number(a[0]);}
    if (r.type === 'number' && /號的後面一個是幾號/.test(p) && nums.length===3) return number(nums[2]+1);
    if (r.type === 'number' && /放在兩個.*另一個放幾/.test(p) && nums.length===2) return number(nums[0]-nums[1]);
    if (r.type === 'number' && /是 .* 個十和幾個一/.test(p) && nums.length===2) return number(nums[0]-10*nums[1]);
    if (r.type === 'number' && /每 .* 裝成一.*桌上有 .*還有 .*一共有/.test(p) && nums.length===3) return number(nums[0]*nums[1]+nums[2]);
    if (r.type === 'number' && /三張數字卡中選兩張/.test(p) && nums.length===3) {const a=nums.slice().sort((a,b)=>a-b); if(a[0]>0)return number(a[0]*10+a[1]); if(a[1]>0)return number(a[1]*10+a[0]);}
    if (f?.type==='table' && row && !f.head.length) {
      let m=p.match(/從(左|右)邊數起，第 (\d+) 個/); if(m && r.type==='choice') {let a=m[1]==='左'?row:[...row].reverse(); return choice([a[+m[2]-1]]);}
      m=p.match(/從(左|右)邊數起，只圈第 (\d+) 個/); if(m && r.type==='choice'){let a=m[1]==='左'?row:[...row].reverse();return choice([a[+m[2]-1]]);}
      m=p.match(/從(左|右)邊數起，(.+?)是第幾個/); if(m && r.type==='number'){let a=m[1]==='左'?row:[...row].reverse(), i=a.indexOf(m[2]);return i<0?null:number(i+1);}
      m=p.match(/(.+?)的右邊第 (\d+) 個是誰/); if(m && r.type==='choice'){let i=row.indexOf(m[1]);return i<0?null:choice([row[i+ +m[2]]]);}
      m=p.match(/(.+?)和(.+?)的中間坐了幾個/);if(m && r.type==='number'){let a=row.indexOf(m[1]),b=row.indexOf(m[2]);return a<0||b<0?null:number(Math.abs(a-b)-1);}
      if(r.type==='number' && /數字表的一部分/.test(p)){let y=f.rows.findIndex(a=>a.includes('★')),x=y<0?-1:f.rows[y].indexOf('★');if(y>=0 && x>0 && /^\d+$/.test(f.rows[y][x-1]))return number(+f.rows[y][x-1]+nums[0]);}
    }
    if (f?.type==='table' && f.head[0]==='名字' && row?.[0]==='名次') {
      if(r.type==='choice' && /誰是第/.test(p)){let i=row.findIndex(x=>String(x).match(/\d+/)?.[0]===String(nums[0]));return i<0?null:choice([f.head[i]]);}
      if(r.type==='number' && /比.*快的有幾個人/.test(p)){let i=f.head.findIndex(x=>p.includes(x));return i<1?null:number(Number(row[i].match(/\d+/)?.[0])-1);}
    }
    if (r.type==='choice' && f?.type==='rows' && /哪兩種動物一樣多/.test(p)){let a=f.rows.filter(x=>f.rows.filter(y=>y.count===x.count).length===2);return a.length===2?choice(a.map(x=>x.label)):null;}
    if (r.type==='choice' && f?.type==='rows' && /最後哪一種會多出來/.test(p) && f.rows.length===2 && f.rows[0].count!==f.rows[1].count) return choice([f.rows.reduce((a,b)=>a.count>b.count?a:b).label]);
    if (r.type==='choice' && /哪些數比 .* 大，又比 .* 小/.test(p) && nums.length===2) return choice(r.options.filter(x=>/^\d+$/.test(x) && +x>nums[0] && +x<nums[1]));
    if (r.type==='choice' && /號碼小的先/.test(p) && nums.length===2){const names=r.options.filter(x=>p.includes(x+'拿到'));if(names.length===2){const values=names.map(x=>Number(p.split(x+'拿到')[1].match(/\d+/)?.[0]));if(values[0]!==values[1])return choice([names[values[0]<values[1]?0:1]]);}}
    if (r.type==='choice' && /哪一組合起來是|分成兩個數.*分法是對/.test(p) && nums.length===1) return choice(r.options.filter(x=>{let a=[...x.matchAll(/\d+/g)].map(v=>+v[0]);return a.length===2 && a[0]+a[1]===nums[0];}));
    if (r.type==='choice' && /說得對嗎/.test(p)) {let m=p.match(/(\d+)\s*([＋－×])\s*(\d+)\s*＝\s*(\d+)/);if(m){let a=+m[1],b=+m[3],v=m[2]==='＋'?a+b:m[2]==='－'?a-b:a*b;return choice([v===+m[4]?'對':'不對']);} m=p.match(/(\d+) 比 (\d+) 大，因為要先比十位/);if(m)return choice([+m[1]>+m[2]?'對':'不對']);}
    if (r.type === 'coins' && nums.length) return {kind:'coinsum', target:nums.at(-1)};
    if ((r.type === 'number' || r.type === 'vertical') && /^\s*\d+\s*[＋－×]\s*\d+\s*＝/.test(p)) {
      const m = p.match(/(\d+)\s*([＋－×])\s*(\d+)/), a=+m[1], b=+m[3];
      return number(m[2] === '＋' ? a+b : m[2] === '－' ? a-b : a*b);
    }
    if (r.type === 'number' && f?.type === 'rows' && f.rows.length === 1 && /^圖中有幾/.test(p)) return number(f.rows[0].count);
    if (r.type === 'number' && /可以分成/.test(p) && nums.length === 2) return number(nums[0]-nums[1]);
    if (r.type === 'number' && /和.*合起來是/.test(p) && nums.length === 2) return number(nums[0]+nums[1]);
    if (r.type === 'number' && /前一個是幾號/.test(p) && nums.length === 1) return number(nums[0]-1);
    if (r.type === 'number' && /後一個是幾號/.test(p) && nums.length === 1) return number(nums[0]+1);
    if (r.type === 'number' && /前面有.*排第幾/.test(p) && nums.length === 1) return number(nums[0]+1);
    if (r.type === 'number' && /兩個人要一樣多/.test(p) && nums.length === 1) return number(nums[0]/2);
    if (r.type === 'number' && /兩手都拿著/.test(p) && nums.length === 2) return number(nums[0]-nums[1]);
    if (r.type === 'number' && /大盒比小盒多/.test(p) && nums.length === 2) return number((nums[0]+nums[1])/2);
    if (r.type === 'number' && /從左邊數是第.*從右邊數是第/.test(p) && nums.length === 2) return number(nums[0]+nums[1]-1);
    if (r.type === 'number' && /從前面數是第.*從後面數是第幾/.test(p) && nums.length === 2) return number(nums[0]-nums[1]+1);
    if (r.type === 'number' && f?.type === 'blocks' && /圖中合起來是多少/.test(p)) return number(f.hundreds*100+f.tens*10+f.ones);
    if (r.type === 'choice' && f?.type === 'coins' && /夠不夠/.test(p) && nums.length === 1) return choice([f.coins.reduce((a,b)=>a+b,0)>=nums[0]?'夠':'不夠']);
    if (r.type === 'choice' && /每個人要用 1 .*夠不夠/.test(p) && nums.length === 3) return choice([nums[2]>=nums[0]*nums[1]?'夠':'不夠']);
    if (r.type === 'choice' && f?.type === 'rows' && /哪一種.*最[多少]/.test(p)) {
      const counts=f.rows.map(x=>x.count), v=/最多/.test(p)?Math.max(...counts):Math.min(...counts);
      return choice(f.rows.filter(x=>x.count===v).map(x=>x.label));
    }
    if (r.type === 'choice' && /^哪一個數最[大小]/.test(p) && r.options.every(x=>/^\d+$/.test(x))) {
      const a=r.options.map(Number), v=/最小/.test(p)?Math.min(...a):Math.max(...a);
      return choice([String(v)]);
    }
    return null;
  });
}
