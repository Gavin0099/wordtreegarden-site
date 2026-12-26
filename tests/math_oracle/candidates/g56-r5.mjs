const fail = () => { throw new Error('Ambiguous or unsupported student-facing input'); };
const match = (s, re) => { const m = s.match(re); if (!m) fail(); return m.slice(1).map(Number); };
const num = value => { if (!Number.isSafeInteger(value)) fail(); return {kind:'number',value}; };
const frac = (n,d) => { if (!Number.isSafeInteger(n)||!Number.isSafeInteger(d)||d<=0) fail(); let a=n,b=d; while(b) [a,b]=[b,a%b]; return {kind:'fraction',numerator:n/a,denominator:d/a}; };
const dec = n => ({kind:'decimal',value:String(n)});
const choice = (item, predicate) => { const o=item.response?.options; if (!Array.isArray(o)||item.response.multi!==false) fail(); const hits=o.map((x,i)=>predicate(x)?i:-1).filter(i=>i>=0); if(hits.length!==1) fail(); return {kind:'choice',indexes:hits}; };
const truth = (item, yes) => choice(item, s => s === (yes?'對':'不對'));
// Parse each option as an affine expression ax+b, with standard multiplication precedence.
function affine(s) { const t=s.replace(/\s/g,'').replaceAll('（','(').replaceAll('）',')').replaceAll('＋','+').replaceAll('－','-').replaceAll('×','*'); const tokens=t.match(/\d+|x|[()+*\-]/g); if(!tokens || tokens.join('')!==t) fail(); let i=0; function atom(){let q=tokens[i++]; if(q==='('){let v=expr(); if(tokens[i++]!==')') fail(); return v;} if(q==='x') return [1,0]; if(/^\d+$/.test(q||'')) return [0,Number(q)]; fail();} function term(){let v=atom(); while(tokens[i]==='*'){i++;let w=atom();if(v[0]&&w[0]) fail();v=[v[0]*w[1]+v[1]*w[0],v[1]*w[1]];}return v;} function expr(){let v=term();while(tokens[i]==='+'||tokens[i]==='-'){let op=tokens[i++],w=term(),k=op==='+'?1:-1;v=[v[0]+k*w[0],v[1]+k*w[1]];}return v;} let v=expr();if(i!==tokens.length) fail();return v; }
export function solve(templateId,{context,figure,items}) {
 if(context!=null||figure!=null||!Array.isArray(items)||items.length!==1||typeof items[0].prompt!=='string') fail(); const item=items[0], p=item.prompt.replace(/\s+/g,''); let a,b,c,d;
 switch(templateId){
 case 'e-r5-multi-b1': [a,b,c,d]=match(p,/^每盒有紅色貼紙(\d+)張和藍色貼紙(\d+)張，(\d+)盒的內容都一樣。拿出(\d+)張送人後，還剩多少張貼紙？請用一個算式表示並算出答案。$/); if(d>(a+b)*c)fail(); return [num((a+b)*c-d)];
 case 'e-r5-share-b1': [a,b]=match(p,/^有(\d+)公尺長的繩子，平均分成(\d+)段，每段長多少公尺？$/); return [frac(a,b)];
 case 'e-r5-frdiv-b1': [a,b,c]=match(p,/^計算\[(\d+)\/(\d+)\]÷(\d+)，結果是多少？$/); return [frac(a,b*c)];
 case 'e-r5-frdiv-r1': {const m=p.match(/^.+說：「\[(\d+)\/(\d+)\]公升果汁平均分給(\d+)人，每人得到\[(\d+)\/(\d+)\]公升。」說得對嗎？圈起來，再寫出理由。$/);if(!m)fail(); const [n,q,k,x,y]=m.slice(1).map(Number);if(!q||!k||!y)fail(); return [truth(item,n*y===x*q*k)];}
 case 'e-r5-decdiv-r1': [a,b,c]=match(p,/^.+說：「(\d+(?:\.\d+)?)÷(\d+(?:\.\d+)?)＝(\d+(?:\.\d+)?)。」說得對嗎？圈起來，再寫出理由。$/); if(!b)fail(); return [truth(item,Math.abs(a-b*c)<1e-9)];
 case 'e-r5-round-b1': {const m=p.match(/^把(\d+)\.(\d)(\d)四捨五入到小數第一位，是多少？$/);if(!m)fail();return [dec((Number(m[1])*10+Number(m[2])+(Number(m[3])>=5?1:0))/10)];}
 case 'e-r5-area-b1': [a]=match(p,/^(\d+)公頃等於多少平方公尺？$/);return [num(a*10000)];
 case 'e-r5-weight-b1': [a]=match(p,/^(\d+)公噸等於多少公斤？$/);return [num(a*1000)];
 case 'e-r5-capacity-b1': [a,b,c]=match(p,/^一個長方體容器的內部長(\d+)公分、寬(\d+)公分、高(\d+)公分。裝滿水是幾毫升？$/);return [num(a*b*c)];
 case 'e-r5-shape-b1': [a,b,c]=match(p,/^一個四邊形的三個內角分別是(\d+)度、(\d+)度、(\d+)度。第四個內角是多少度？$/); d=360-a-b-c;if(Math.min(a,b,c,d)<=0||Math.max(a,b,c,d)>=360)fail();return [num(d)];
 case 'e-r5-sector-a1': [a]=match(p,/^一個圓平均分成(\d+)個一樣大的扇形，其中一個扇形的圓心角是多少度？$/);if(!a)fail();return [num(360/a)];
 case 'e-r5-plane-b1': {const m=p.match(/^.+說：「長方體(?:紙盒|箱子|木塊|積木)的上面和下面互相(平行|垂直)。」說得對嗎？圈起來，再寫出理由。$/);if(!m)fail();return [truth(item,m[1]==='平行')];}
 case 'e-r5-plane-a1': {const m=p.match(/^.+說：「一個長方體(?:積木|禮物盒|木箱|紙盒)的長、寬、高分別是(\d+)、(\d+)、(\d+)公分。它的底面和前面互相(平行|垂直)。」說得對嗎？圈起來，再寫出理由。$/);if(!m||m.slice(1,4).some(x=>+x<=0))fail();return [truth(item,m[4]==='垂直')];}
 case 'e-r5-expression-a1': [a,b,c,d]=match(p,/^每盒有(\d+)袋珠子，每袋(\d+)顆，另外還有(\d+)顆。共有(\d+)盒一樣的珠子。請用一個包含三個運算步驟的合併算式表示總顆數，並算出答案。$/);return [num((a*b+c)*d)];
 case 'e-r5-law-a1': [a,b,c]=match(p,/^每個班有(\d+)位同學，每位同學各領到(\d+)張紅色貼紙和(\d+)張藍色貼紙。這個班一共領到多少張貼紙？請列式計算，並指出可以用來合併計算的共同乘數。$/);return [num(a*(b+c))];
 case 'e-r5-formula-a1': [a,b]=match(p,/^長方形面積公式是A＝L×W，A表示面積，L表示長，W表示寬。一塊長方形板面積(\d+)平方公分，寬(\d+)公分。請把已知數值代入原公式，用符號表示未知的長並列式求出長是多少公分。$/);if(!b)fail();return [num(a/b)];
 case 'f-r5-mixed-r1': {const m=p.match(/^.+說：「一條緞帶長(\d+)公尺，接上(\d+(?:\.\d+)?)公尺，最後再接上\[(\d+)\/(\d+)\]公尺，接好後全長(\d+(?:\.\d+)?)公尺。」說得對嗎？圈起來，再寫出理由。$/);if(!m)fail();const [w,x,n,q,y]=m.slice(1).map(Number);if(!q)fail();return [truth(item,Math.abs(w+x+n/q-y)<1e-9)];}
 case 'f-r5-law-a1': [a,b,c]=match(p,/^每份材料包各有(\d+\.\d)公尺紅緞帶和(\d+\.\d)公尺藍緞帶。(\d+)份材料包共有多少公尺緞帶？請列式計算，並指出可以用來合併計算的共同乘數。$/);return [dec((Math.round(a*10)+Math.round(b*10))*c/10)];
 case 'f-r5-rel-a1': [a,b]=match(p,/^一本筆記本有(\d+)頁，已寫了(\d+)頁，其餘都是空白頁。空白頁有多少頁？$/);if(b>a)fail();return [num(a-b)];
 case 'f-r5-rel-r1': [a,b,c,d]=match(p,/^.+說：「姐姐現在(\d+)歲，妹妹現在(\d+)歲。(\d+)年後，兩人年齡相差(\d+)歲。」說得對嗎？圈起來，再寫出理由。$/);if(a<b)fail();return [truth(item,a-b===d)];
 case 'f-r5-rel-expr-b1': [a,b]=match(p,/^每本筆記本(\d+)元，買(\d+)本共多少元？請列式計算。$/);return [num(a*b)];
 case 'f-r5-rel-eq-b1': [a,b,c]=match(p,/^每袋有(\d+)顆糖，買(\d+)袋後再拿到(\d+)顆糖。依照袋數、每袋顆數和另外拿到的顆數之間的關係，哪個算式可以求出總顆數？請選出算式，算出總顆數並說明理由。$/);return [choice(item,s=>{const [x,y]=affine(s);if(x!==0)fail();return y===a*b+c;})];
 case 'f-r5-rel-eq-a1': [a,b,c,d]=match(p,/^有(\d+)張卡片，每人分(\d+)張，分給一些人後，又送出(\d+)張，最後剩下(\d+)張。依照總數、分出的張數和剩餘張數之間的關係，請列式算出分給多少人。$/);if(!b||a<c+d)fail();return [num((a-c-d)/b)];
 case 'f-r5-chance-a1': [a,b,c,d]=match(p,/^甲袋有紅球(\d+)顆、白球(\d+)顆；乙袋有紅球(\d+)顆、白球(\d+)顆。球大小重量相同，各袋隨機取一顆。想取到紅球，選哪袋較有利？$/);if(!a&&!b||!c&&!d)fail();return [choice(item,s=>s===(a*(c+d)>c*(a+b)?'甲袋':a*(c+d)<c*(a+b)?'乙袋':'兩袋一樣'))];
 default: fail(); }
}
