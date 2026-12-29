// The 24 kinds added in R5 (EDU-NEXT-10H-R5). R6 rewrote 21 of them; the version number says which text a review belongs to. Offline candidates, never published.
import {revised, only, pictured, numberItem, numbersItem, wordItem, decimalItem, claim, lowest, ends, until, gcd, dec, F, KIDS, pickOne} from './math-upper-kit.js';

export const R5_TEMPLATES = [
  revised(2,'e-r5-multi-b1','applied',['N-5-2'],'用併式和分配律解決三步驟問題', r => {
    const [place,n1,n2,box,has,unit]=r.pick([['果園','上午收了','下午收了','箱水果','每箱重','公斤'],['倉庫','上午搬入','下午搬入','袋米','每袋重','公斤'],['工廠','上午製作了','下午製作了','盒積木','每盒有','個'],['農場','上午採收了','下午採收了','籃雞蛋','每籃有','顆']]);
    const rubric=[{points:5,desc:'併成一個算式，正確表示題目的數量關係'},{points:3,desc:'依運算順序計算正確'},{points:2,desc:'寫出答案和單位'}];
    const accepts='先合併份數再乘，或兩次分別相乘再合起來，都可以。';
    const k=r.int(5,20), m=r.int(2,9), n=until(()=>r.int(3,15),x=>x!==m&&(x+m)*k>=60), all=(n+m)*k, start=`${place}${n1} ${n} ${box}，${n2} ${m} ${box}，${has} ${k} ${unit}。`;
    const options=[2,3,4,5,6,8,9].filter(x=>all%x===0);
    if(!options.length||r.int(0,1)===0){
      const sold=r.int(2,Math.floor(all/20))*10;
      return only(wordItem(`${start}從今天${place==='工廠'?'製作':place==='倉庫'?'搬入':'採收'}的這些裡運走 ${sold} ${unit}，還剩多少${unit}？請用一個算式記下做法。`,all-sold,unit,{rubric,accepts,solution:[`先算一共有幾${box[0]}，再乘以每${box[0]}的量，最後減去運走的：（${n} ＋ ${m}）× ${k} － ${sold} ＝ ${all-sold} ${unit}。`],mistake:'只算了上午的量就減去運走的。'}));
    }
    const cars=r.pick(options);
    return only(wordItem(`${start}今天這些全部平均分給 ${cars} 家商店，每家可以分到多少${unit}？請用一個算式記下做法。`,all/cars,unit,{rubric,accepts,solution:[`先算一共有幾${box[0]}，再乘以每${box[0]}的量，最後平均分：（${n} ＋ ${m}）× ${k} ÷ ${cars} ＝ ${all/cars} ${unit}。`],mistake:'只把其中一次的量平均分。'}));
  }),
  revised(2,'e-r5-share-b1','basic',['N-5-6'],'從分裝觀點理解整數相除的分數表示', r => {
    const c=r.pick([
      {name:'水桶',unit:'公升',thing:'水',b:r.int(6,15),step:1},
      {name:'米袋',unit:'公斤',thing:'米',b:r.int(5,12),step:1},
      {name:'水族箱',unit:'公升',thing:'水',b:r.int(4,12)*5,step:5}
    ]);
    const small=r.int(1,4)!==1, count=c.b/c.step;
    const a=(small?r.int(1,count-1):r.int(count+1,count*2-1))*c.step;
    const word=c.name==='水桶'?'桶':c.name==='米袋'?'袋':'箱';
    return only(lowest(`一個${c.name}裝滿需要 ${c.b} ${c.unit}${c.thing}，現在有 ${a} ${c.unit}${c.thing}，相當於${small?`幾分之幾${word}`:`幾${word}`}？請用最簡分數表示。`,a,c.b,word,{
      equation:true, rubric:[{points:4,desc:'用除法、等分圖或其他正確方法表示現有的量是裝滿的幾分之幾或幾倍'},{points:4,desc:'分數數值正確並約成最簡分數'},{points:2,desc:'寫出答案和單位'}],
      accepts:'可用圖示、等分或除法說明；等值分數可作為計算過程。',
      solution:[`每個${c.name}裝滿需要 ${c.b} ${c.unit}，所以 ${a} ÷ ${c.b} ＝ ${ends(a,c.b)} ${word}。`],
      mistake:'把裝滿一個容器的數量除以現有數量。'
    }));
  }),
  revised(2,'e-r5-frdiv-b1','basic',['N-5-7'],'以單位分數乘法計算分數除以整數', r => {
    const {n,d,k}=until(() => {
      const d=r.int(3,9), n=r.int(2,2*d+2), k=r.int(2,6);
      return {n,d,k};
    }, x => gcd(x.n,x.d)===1);
    return only(lowest(`計算 ${F(n,d)} ÷ ${k}，請列式並將答案約成最簡分數。`,n,d*k,'',{
      equation:true,
      rubric:[{points:4,desc:`正確轉成乘以 ${F(1,k)}，或用其他正確方法表示除法`},{points:4,desc:'計算並約成正確的最簡分數'},{points:2,desc:'寫出正確答案'}],
      accepts:'可先約分，或用等值分數、等分及其他正確方法計算。',
      solution:[`除以 ${k} 等於乘以 ${F(1,k)}：${F(n,d)} × ${F(1,k)} ＝ ${ends(n,d*k)}。`],
      mistake:'除以整數時直接把分數乘以該整數。'
    }));
  }),
  revised(3,'e-r5-frdiv-r1','reason',['N-5-7'],'選出等分分數的算式並說明', r => {
    const {n,d,k}=until(() => {
      const d=r.int(3,9), n=r.int(2,12), k=r.int(2,6);
      return {n,d,k};
    }, x => x.n!==x.d && gcd(x.n,x.d)===1 && x.n!==x.d*x.k && x.d!==x.n*x.k);
    const c=r.pick([['緞帶','公尺'],['果汁','公升'],['麵糰','公斤']]);
    const a=F(n,d), b=F(d,n), u=F(1,k);
    return only(pickOne(r,`有 ${a} ${c[1]}的${c[0]}，平均分成 ${k} 份。哪個算式可以求出每份多少${c[1]}？請說明理由。`,
      `${a} × ${u}`,[`${a} × ${k}`,`${b} × ${u}`,`${b} × ${k}`],{
        explain:true,
        rubric:[{points:4,desc:'選出正確算式'},{points:6,desc:'說明每份是原來的幾分之一，並連結到乘法'}],
        accepts:'以等分或除以整數等於乘以其倒數說明均可。',
        solution:[`平均分成 ${k} 份，每份是原來的 ${u}，所以用 ${a} × ${u}。`],
        mistake:`把每份當成原來數量的 ${k} 倍，或顛倒原來分數的分子和分母。`
      }));
  }),
  revised(2,'e-r5-decdiv-r1','reason',['N-5-9'],'判斷小數除以整數時，商的小數點位置', r => {
    const places=r.pick([1,2]), a=until(()=>r.int(places===1?2:12,places===1?39:99),x=>x%10!==0), b=r.int(2,9), right=r.int(0,1)===1, up=r.int(0,1)===1;
    const v=dec(a*b,places), ans=dec(a,places), says=right?ans:up?dec(a*10,places):dec(a,places+1), one=places===1?'0.1':'0.01';
    return only(claim(r.pick(KIDS),`${v} ÷ ${b} ＝ ${says}。`,right,[`${v} 是 ${a*b} 個 ${one}，平均分成 ${b} 份，每份是 ${a*b} ÷ ${b} ＝ ${a} 個 ${one}，也就是 ${ans}。`],'只算數字，沒有對齊小數點的位置。'));
  }),
  revised(3,'e-r5-round-b1','basic',['N-5-11'],'在生活測量中用四捨五入法取概數', r => {
    const places=r.pick([1,2]), c=r.pick([
      ['一條繩子長','公尺',1,18],
      ['一包米重','公斤',1,19],
      ['一瓶水有','公升',1,4],
      ['跑 50 公尺用了','秒',8,13]
    ]);
    const whole=r.int(c[2],c[3]), first=r.int(1,places===1?8:9), second=places===2?r.int(1,8):null;
    const digit=r.int(1,9), prefix=places===1?`${whole}.${first}`:`${whole}.${first}${second}`;
    const raw=prefix+digit, scaled=Number(prefix.replace('.',''))+(digit>=5?1:0), answer=dec(scaled,places);
    return only(decimalItem(`${c[0]} ${raw} ${c[1]}。用四捨五入法取到小數第${places===1?'一':'二'}位，結果是多少${c[1]}？`,answer,c[1],{
      rubric:[{points:8,desc:'取到指定位置的數值正確；位數對但該進位沒進位，或不該進位卻進位，得這一項的一半分數，不足 1 分不計'},{points:2,desc:'寫出單位'}],
      accepts:'可用位值表或文字說明判斷；答案末尾補零也可。',
      solution:[`看小數第${places===1?'二':'三'}位是 ${digit}，${digit>=5?'進位':'捨去'}，得到 ${answer} ${c[1]}。`],
      mistake:'看錯決定是否進位的數位。'
    }));
  }),
  revised(2,'e-r5-area-b1','basic',['N-5-12'],'運用大面積單位的換算', r => {
    const mode=r.int(0,3), n=mode===2?r.int(15,90):r.int(2,35);
    const cases=[
      {prompt:`一座水庫的水面面積是 ${n} 平方公里，是多少公頃？`,value:n*100,unit:'公頃',factor:'1 平方公里 ＝ 100 公頃',calc:`${n} × 100 ＝ ${n*100}`},
      {prompt:`一片農地的面積是 ${n} 公頃，是多少公畝？`,value:n*100,unit:'公畝',factor:'1 公頃 ＝ 100 公畝',calc:`${n} × 100 ＝ ${n*100}`},
      {prompt:`一座公園的面積是 ${n} 公畝，是多少平方公尺？`,value:n*100,unit:'平方公尺',factor:'1 公畝 ＝ 100 平方公尺',calc:`${n} × 100 ＝ ${n*100}`},
      {prompt:`一座校園的面積是 ${n*1000} 平方公尺，是多少公頃？`,value:dec(n,1),unit:'公頃',factor:'1 公頃 ＝ 10000 平方公尺',calc:`${n*1000} ÷ 10000 ＝ ${dec(n,1)}`}
    ];
    const c=cases[mode], extra={
      equation:true, rubric:[{points:4,desc:'使用正確的面積單位換算關係'},{points:4,desc:'換算數值正確'},{points:2,desc:'寫出答案和單位'}],
      accepts:'使用連續換算或其他正確方法均可。',
      solution:[`${c.factor}，所以 ${c.calc} ${c.unit}。`],
      mistake:'混淆面積單位間的換算倍數。'
    };
    return only(mode===3?decimalItem(c.prompt,c.value,c.unit,extra):numberItem(c.prompt,c.value,c.unit,extra));
  }),
  revised(2,'e-r5-weight-b1','basic',['N-5-13'],'換算公噸與公斤', r => {
    const mode=r.int(0,2), tons=r.int(1,9), kg=r.int(1,9)*100, total=tons*1000+kg, t=dec(tons*10+kg/100);
    const extra={
      equation:true, rubric:[{points:4,desc:'使用 1 公噸等於 1000 公斤的關係'},{points:4,desc:'換算數值正確'},{points:2,desc:'完整寫出答案和單位'}],
      accepts:'可用等值小數、複名數或其他正確方法換算。',
      solution:[mode===0?`1 公噸 ＝ 1000 公斤，所以 ${t} × 1000 ＝ ${total} 公斤。`:mode===1?`1 公噸 ＝ 1000 公斤，所以 ${total} ÷ 1000 ＝ ${t} 公噸。`:`1 公噸 ＝ 1000 公斤，${total} 公斤 ＝ ${tons} 公噸 ＋ ${kg} 公斤。`],
      mistake:'把公噸與公斤的換算倍數當成 100。'
    };
    if(mode===0) return only(numberItem(`一輛貨車載了 ${t} 公噸的農產品，這些農產品重多少公斤？`,total,'公斤',extra));
    if(mode===1) return only(decimalItem(`一批回收紙重 ${total} 公斤，是多少公噸？`,t,'公噸',extra));
    return only(numbersItem(`一批收成的稻米重 ${total} 公斤，是幾公噸幾公斤？`,[
      {label:'公噸',unit:'公噸',value:tons},{label:'公斤',unit:'公斤',value:kg}
    ],extra));
  }),
  revised(2,'e-r5-capacity-b1','applied',['N-5-15'],'由水量和底面積求水深', r => {
    const length=r.pick([20,25,40,50]), width=until(()=>r.pick([20,25,40]),x=>x<=length), area=length*width, up=r.pick([10,20]), before=r.int(0,1)*r.int(5,15), litres=area*up/1000, height=before+up+r.int(5,15);
    const box=`容器內部長 ${length} 公分、寬 ${width} 公分、高 ${height} 公分。`;
    const rubric=[{points:4,desc:'正確處理公升和立方公分（或公分）的關係'},{points:4,desc:'用正確的方法求出水深'},{points:2,desc:'寫出答案和單位'}], accepts='先換算水的體積，或先求水每深 1 公分是多少公升，都可以。';
    const solution=[`${litres} 公升是 ${litres*1000} 立方公分。`,`容器的底面積是 ${length} × ${width} ＝ ${area} 平方公分，${litres*1000} ÷ ${area} ＝ ${up} 公分。`];
    return only(before
      ? wordItem(`一個直立的長方體容器裡，水深 ${before} 公分。${box}再倒進 ${litres} 公升的水，水深變成多少公分？`,before+up,'公分',{rubric,accepts,solution:[...solution,`水深變成 ${before} ＋ ${up} ＝ ${before+up} 公分。`],mistake:'忘記加上原來的水深。'})
      : wordItem(`把 ${litres} 公升的水倒進一個空的直立長方體容器。${box}水深多少公分？`,up,'公分',{rubric,accepts,solution,mistake:'只用水的體積除以容器的長，忽略寬。'}));
  }),
  revised(2,'e-r5-shape-b1','basic',['S-5-1'],'利用四邊形的內角和與平行四邊形的對角求角度', r => {
    const type=r.int(0,2), extra=(solution,mistake)=>({solution,mistake,accepts:'用算式、畫圖或文字說明都可以。'});
    if(type===0){
      const a=r.int(70,100),b=r.int(70,100),c=r.int(70,100),d=360-a-b-c;
      return only(numberItem(`一個四邊形的三個內角分別是 ${a} 度、${b} 度、${c} 度。第四個內角是多少度？`,d,'度',extra(['四邊形可分成兩個三角形，內角和是 360 度。',`360 － ${a} － ${b} － ${c} ＝ ${d} 度。`],'用三角形的內角和 180 度來減。')));
    }
    if(type===1){
      const a=r.int(50,85);
      return only(numberItem(`一個平行四邊形的一個內角是 ${a} 度。和它相鄰的內角是多少度？`,180-a,'度',extra([`平行四邊形的對角相等，兩個 ${a} 度的角一共 ${a} × 2 ＝ ${2*a} 度。`,`另外兩個角也相等：（360 － ${2*a}）÷ 2 ＝ ${180-a} 度。`],'以為相鄰的角也一樣大。')));
    }
    const a=until(()=>r.int(100,130),x=>x!==120), d=360-90-90-a;
    return only(numberItem(`一個四邊形有兩個內角是直角，另一個內角是 ${a} 度。最後一個內角是多少度？`,d,'度',extra(['四邊形的內角和是 360 度，一個直角是 90 度。',`360 － 90 － 90 － ${a} ＝ ${d} 度。`],'只減去一個直角。')));
  }),
  revised(2,'e-r5-sector-a1','applied',['S-5-3'],'以圓心角求扇形占全圓的分數', r => {
    const angle=r.pick([10,15,20,24,30,40,45,60,72,80,90,120,135,144,150,180,192,210,216,225,240,270,288,300,315,330]);
    const c=r.pick(['圓形花圃','圓形蛋糕','圓形轉盤','圓形桌巾']);
    return only(lowest(`一個${c}中的扇形部分，圓心角是 ${angle} 度。這個扇形是整個圓的幾分之幾？請約成最簡分數。`,angle,360,'',{
      equation:true, rubric:[{points:4,desc:'用除法、等分或等值分數，正確表示扇形和整個圓的關係'},{points:4,desc:'算出正確分數並約成最簡分數'},{points:2,desc:'寫出正確答案'}],
      accepts:'可用等值分數或其他正確方式推算。',
      solution:[`全圓是 360 度，因此扇形占全圓的 ${angle} ÷ 360 ＝ ${ends(angle,360)}。`],
      mistake:'把扇形圓心角當成全圓角度。'
    }));
  }),
  revised(2,'e-r5-plane-b1','basic',['S-5-6'],'辨認長方體面與面的平行或垂直關係', r => {
    const opposite=[['上面','下面'],['前面','後面'],['左面','右面']];
    const parallel=r.pick([true,false]), target=r.int(0,2);
    const pair=p=>`${p[0]}和${p[1]}`;
    const perpendicular=[];
    for(let i=0;i<3;i++) for(let j=i+1;j<3;j++) for(const a of opposite[i]) for(const b of opposite[j]) perpendicular.push([a,b]);
    const right=parallel?opposite[target]:r.pick(perpendicular);
    const wrong=parallel?r.sample(perpendicular,3):opposite;
    const object=r.pick(['長方體紙箱','長方體積木盒','長方體餅乾盒','長方體收納盒']);
    return only(pickOne(r,`從正面看一個${object}，它有上面、下面、前面、後面、左面和右面。下列哪一組面互相${parallel?'平行':'垂直'}？請說明理由。`,
      pair(right),wrong.map(pair),{
        explain:true,
        rubric:[{points:4,desc:'選出正確的一組面'},{points:6,desc:parallel?'用文字、圖示或模型說明這兩個面互相平行':'用文字、圖示或模型說明這兩個面互相垂直'}],
        accepts:'用長方體模型操作或圖示說明相對面或相鄰面的關係均可。',
        solution:[parallel?'長方體相對的兩個面互相平行。':'長方體相鄰的兩個面互相垂直。'],
        mistake:'把相對面和相鄰面的關係混淆。'
      }));
  }),
  revised(2,'e-r5-plane-a1','applied',['S-5-6'],'在生活情境中推理長方體面與牆面、地面的關係', r => {
    const wall=r.pick(['後面','左面','右面']), mode=r.int(0,2);
    const opposite={'後面':'前面','左面':'右面','右面':'左面'};
    const horizontal=['前面','後面','左面','右面'];
    const side=horizontal.filter(x=>x!==wall && x!==opposite[wall]);
    const object=r.pick(['櫃子','紙箱','鞋櫃','書櫃']);
    let prompt, right, wrong;
    if(mode===0){
      prompt=`除了貼牆的面，哪一個面平行於牆面？`;
      right=opposite[wall]; wrong=r.sample(['上面','下面',...side],3);
    }else if(mode===1){
      prompt=`除了接觸地面的下面，哪一個面平行於地面？`;
      right='上面'; wrong=r.sample(horizontal,3);
    }else{
      right=r.pick(side);
      prompt=`下列哪一個面同時垂直於牆面和地面？`;
      wrong=['上面',wall,opposite[wall]];
    }
    return only(pickOne(r,`一個長方體${object}平放在水平地面上，下面接觸地面，${wall}平貼著垂直的牆面。${prompt}請說明理由。`,right,wrong,{
      explain:true,
      rubric:[{points:4,desc:'選出正確的面'},{points:6,desc:'依長方體相對面平行或相鄰面垂直的關係，說明與牆面或地面的關係'}],
      accepts:'可用長方體模型、圖示或文字說明。',
      solution:[mode===0?`${right}與貼牆的${wall}相對，因此平行於牆面。`:mode===1?'上面和下面相對，下面接觸地面，所以上面平行於地面。':`${right}與貼牆的${wall}及接觸地面的下面都相鄰，因此同時垂直於牆面和地面。`],
      mistake:'混淆相對面平行與相鄰面垂直。'
    }));
  }),
  revised(3,'e-r5-expression-a1','applied',['R-5-1'],'以三步驟併式解決平均問題', r => {
    const mean=r.int(12,40), type=r.int(0,1);
    const [what,unit,each]=r.pick([['小庭每天閱讀的頁數','頁','平均每天讀多少頁？'],['一個攤位每天賣出的麵包數','個','平均每天賣出多少個？'],['一座果園每天採收的南瓜數','個','平均每天採收多少個？']]);
    const rubric=[{points:5,desc:'用一個算式正確表示平均的求法；先求總數再平均分，或其他等值的算式都可以'},{points:3,desc:'依運算順序計算正確'},{points:2,desc:'寫出答案和單位'}];
    if(type===0){
      const x=r.int(1,5), y=r.int(1,5), v=r.sample([mean-x-y,mean+x,mean+y],3);
      return only(wordItem(`下面是${what}：第一天 ${v[0]} ${unit}、第二天 ${v[1]} ${unit}、第三天 ${v[2]} ${unit}。這三天${each}請用一個算式記下做法。`,mean,unit,{rubric,accepts:'加數的順序可以不同。',
        solution:[`先求總數再平均分成 3 份：（${v[0]} ＋ ${v[1]} ＋ ${v[2]}）÷ 3 ＝ ${mean} ${unit}。`],mistake:'沒有加括號，只把最後一個數除以 3。'}));
    }
    const n=r.int(3,5), d=r.int(1,2), first=mean-d, last=mean+d*n;
    return only(wordItem(`下面是${what}：前 ${n} 天平均每天 ${first} ${unit}，第 ${n+1} 天 ${last} ${unit}。這 ${n+1} 天${each}請用一個算式記下做法。`,mean,unit,{rubric,accepts:'加數的順序可以不同。',
      solution:[`前 ${n} 天一共 ${first} × ${n} ${unit}，加上第 ${n+1} 天，再平均分成 ${n+1} 份：（${first} × ${n} ＋ ${last}）÷ ${n+1} ＝ ${mean} ${unit}。`],mistake:'直接把前幾天的平均和最後一天的數相加除以 2。'}));
  }),
  revised(4,'e-r5-law-a1','applied',['R-5-2'],'用分配律讓計算變簡單', r => {
    const base=r.pick([100,200,300]), diff=r.pick([1,2,3]), less=r.int(0,1)===1, price=less?base-diff:base+diff, n=r.int(4,29), total=price*n, sign=less?'－':'＋';
    const [one,unit]=r.pick([['一本故事書','本'],['一盒色鉛筆','盒'],['一個水壺','個'],['一組積木','組']]);
    return only(wordItem(`${one} ${price} 元，買 ${n} ${unit}共要多少元？請把 ${price} 看成 ${base} ${sign} ${diff}，用分配律計算，並寫出作法。`,total,'元',{
      rubric:[{points:6,desc:`把 ${base} 和 ${diff} 都乘以 ${n}，正確使用分配律`},{points:2,desc:'計算正確'},{points:2,desc:'寫出答案和單位'}],
      accepts:'乘數的順序可以交換；這題要練習分配律，只用直式算出正確答案，沒有用分配律的部分不給分。',
      solution:[`${price} × ${n} ＝（${base} ${sign} ${diff}）× ${n} ＝ ${base*n} ${sign} ${diff*n} ＝ ${total} 元。`],
      mistake:`只把 ${base} 乘以 ${n}，忘記 ${diff} 也要乘。`
    }));
  }),
  revised(3,'e-r5-formula-a1','applied',['R-5-3'],'代入面積或體積公式並以除法求未知邊長', r => {
    const mode=r.int(0,2), b=r.int(3,12), a=b+r.int(1,10), h=r.int(2,10);
    let prompt, answer, equation, solution;
    if(mode===0){
      const s=a*b;
      prompt=`長方形面積公式是 S ＝ a × b，S 代表面積，a 代表長，b 代表寬。一個長方形的面積是 ${s} 平方公分，寬是 ${b} 公分。`;
      answer=a; equation=`${s} ＝ a × ${b}`; solution=`${s} ÷ ${b} ＝ ${a}`;
    }else if(mode===1){
      const s=a*h;
      prompt=`平行四邊形面積公式是 S ＝ a × h，S 代表面積，a 代表底，h 代表對應的高。一個平行四邊形的面積是 ${s} 平方公分，高是 ${h} 公分。`;
      answer=a; equation=`${s} ＝ a × ${h}`; solution=`${s} ÷ ${h} ＝ ${a}`;
    }else{
      const v=a*b*h;
      prompt=`長方體體積公式是 V ＝ a × b × h，V 代表體積，a 代表長，b 代表寬，h 代表高。一個長方體的體積是 ${v} 立方公分，寬是 ${b} 公分，高是 ${h} 公分。`;
      answer=a; equation=`${v} ＝ a × ${b} × ${h}`; solution=`${v} ÷（${b} × ${h}）＝ ${a}`;
    }
    return only(wordItem(`${prompt}請寫出（1）將已知數字代入公式後的等式；（2）未知的 a 是多少公分？`,answer,'公分',{
      equation:true,
      rubric:[{points:4,desc:'將所有已知數字正確代入公式，保留未知符號 a'},{points:3,desc:'用除法、逆推或其他正確方法求未知的邊長'},{points:1,desc:'計算正確'},{points:2,desc:'寫出答案和單位'}],
      accepts:'代入公式的乘數順序可交換；可分步除或先求已知乘數的積。',
      solution:[`代入公式：${equation}。`,`用除法求未知邊長：${solution} 公分。`],
      mistake:'把已知面積或體積再乘以已知邊長。'
    }));
  }),
  revised(2,'f-r5-mixed-r1','reason',['N-6-5'],'分清楚「全部的幾分之幾」和「幾分之幾公尺」', r => {
    const category=r.int(0,2), k=r.pick([2,4,5]);
    const a=category===1?10:until(()=>r.int(category===0?1:11,category===0?9:30),x=>x%k===0&&x*k>10);
    const amount=dec(a), answer=['甲','一樣多','乙'][category], left=[dec(a*100-a*100/k,3),dec(a*100-1000/k,3)];
    const c=r.pick([{object:'繩子',unit:'公尺',action:'剪掉'},{object:'果汁',unit:'公升',action:'喝掉'},{object:'麵粉',unit:'公斤',action:'用掉'}]);
    return only(pickOne(r,`甲、乙各有 ${amount} ${c.unit}的${c.object}。甲${c.action}自己全部的 ${F(1,k)}，乙${c.action} ${F(1,k)} ${c.unit}。算一算兩人各剩下多少，誰剩下的較多？`,answer,
      ['甲','乙','一樣多'].filter(x=>x!==answer),{explain:true,work:'large',
        solution:[`甲${c.action} ${amount} × ${F(1,k)} ＝ ${dec(a*100/k,3)} ${c.unit}，剩下 ${amount} － ${dec(a*100/k,3)} ＝ ${left[0]} ${c.unit}。`,`乙${c.action} ${F(1,k)} ＝ ${dec(1000/k,3)} ${c.unit}，剩下 ${amount} － ${dec(1000/k,3)} ＝ ${left[1]} ${c.unit}，所以${category===1?'兩人剩下一樣多':`${answer}剩下的較多`}。`],
        mistake:'把「全部的幾分之幾」直接當成「幾分之幾」個單位。',
        rubric:[{points:4,desc:'正確求出甲剩下的量'},{points:4,desc:'正確求出乙剩下的量'},{points:2,desc:'選出正確答案'}],
        accepts:'用分數或小數計算都可以。'
      }));
  }),
  revised(4,'f-r5-law-a1','applied',['R-6-1'],'小數的分配律和整數一樣', r => {
    const n=r.int(3,9), b=r.int(12,29), c=until(()=>r.int(2,11),x=>(x+b)%10!==0), minus=r.int(0,1)===1, v=dec(n*(minus?b-c:b+c)), sign=minus?'－':'＋';
    const [one,big,small,unit,box]=r.pick([['每份材料包','紅緞帶','藍緞帶','公尺','份材料包'],['每個禮盒','蘋果汁','葡萄汁','公升','個禮盒'],['每個袋子','白米','紅豆','公斤','個袋子']]);
    return only(decimalItem(`${one}有 ${dec(b)} ${unit}的${big}和 ${dec(c)} ${unit}的${small}。${n} ${box}裡，${minus?`${big}一共比${small}多`:`${big}和${small}一共有`}多少${unit}？請列式計算，並指出可以用來合併計算的共同乘數。`,v,unit,{equation:true,work:'large',
      rubric:[{points:4,desc:'依情境正確列式'},{points:2,desc:'指出共同乘數'},{points:2,desc:'計算正確'},{points:2,desc:'寫出答案和單位'}],
      accepts:'接受等值的算式或圖示；沒有指出共同乘數時，其他做對的步驟照樣給分。',
      solution:[`${big}一共 ${dec(b)} × ${n}，${small}一共 ${dec(c)} × ${n}，共同乘數是 ${n}。`,`合併成（${dec(b)} ${sign} ${dec(c)}）× ${n} ＝ ${v} ${unit}。`],
      mistake:'只把其中一個數乘以共同乘數。'}));
  }),
  revised(2,'f-r5-rel-a1','data',['R-6-2'],'從表格找出每段時間的變化並推算', r => {
    const type=r.int(0,2), start=type===0?r.int(18,30):type===1?r.int(40,90):r.int(100,400);
    const change=type===0?r.int(1,2):type===1?r.int(3,6):r.int(20,50);
    const t=type===0?r.int(4,7):type===1?r.int(3,6):r.int(3,9);
    const value=i=>start+(type===2?1:-1)*change*i;
    const time=type===0?'分鐘':type===1?'分鐘':'週', unit=['公分','公升','元'][type];
    const name=['蠟燭長度','水箱裡的水量','存款'][type], interval=type===0?10:1;
    const rows=(type===0?[0,1,2,3]:[0,1,2]).map(i=>[i*interval,value(i)]);
    const context=['一支蠟燭燃燒','水箱持續排水','一筆存款持續增加'][type];
    return pictured({type:'table',head:[`經過時間（${time}）`,`${name}（${unit}）`],rows},
      wordItem(`下表記錄${context}的情形。假設每 ${interval} ${time}的變化量都相同，經過 ${t*interval} ${time}時，${name}是多少${unit}？`,value(t),unit,{
        solution:[`由表中相鄰兩筆可知，每 ${interval} ${time}${type===2?'增加':'減少'} ${change} ${unit}。`,`經過 ${t} 個 ${interval} ${time}，${name}是 ${start} ${type===2?'＋':'－'} ${change} × ${t} ＝ ${value(t)} ${unit}。`],
        mistake:'把表中最後一筆當成開始的數量。',
        rubric:[{points:4,desc:'找出每段時間的變化量和方向'},{points:4,desc:'正確推算後來的數量'},{points:2,desc:'寫出答案和單位'}],
        accepts:'逐步推算、列表或其他正確方法均可。'
      }));
  }),
  revised(2,'f-r5-rel-r1','reason',['R-6-2'],'觀察表格中兩個數量不變的關係', r => {
    const type=r.int(0,3), variant=r.int(0,1), a=r.int(2,5), b=r.int(6,10);
    const rows=type===0?[[a,b+2],[a+1,b+1],[a+2,b]]:
      type===1?[[4,4+a],[7,7+a],[11,11+a]]:
      type===2?[[2,6*a],[3,4*a],[4,3*a]]:
      [[2,2*a],[4,4*a],[7,7*a]];
    const contexts=[
      [
        {head:['紅球數（顆）','白球數（顆）'],text:'盒中紅球與白球的顆數'},
        {head:['男生人數（人）','女生人數（人）'],text:'不同小組的男生與女生人數'}
      ],
      [
        {head:['弟弟的年齡（歲）','哥哥的年齡（歲）'],text:'弟弟與哥哥在不同年份的年齡'},
        {head:['妹妹的年齡（歲）','姊姊的年齡（歲）'],text:'妹妹與姊姊在不同年份的年齡'}
      ],
      [
        {head:['長方形的寬（公分）','長方形的長（公分）'],text:'幾個長方形的寬和長'},
        {head:['每排座位數（個）','排數（排）'],text:'幾種座位排列的每排座位數和排數'}
      ],
      [
        {head:['購買本數（本）','總價（元）'],text:'購買同價筆記本的本數和總價'},
        {head:['盒數（盒）','總顆數（顆）'],text:'每盒裝相同數量的球時，盒數和總顆數'}
      ]
    ];
    const options=['兩個數的和不變','兩個數的差不變','兩個數相乘的積不變','第二個數除以第一個數的商不變'];
    const c=contexts[type][variant];
    const explanation=[
      `每列兩數的和都是 ${a+b+2}。`,
      `每列第二個數減第一個數都是 ${a}。`,
      `每列兩數的積都是 ${12*a}。`,
      `每列第二個數除以第一個數的商都是 ${a}。`
    ][type];
    return pictured({type:'table',head:c.head,rows},
      pickOne(r,`下表記錄${c.text}。觀察表中的每一列，哪個敘述成立？`,options[type],options.filter((_,i)=>i!==type),{
        explain:true,solution:[explanation],mistake:'只檢查一列，沒有比較其他列。',
        rubric:[{points:4,desc:'選出正確敘述'},{points:6,desc:'用表中各列說明該關係如何保持不變'}],
        accepts:'用算式或文字逐列比較均可。'
      }));
  }),
  revised(2,'f-r5-rel-expr-b1','basic',['R-6-3'],'用符號表示兩個數量的關係', r => {
    const type=r.int(0,3), n=r.int(4,12), k=r.int(2,5);
    const prompts=[
      `一條繩子剪成兩段，長度分別是 x 公尺和 y 公尺，全長 ${n} 公尺。`,
      `哥哥有 y 張卡片，弟弟有 x 張，哥哥比弟弟多 ${n} 張。`,
      `長方形長 x 公分、寬 y 公分，面積是 ${n} 平方公分。`,
      `每盒裝 ${k} 顆球，x 盒共有 y 顆球。`
    ];
    const opts=type===3?
      [`y ＝ ${k} × x`,`y ＝ x ＋ ${k}`,`y ＝ x － ${k}`,`x ＝ ${k} × y`]:
      [`x ＋ y ＝ ${n}`,`y － x ＝ ${n}`,`x × y ＝ ${n}`,`y ＝ ${n} × x`];
    return only(pickOne(r,`${prompts[type]}哪個式子表示題意？`,opts[type===3?0:type],opts.filter((_,i)=>i!==(type===3?0:type)),{
      solution:[type===0?`兩段長度合起來是 ${n} 公尺，所以 x ＋ y ＝ ${n}。`:type===1?`哥哥的張數減弟弟的張數是 ${n}，所以 y － x ＝ ${n}。`:type===2?`長乘以寬等於面積，所以 x × y ＝ ${n}。`:`每盒 ${k} 顆，x 盒共 y 顆，所以 y ＝ ${k} × x。`],
      mistake:'沒有依照情境分辨數量之間的運算關係。',
      rubric:[{points:10,desc:'選出正確關係式'}],
      accepts:'選出與題意相符的選項即可。'
    }));
  }),
  revised(3,'f-r5-rel-eq-b1','applied',['R-6-4'],'用乘法與加法原理計數', r => {
    const a=r.int(2,6), b=r.int(2,6), c=r.int(2,5), type=r.int(0,2), total=a*b+c;
    const prompts=[
      `從甲地到乙地有 ${a} 條路，從乙地到丙地有 ${b} 條路，另有 ${c} 條從甲地直接到丙地的路。這些路只在甲、乙、丙三地相接。從甲地到丙地，不走回頭路，共有幾種走法？`,
      `餐廳有 ${a} 種主餐和 ${b} 種飲料，套餐選一種主餐和一種飲料；也可以只選 ${c} 種單點餐點中的一種。選一份套餐或一份單點，共有幾種選法？`,
      `活動入場可以先選 ${a} 種導覽之一，再選 ${b} 種手作之一；也可以只選 ${c} 種展覽票中的一種。選一組導覽加手作或一張展覽票，共有幾種選法？`
    ];
    return only(wordItem(prompts[type],total,'種',{
      solution:[`第一類有 ${a} × ${b} ＝ ${a*b} 種。`,`再加上另一類 ${c} 種，共 ${a*b} ＋ ${c} ＝ ${total} 種。`],
      mistake:'把兩階段的選擇直接相加，或漏掉另一類。',
      rubric:[{points:4,desc:'正確求出第一類的種數'},{points:4,desc:'正確加上另一類的種數'},{points:2,desc:'寫出答案和單位'}],
      accepts:'分步列式、列表、樹狀圖或有系統的枚舉均可。'
    }));
  }),
  revised(3,'f-r5-rel-eq-a1','applied',['R-6-4'],'利用年齡差不變解決倍數問題', r => {
    const past=r.int(0,1)===1;
    const x=until(()=> {
      const c=r.int(4,14), d=r.int(24,38), k=past?r.int(3,5):r.int(2,3);
      const target=d/(k-1), years=past?c-target:target-c;
      return {c,d,k,target,years};
    },z=>Number.isInteger(z.years)&&z.years>=1&&z.years<=15&&z.target>=1&&z.c+z.d<=60);
    const p=x.c+x.d;
    return only(wordItem(`媽媽今年 ${p} 歲，孩子今年 ${x.c} 歲。${past?'幾年前':'再過幾年'}媽媽的年齡剛好是孩子的 ${x.k} 倍？`,x.years,'年',{
      solution:[`兩人的年齡差固定是 ${p} － ${x.c} ＝ ${x.d} 歲；當媽媽是孩子的 ${x.k} 倍時，年齡差相當於孩子年齡的 ${x.k-1} 倍。`,`那時孩子是 ${x.d} ÷ ${x.k-1} ＝ ${x.target} 歲，因此是${past?`${x.c} － ${x.target}`:`${x.target} － ${x.c}`} ＝ ${x.years} 年${past?'前':'後'}。`],
      mistake:'以為兩人的年齡差會隨時間改變。',
      rubric:[{points:4,desc:'用年齡差、列表、畫圖或逐年嘗試，正確表示兩人年齡的變化'},{points:4,desc:'找出剛好符合倍數的那一年'},{points:2,desc:'寫出相差的年數和單位'}],
      accepts:'列表、畫圖、依序嘗試或其他正確方法均可。'
    }));
  }),
  revised(2,'f-r5-chance-a1','data',['D-6-2'],'根據統計紀錄判斷可能性', r => {
    const high=r.int(78,88), low=r.int(2,5), mid=100-high-low, type=r.int(0,2), ask=r.int(0,2);
    const c=[
      {head:['天氣','天數'],names:['晴天','陰天','雨天'],intro:'某地記錄最近 100 天的天氣',next:'下一天的天氣',verb:'是'},
      {head:['午餐選擇','人次'],names:['飯','麵','水餃'],intro:'餐廳記錄最近 100 人次各選一種午餐的情形',next:'下一位客人的午餐選擇',verb:'選'},
      {head:['交通方式','人次'],names:['公車','自行車','步行'],intro:'園區記錄最近 100 人次各以一種交通方式到訪的情形',next:'下一位訪客的交通方式',verb:'搭乘或使用'}
    ][type];
    const h=c.names[0], l=c.names[2], subject=type===0?'下一天':'下一位';
    const event=x=>type===0?`${subject}是${x}`:type===1?`${subject}選${x}`:`${subject}以${x}到訪`;
    const right=[`${event(h)}很有可能`,`${event(l)}很不可能`,`${event(h)}比${event(l)}更有可能`][ask];
    const wrong=[`${event(l)}比${event(h)}更有可能`,`${event(h)}一定會發生`,`${event(l)}一定不會發生`];
    return pictured({type:'table',head:c.head,rows:[[h,high],[c.names[1],mid],[l,low]]},
      pickOne(r,`${c.intro}。根據這份紀錄，對${c.next}的推測，哪個說法最合適？`,right,wrong,{
        explain:true,
        solution:[`${h}有 ${high} ${type===0?'天':'人次'}，${l}有 ${low} ${type===0?'天':'人次'}，差距很大；紀錄可作為推測參考，但不能確定下一次的結果。`],
        mistake:'把過去的次數當成下一次一定發生或一定不發生。',
        rubric:[{points:4,desc:'選出最合適的說法'},{points:6,desc:'引用表中的次數說明理由；和總次數比，或和另一類比，都可以'}],
        accepts:'以次數或比例比較並正確說明均可。'
      }));
  }),
];
