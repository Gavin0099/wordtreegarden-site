// R5 offline candidates: original questions; no publication or review status implied.
import {q, only, numberItem, wordItem, decimalItem, claim, lowest, dec, F, KIDS, pickOne} from './math-g56-kit.mjs';

const revised = (...args) => ({...q(...args), version: 2});

export const R5_TEMPLATES = [
  q('e-r5-multi-b1','applied',['N-5-2'],'三步驟情境與合併算式',r=>{const a=r.int(3,9),b=r.int(2,8),c=r.int(2,6),d=r.int(2,8),n=(a+b)*c-d; return only(wordItem(`每盒有紅色貼紙 ${a} 張和藍色貼紙 ${b} 張，${c} 盒的內容都一樣。拿出 ${d} 張送人後，還剩多少張貼紙？請用一個算式表示並算出答案。`,n,'張',{rubric:[{points:5,desc:'用一個算式正確表示三步驟的數量關係'},{points:3,desc:'計算正確'},{points:2,desc:'寫出正確答案'}],accepts:'合併算式只要正確表示數量關係即可。',solution:[`每盒有 ${a} ＋ ${b} ＝ ${a+b} 張，${c} 盒共有 ${a+b} × ${c} ＝ ${(a+b)*c} 張。`,`送人後剩下（${a} ＋ ${b}）× ${c} － ${d} ＝ ${n} 張。`],mistake:'忘記每盒都有兩種貼紙，或忘記扣掉送出的貼紙。'}));}),
  q('e-r5-share-b1','basic',['N-5-6'],'整數除法表示為分數',r=>{const a=r.int(1,7),b=r.int(8,12);return only(lowest(`有 ${a} 公尺長的繩子，平均分成 ${b} 段，每段長多少公尺？`,a,b,'公尺',{solution:[`平均分成 ${b} 份，每份是 ${a} ÷ ${b} ＝ ${F(a,b)} 公尺，必要時可約分。`],mistake:'把總長與份數顛倒。'}));}),
  q('e-r5-frdiv-b1','basic',['N-5-7'],'真分數除以整數',r=>{const d=r.int(2,6),n=1,k=r.int(2,5);return only(lowest(`計算 ${F(n,d)} ÷ ${k}，結果是多少？`,n,d*k,'',{solution:[`把 ${F(n,d)} 再平均分成 ${k} 份，每份是 ${F(n,d*k)}。`],mistake:'分子分母都乘以除數，數值沒有變小。'}));}),
  q('e-r5-frdiv-r1','reason',['N-5-7'],'比較分數平均分配',r=>{const d=r.int(2,8),k=r.int(2,5),right=r.int(0,1)===1;return only(claim(r.pick(KIDS),`${F(1,d)} 公升果汁平均分給 ${k} 人，每人得到 ${right?F(1,d*k):F(1,d)} 公升。`,right,[`把 ${F(1,d)} 再分成 ${k} 等份，每人是 ${F(1,d*k)} 公升。`],'把分配前的總量當成每人的量。'));}),
  q('e-r5-decdiv-r1','reason',['N-5-9'],'判斷小數除法商的位值',r=>{const a=r.int(2,9),b=r.int(2,5),v=dec(a*b,1),ans=dec(a,1),right=r.int(0,1)===1;return only(claim(r.pick(KIDS),`${v} ÷ ${b} ＝ ${right?ans:a}。`,right,[`${v} 是 ${a*b} 個 0.1，平均分成 ${b} 份，每份 ${a} 個 0.1，也就是 ${ans}。`],'忽略小數的位值，直接把個數當成整數商。'));}),
  q('e-r5-round-b1','basic',['N-5-11'],'小數四捨五入',r=>{const a=r.int(1,8),t=r.int(1,8),h=r.int(5,9),v=`${a}.${t}${h}`;return only(decimalItem(`把 ${v} 四捨五入到小數第一位，是多少？`,`${a}.${t+1}`,'',{solution:[`百分位是 ${h}，要進位，所以十分位 ${t} 增加 1，得到 ${a}.${t+1}。`],mistake:'只去掉百分位，沒有依它的數字決定進位。'}));}),
  q('e-r5-area-b1','basic',['N-5-12'],'公頃與平方公尺換算',r=>{const a=r.int(2,9);return only(numberItem(`${a} 公頃等於多少平方公尺？`,a*10000,'平方公尺',{solution:[`1 公頃是 10000 平方公尺，所以 ${a} × 10000 ＝ ${a*10000} 平方公尺。`],mistake:'把公頃換算成平方公尺時只乘以 100。'}));}),
  q('e-r5-weight-b1','basic',['N-5-13'],'公噸與公斤換算',r=>{const a=r.int(2,9);return only(numberItem(`${a} 公噸等於多少公斤？`,a*1000,'公斤',{solution:[`1 公噸是 1000 公斤，所以 ${a} × 1000 ＝ ${a*1000} 公斤。`],mistake:'把公噸換成公斤時乘以 100。'}));}),
  q('e-r5-capacity-b1','basic',['N-5-15'],'立方公分與毫升',r=>{const a=r.int(3,9),b=r.int(4,9),c=r.int(2,8),v=a*b*c;return only(wordItem(`一個長方體容器的內部長 ${a} 公分、寬 ${b} 公分、高 ${c} 公分。裝滿水是幾毫升？`,v,'毫升',{solution:[`內部體積 ${a} × ${b} × ${c} ＝ ${v} 立方公分。`,`1 立方公分是 1 毫升，所以是 ${v} 毫升。`],mistake:'把三邊相加，沒有求內部體積。'}));}),
  q('e-r5-shape-b1','basic',['S-5-1'],'四邊形內角和',r=>{const a=r.int(70,100),b=r.int(70,100),c=r.int(70,100),d=360-a-b-c;return only(numberItem(`一個四邊形的三個內角分別是 ${a} 度、${b} 度、${c} 度。第四個內角是多少度？`,d,'度',{solution:[`四邊形可分成兩個三角形，內角和是 360 度。`,`360 － ${a} － ${b} － ${c} ＝ ${d} 度。`],mistake:'把四邊形的內角和誤用成 180 度。'}));}),
  q('e-r5-sector-a1','applied',['S-5-3'],'扇形角度與全圓',r=>{const k=r.pick([2,3,4,5,6,8,9,10,12]),v=360/k;return only(numberItem(`一個圓平均分成 ${k} 個一樣大的扇形，其中一個扇形的圓心角是多少度？`,v,'度',{solution:[`整個圓的圓心角是 360 度，平均分成 ${k} 份：360 ÷ ${k} ＝ ${v} 度。`],mistake:'用 180 度當作一整圈。'}));}),
  q('e-r5-plane-b1','basic',['S-5-6'],'長方體相對面關係',r=>{const right=r.int(0,1)===1;const n=r.pick(['長方體紙盒','長方體木塊','長方體積木','長方體箱子']);return only(claim(r.pick(KIDS),`${n}的上面和下面${right?'互相平行':'互相垂直'}。`,right,[`長方體的上面和下面是相對的兩個面，互相平行。`],'把相鄰的面和相對的面混淆。'));}),
  q('e-r5-plane-a1','applied',['S-5-6'],'長方體相鄰面關係',r=>{const n=r.pick(['紙盒','木箱','積木','禮物盒']),a=r.int(3,9),b=r.int(3,9),c=r.int(3,9),right=r.int(0,1)===1;return only(claim(r.pick(KIDS),`一個長方體${n}的長、寬、高分別是 ${a}、${b}、${c} 公分。它的底面和前面${right?'互相垂直':'互相平行'}。`,right,[`底面與前面相鄰，沿著共同的邊相交成直角，所以互相垂直。`],'只看邊長，忽略相鄰面的夾角。'));}),
  revised('e-r5-expression-a1','applied',['R-5-1'],'三步驟整數算式', r => {
    const a=r.int(3,8),b=r.int(4,9),c=r.int(2,6),d=r.int(2,5),v=(a*b+c)*d;
    return only(wordItem(`每盒有 ${b} 袋珠子，每袋 ${a} 顆，另外還有 ${c} 顆。共有 ${d} 盒一樣的珠子。請用一個包含三個運算步驟的合併算式表示總顆數，並算出答案。`,
      v, '顆',{
        rubric: [{points:5,desc:'用一個合併算式正確表示三步驟的數量關係'},
          {points:3,desc:'計算正確'},
          {points:2,desc:'寫出正確答案'}],
        accepts:'合併算式只要正確表示數量關係，等值的不同寫法都可接受。',
        solution: [`一盒有 ${a} × ${b} ＋ ${c} ＝ ${a*b+c} 顆。`,`共有（${a} × ${b} ＋ ${c}）× ${d} ＝ ${v} 顆。`],
        mistake:'只把袋裝珠子乘以盒數，漏掉每盒另外的珠子。'}));
  }),
  revised('e-r5-law-a1','applied',['R-5-2'],'乘法分配律', r => {
    const a=r.int(3,9),b=r.int(11,19),c=r.int(2,8),v=a*(b+c);
    return only(wordItem(`每個班有 ${a} 位同學，每位同學各領到 ${b} 張紅色貼紙和 ${c} 張藍色貼紙。這個班一共領到多少張貼紙？請列式計算，並指出可以用來合併計算的共同乘數。`,
      v, '張',{
        rubric: [{points:4,desc:'依情境正確列式'},
          {points:2,desc:'指出共同乘數'},
          {points:2,desc:'計算正確'},
          {points:2,desc:'寫出正確答案'}],
        accepts:'接受數學上等值的算式，以及搭配算式的圖示；未指出共同乘數只扣該項分數。',
        solution: [`紅色和藍色貼紙分別有 ${a} × ${b}、${a} × ${c} 張。`,`共同乘數是 ${a}，所以 ${a} ×（${b} ＋ ${c}）＝ ${v} 張。`],
        mistake:'合併後把共同的乘數加上去。'}));
  }),
  revised('e-r5-formula-a1','applied',['R-5-3'],'以公式求長方形邊長', r => {
    const a=r.int(3,9),b=r.int(4,12),v=a*b;
    return only(wordItem(`長方形面積公式是 A ＝ L × W，A 表示面積，L 表示長，W 表示寬。一塊長方形板面積 ${v} 平方公分，寬 ${a} 公分。請把已知數值代入原公式，用符號表示未知的長並列式求出長是多少公分。`,
      b, '公分',{
        rubric: [{points:5,desc:'以符號表示未知長，並將已知數值正確代入面積公式'},
          {points:3,desc:'列出求未知長的運算並計算正確'},
          {points:2,desc:'寫出正確答案'}],
        accepts:'未知長可用 L、□ 等符號表示；正確的等值寫法均可接受。',
        solution: [`代入原公式：${v} ＝ L × ${a}。`,`所以 L ＝ ${v} ÷ ${a} ＝ ${b}，長是 ${b} 公分。`],
        mistake:'已知面積和寬時仍把兩數相乘。'}));
  }),
  q('f-r5-mixed-r1','reason',['N-6-5'],'整數、小數與分數的生活運算',r=>{const a=r.int(1,5),b=r.int(1,9),right=r.int(0,1)===1,v=dec(a*10+b+5,1),wrong=dec(a*10+b,1);return only(claim(r.pick(KIDS),`一條緞帶長 ${a} 公尺，接上 ${dec(b,1)} 公尺，最後再接上 ${F(1,2)} 公尺，接好後全長 ${right?v:wrong} 公尺。`,right,[`半公尺是 0.5 公尺，三段長度相加：${a} ＋ ${dec(b,1)} ＋ 0.5 ＝ ${v} 公尺。`],'只加整數和小數，漏掉半公尺。'));}),
  revised('f-r5-law-a1','applied',['R-6-1'],'小數乘法分配律', r => {
    const a=r.int(2,8),b=r.int(2,9),c=r.int(2,9),v=dec(a*(b+c),1);
    return only(decimalItem(`每份材料包各有 0.${b} 公尺紅緞帶和 0.${c} 公尺藍緞帶。${a} 份材料包共有多少公尺緞帶？請列式計算，並指出可以用來合併計算的共同乘數。`,
      v, '公尺',{equation:true,work:'large',
        rubric: [{points:4,desc:'依情境正確列式'},
          {points:2,desc:'指出共同乘數'},
          {points:2,desc:'計算正確'},
          {points:2,desc:'寫出正確答案'}],
        accepts:'接受數學上等值的算式，以及搭配算式的圖示；未指出共同乘數只扣該項分數。',
        solution: [`紅、藍緞帶長度分別是 ${a} × 0.${b}、${a} × 0.${c} 公尺。`,`共同乘數是 ${a}，合併為 ${a} ×（0.${b} ＋ 0.${c}）＝ ${v} 公尺。`],
        mistake:'把兩個乘積的共同乘數也相加。'}));
  }),
  q('f-r5-rel-a1','applied',['R-6-2'],'固定總量的數量關係',r=>{const total=r.int(30,80),used=r.int(5,25);return only(wordItem(`一本筆記本有 ${total} 頁，已寫了 ${used} 頁，其餘都是空白頁。空白頁有多少頁？`,total-used,'頁',{solution:[`已寫頁數加空白頁數固定是 ${total}，所以空白頁數是 ${total} － ${used} ＝ ${total-used} 頁。`],mistake:'把已寫頁數加到總頁數上。'}));}),
  q('f-r5-rel-r1','reason',['R-6-2'],'固定差的數量關係',r=>{const a=r.int(5,12),d=r.int(2,6),k=r.int(1,8),right=r.int(0,1)===1;return only(claim(r.pick(KIDS),`姐姐現在 ${a+d} 歲，妹妹現在 ${a} 歲。${k} 年後，兩人年齡相差 ${right?d:d+k} 歲。`,right,[`兩人都增加 ${k} 歲，差仍是 ${a+d} － ${a} ＝ ${d} 歲。`],'只替其中一人增加年齡。'));}),
  q('f-r5-rel-expr-b1','basic',['R-6-3'],'從單價與數量表達總價',r=>{const a=r.int(3,9)*10,n=r.int(2,9),v=a*n;return only(wordItem(`每本筆記本 ${a} 元，買 ${n} 本共多少元？請列式計算。`,v,'元',{solution:[`每本價錢乘以本數：${a} × ${n} ＝ ${v} 元。`],mistake:'把單價與本數相加。'}));}),
  revised('f-r5-rel-eq-b1','basic',['R-6-4'],'由數量關係求總數', r => {
    const a=r.int(3,9),x=r.int(2,6),b=r.int(2,8),v=a*x+b;
    return only(pickOne(r,`每袋有 ${a} 顆糖，買 ${x} 袋後再拿到 ${b} 顆糖。依照袋數、每袋顆數和另外拿到的顆數之間的關係，哪個算式可以求出總顆數？請選出算式，算出總顆數並說明理由。`,
      `${a} × ${x} ＋ ${b}`,[`${a} ＋ ${x} ＋ ${b}`,
      `${a} × ${x} － ${b}`,`${a} ×（${x} ＋ ${b}）`],{explain:true,
        rubric: [{points:4,desc:'選出正確算式'},
          {points:3,desc:'算出正確總顆數'},
          {points:3,desc:'說明數量關係'}],
        solution:[`袋裝的糖有 ${a} × ${x} 顆，再加另外的 ${b} 顆：${a} × ${x} ＋ ${b} ＝ ${v} 顆。`],
        mistake:'把另外的糖也當作每袋都有。'}));
  }),
  revised('f-r5-rel-eq-a1','applied',['R-6-4'],'由剩餘數量反求人數', r => {
    const a=r.int(5,9),b=r.int(2,4),x=r.int(3,8),remaining=r.int(10,25),total=a*x+b+remaining;
    return only(wordItem(`有 ${total} 張卡片，每人分 ${a} 張，分給一些人後，又送出 ${b} 張，最後剩下 ${remaining} 張。依照總數、分出的張數和剩餘張數之間的關係，請列式算出分給多少人。`,
      x, '人',{
        rubric: [{points:5,desc:'根據總數與剩餘數量的關係列出求分給人數的算式'},
          {points:3,desc:'計算正確'},
          {points:2,desc:'寫出正確答案'}],
        accepts:'接受能呈現數量關係的等值算式或策略；單獨畫圖須明確呈現題目要求的數量關係，才能得到列式與關係的分數。',
        solution: [`分給人的卡片共有 ${total} － ${b} － ${remaining} ＝ ${a*x} 張。`,`${a*x} ÷ ${a} ＝ ${x} 人。`],
        mistake:'忘記扣除另外送出的卡片，或把分出的張數當成人數。'}));
  }),
  q('f-r5-chance-a1','applied',['D-6-2'],'比較同總數的抽取機會',r=>{const a=r.int(2,7),b=a+r.int(1,3),total=12;return only(pickOne(r,`甲袋有紅球 ${a} 顆、白球 ${total-a} 顆；乙袋有紅球 ${b} 顆、白球 ${total-b} 顆。球大小重量相同，各袋隨機取一顆。想取到紅球，選哪袋較有利？`,'乙袋',['甲袋','兩袋一樣'],{explain:true,solution:[`兩袋各有 ${total} 顆球，乙袋紅球 ${b} 顆比甲袋 ${a} 顆多，所以選乙袋。`],mistake:'只比較白球的數量。'}));}),
];
