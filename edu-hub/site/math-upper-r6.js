// Kinds written in R6 to replace items that did not match the official curriculum text (EDU-NEXT-10H-R6). Offline candidates, never published.
import {revised, only, group, pictured, drawItem, choiceItem, wordItem, decimalItem, claim, until, dec, F, KIDS, pickOne} from './math-upper-kit.js';

// Five values over time that could really be measured: a winter day warming up and cooling down, a growing plant, monthly water use.
const series = r => {
  const kind=r.int(0,2), values=[];
  if(kind===0){ let v=r.int(2,4)*2; values.push(v); for(const s of [r.int(1,2),r.int(1,2),r.int(0,1),-r.int(1,2)]) values.push(v+=s*2); }
  if(kind===1){ let v=2; values.push(v); for(let i=0;i<4;i++) values.push(v+=r.int(1,2)*2); }
  if(kind===2) for(let i=0;i<5;i++) values.push(r.int(3,8)*5);
  return {values, ...[
    {title:'一天的氣溫',unit:'度',head:'時間',labels:['8 時','10 時','12 時','14 時','16 時'],step:2,max:20},
    {title:'豆苗的高度',unit:'公分',head:'時間',labels:['第 1 週','第 2 週','第 3 週','第 4 週','第 5 週'],step:2,max:20},
    {title:'每月的用水量',unit:'度',head:'月份',labels:['1 月','2 月','3 月','4 月','5 月'],step:5,max:50},
  ][kind]};
};
export const R6_TEMPLATES = [
  revised(1,'e-r6-cubic-a1','applied',['N-5-14'],'先求立方公尺數，再求載運的趟數或還差多少', r => {
    const [place,stuff,car,deep]=r.pick([['沙坑','沙子','卡車',1],['水池','水','水車',r.int(1,2)],['土坑','泥土','卡車',r.int(1,2)]]);
    const {a,b,k}=until(()=>({a:r.int(4,12),b:r.int(2,8),k:r.int(3,10)}),x=>x.a>x.b&&x.a*x.b*deep%x.k===0&&x.a*x.b*deep/x.k>=3&&x.a*x.b*deep/x.k<=20), v=a*b*deep;
    const start=`一座空的長方體${place}，內部長 ${a} 公尺、寬 ${b} 公尺、深 ${deep} 公尺。用${car}載${stuff}來填滿它，每趟都剛好載 ${k} 立方公尺，並全部倒進${place}。`, first=`${place}的體積是 ${a} × ${b} × ${deep} ＝ ${v} 立方公尺。`;
    if(r.int(0,1)===0) return only(wordItem(`${start}需要載幾趟？`,v/k,'趟',{rubric:[{points:4,desc:'用正確的方法求出需要的中間結果；算式、圖示或文字都可以'},{points:4,desc:'由中間結果求出正確的答案'},{points:2,desc:'寫出答案和單位'}],accepts:'可用分步算式或正確的併式。',
      solution:[first,`每趟載 ${k} 立方公尺，${v} ÷ ${k} ＝ ${v/k} 趟。`],mistake:'求出體積後，沒有除以每趟載的體積。'}));
    const done=r.int(1,v/k-1);
    return only(wordItem(`${start}已經載了 ${done} 趟，還差多少立方公尺才會填滿？`,v-done*k,'立方公尺',{rubric:[{points:4,desc:'用正確的方法求出需要的中間結果；算式、圖示或文字都可以'},{points:4,desc:'由中間結果求出正確的答案'},{points:2,desc:'寫出答案和單位'}],accepts:'可用分步算式或正確的併式。',
      solution:[first,`已經倒進 ${k} × ${done} ＝ ${k*done} 立方公尺，還差 ${v} － ${k*done} ＝ ${v-done*k} 立方公尺。`],mistake:'只減去一趟載的量。'}));
  }),
  revised(1,'e-r6-cubic-b1','basic',['N-5-14'],'用公尺量的長方體，體積以立方公尺表示', r => {
    const [thing,what,up,a,b,h]=r.pick([
      ['一個長方體貨櫃的內部','貨櫃內部的體積','高',r.int(6,12),r.int(2,3),r.int(2,3)],
      ['一座長方體蓄水池的內部','蓄水池內部的體積','深',r.int(5,12),r.int(3,8),r.int(2,4)],
      ['一間長方體倉庫的內部','倉庫內部的體積','高',r.int(8,20),r.int(5,7),r.int(3,6)],
      ['一座長方體沙坑的內部','沙坑內部的體積','深',r.int(4,9),r.int(2,3),1]
    ]), v=a*b*h;
    const n=r.int(2,5), many=r.int(0,1)===1&&h>1;
    if(many) return only(wordItem(`${thing}長 ${a} 公尺、寬 ${b} 公尺、${up} ${h} 公尺。${n} ${thing[1]}一樣大的${thing.slice(5,-3)}，內部的體積一共是多少立方公尺？`,v*n,'立方公尺',{
      rubric:[{points:4,desc:'正確求出一個的體積，或正確列出全部體積的算式'},{points:4,desc:'求出全部的體積'},{points:2,desc:'寫出答案和單位'}],
      accepts:'乘數順序交換或分步計算均可。',
      solution:[`一${thing[1]}的體積是 ${a} × ${b} × ${h} ＝ ${v} 立方公尺。`,`${n} ${thing[1]}一共 ${v} × ${n} ＝ ${v*n} 立方公尺。`],
      mistake:'只算出一個的體積。'
    }));
    return only(wordItem(`${thing}長 ${a} 公尺、寬 ${b} 公尺、${up} ${h} 公尺。${what}是多少立方公尺？`,v,'立方公尺',{
      rubric:[{points:4,desc:'用長乘以寬再乘以高'},{points:4,desc:'計算體積正確'},{points:2,desc:'寫出答案和單位'}],
      accepts:'乘數順序交換或分步計算均可。',
      solution:[`長方體的體積是長乘以寬再乘以高：${a} × ${b} × ${h} ＝ ${v} 立方公尺。`],
      mistake:'只計算長乘以寬，漏乘高度。'
    }));
  }),
  revised(1,'e-r6-cubic-r1','reason',['N-5-14'],'立方公尺的量感與估測', r => {
    // [name, about how many cubic metres, how to picture it]
    const things=[
      r.pick([['一個鞋盒',0,'鞋盒比 1 立方公尺小很多'],['一個便當盒',0,'便當盒比 1 立方公尺小很多'],['一個鉛筆盒',0,'鉛筆盒比 1 立方公尺小很多']]),
      r.pick([['一臺家用大冰箱',1,'大冰箱約寬 80 公分、深 70 公分、高 180 公分，約 1 立方公尺'],['一個雙門衣櫃',1,'雙門衣櫃約寬 90 公分、深 60 公分、高 180 公分，約 1 立方公尺']]),
      r.pick([['一間小浴室的裡面',10,'小浴室約長 2 公尺、寬 2 公尺、高 2 公尺多，約 10 立方公尺'],['一臺大電梯的裡面',10,'大電梯約長 2 公尺、寬 2 公尺、高 2 公尺多，約 10 立方公尺']]),
      r.pick([['一個大貨櫃的裡面',60,'大貨櫃約長 12 公尺、寬 2 公尺多、高 2 公尺多，約 60 立方公尺'],['一輛大公車的車廂裡面',60,'大公車的車廂約長 11 公尺、寬 2 公尺多、高 2 公尺多，約 60 立方公尺']]),
      r.pick([['一座學校體育館的裡面',5000,'體育館約長 30 公尺、寬 20 公尺、高 8 公尺，約 5000 立方公尺'],['一座室內籃球館的裡面',5000,'籃球館約長 30 公尺、寬 20 公尺、高 8 公尺，約 5000 立方公尺']])
    ];
    const target=r.int(1,4), [name,size,why]=things[target], others=r.sample(things.filter((_,i)=>i!==target),3);
    return only(pickOne(r,`估一估，哪一個的體積最接近 ${size} 立方公尺？請說明你怎麼估。`,name,others.map(x=>x[0]),{
      explain:true,
      rubric:[{points:4,desc:'選出體積最接近的物件或空間'},{points:6,desc:'用合理的長、寬、高估算，或和 1 立方公尺比較，說明選擇'}],
      accepts:'估的長、寬、高只要合理就可以，不必和參考的數一樣。',
      solution:['邊長 1 公尺的正方體，體積是 1 立方公尺。',`${why}。`],
      mistake:'只想到長度，沒有想長、寬、高三個方向。'
    }));
  }),
  revised(2,'e-r6-line-d1','data',['D-5-1'],'依時間資料製作折線圖', r => {
    const c=series(r), values=c.values;
    const table={type:'table',head:[c.head,`${c.title}（${c.unit}）`],rows:c.labels.map((label,i)=>[label,values[i]])};
    const figure={type:'linechart',title:c.title,unit:c.unit,step:c.step,max:c.max,items:c.labels.map(label=>({label,value:null}))};
    const example=c.labels.map((label,i)=>`${label}：${values[i]} ${c.unit}`).join('；');
    return group(null,table,[drawItem('依照表中的資料，在空白的統計圖上標出各點，再依時間順序用直線連起來，完成折線圖。',example,{
      figure,work:'none',
      rubric:[{points:6,desc:'五個點的位置都正確；只有部分正確時，依正確的點數按比例給分，不足 1 分不計'},{points:4,desc:'依時間順序以直線連接相鄰的點；兩端的點都正確才算一段正確，依正確的段數按比例給分，不足 1 分不計'}],
      accepts:'點位清楚且以直線依序連接即可。',
      solution:[`依表標出 ${example}，再依時間順序連接相鄰的點。`],
      mistake:'將點的位置畫錯，或沒有依時間順序連接。'
    })]);
  }),
  revised(1,'e-r6-line-d2','data',['D-5-1'],'檢查並改正畫錯的折線圖', r => {
    const c=series(r), values=c.values, bad=r.int(0,4);
    const offset=r.pick([-2,-1,1,2].map(n=>n*c.step).filter(n=>values[bad]+n>=0&&values[bad]+n<=c.max));
    const table={type:'table',head:[c.head,`${c.title}（${c.unit}）`],rows:c.labels.map((label,i)=>[label,values[i]])};
    const figure={type:'linechart',title:c.title,unit:c.unit,step:c.step,max:c.max,items:c.labels.map((label,i)=>({label,value:values[i]+(i===bad?offset:0)}))};
    return group(null,table,[choiceItem('有人把表中的資料畫成折線圖，其中一個點畫錯了。哪一個時間的點畫錯了？圈起來，在圖上把它改畫到正確的位置，重新連線，並說明理由。',c.labels,[bad],{
      figure,explain:true,
      rubric:[{points:4,desc:'選出畫錯的時間'},{points:4,desc:'把點改畫到正確的位置，並和相鄰的點重新連線'},{points:2,desc:'用表中的數值說明理由'}],
      accepts:'說明可用文字或直接標出表中的數值；重新連線時和原來的線能分辨即可。',
      solution:[`${c.labels[bad]}在表中是 ${values[bad]} ${c.unit}，圖上卻畫在 ${values[bad]+offset} ${c.unit}，應改畫在 ${values[bad]} ${c.unit}。`],
      mistake:'只看折線的升降，沒有逐一對照表中的數值。'
    })]);
  }),
  revised(1,'e-r6-line-r1','reason',['D-5-1'],'分辨折線圖適合呈現的資料', r => {
    const right=r.pick([
      '小美從一年級到六年級的身高','教室從早上到下午的氣溫','水庫從春天到冬天的水位',
      '豆苗從種下到開花的高度','臺北市一月到十二月的雨量','病人住院時每天早上的體溫'
    ]);
    const wrong=r.sample([
      '今天上午每一班的借書量','五座水庫今天早上的水位','六個城市今天中午的氣溫','五年級每個同學的身高',
      '每一家店六月份的營業額','全班同學早上量到的體溫','夏天各種水果賣出的箱數','這個學期每個社團的人數',
      '運動會那天各班的總得分','四種豆苗種一週後的高度'
    ],3);
    const lead=r.pick(['下列哪一組資料','老師想整理資料，哪一組','下列哪一項資料','做統計圖時，哪一組資料','小組整理下列資料，哪一組']);
    return only(pickOne(r,`${lead}最適合畫成折線圖？請說明理由。`,right,wrong,{
      explain:true,
      rubric:[{points:4,desc:'選出同一事物隨時間變化的資料'},{points:6,desc:'說明資料依時間排列，能呈現同一事物的變化'}],
      accepts:'能指出同一事物在不同時間的數值，以及折線圖可呈現變化，即可。',
      solution:[`「${right}」是同一事物在不同時間的數值，適合用折線圖呈現變化。`],
      mistake:'把不同類別的數量當成同一事物隨時間的變化。'
    }));
  }),
  revised(1,'e-r6-round-r1','reason',['N-5-11'],'理解四捨五入後的數可能對應哪些原始測量結果', r => {
    const t = until(() => r.int(20, 89), x => x % 10 !== 0), center = t * 10;
    const original = center + r.int(-5, 4);
    const wrong = r.pick([
      [center - 7, center - 6, center + 5],
      [center - 6, center + 5, center + 6]
    ]);
    const context = r.pick([
      ['一條繩子的長度', '公尺'],
      ['一塊黏土的重量', '公斤'],
      ['一桶水的體積', '公升'],
      ['一條走廊的長度', '公尺']
    ]);
    const value = n => `${dec(n, 2)} ${context[1]}`;
    return only(pickOne(
      r,
      `測量${context[0]}，將結果用四捨五入法取到小數第一位，得到 ${dec(t)} ${context[1]}。原來的測量結果可能是哪一個？請說明理由。`,
      value(original),
      wrong.map(value),
      {
        explain: true,
        rubric: [
          {points: 3, desc: '選出正確的測量結果'},
          {points: 7, desc: '說明所選的數取到小數第一位會得到題目中的結果'}
        ],
        accepts: '可用逐一四捨五入，或說明所有符合條件的數的範圍；意思正確即可。',
        solution: [
          `取到小數第一位後是 ${dec(t)} 的兩位小數，從 ${dec(center - 5, 2)} 到 ${dec(center + 4, 2)} 都符合。`,
          `${value(original)} 在這個範圍內，其他選項都在範圍外。`
        ],
        mistake: '只看十分位數，忽略百分位數是否使十分位進位。'
      }
    ));
  }),
  revised(1,'e-r6-steps-a1','applied',['R-5-1','N-5-2'],'把三步驟問題列成一個算式', r => {
    const type=r.int(0,2), rubric=[{points:5,desc:'用一個算式正確表示題目的數量關係'},{points:3,desc:'依運算順序計算正確'},{points:2,desc:'寫出答案和單位'}], ask='請用一個算式記下做法。';
    if(type===0){
      const p=r.int(12,25), s=r.int(28,45), n=r.int(3,6), left=500-(p+s)*n;
      return only(wordItem(`一枝原子筆 ${p} 元，一本筆記本 ${s} 元。老師買了 ${n} 份獎品，每份有一枝原子筆和一本筆記本，付了 500 元。應找回多少元？${ask}`,left,'元',{rubric,accepts:'筆和筆記本的錢分開算再合起來，也可以。',
        solution:[`先算一份的錢，再算 ${n} 份，最後從付的錢減掉：500 －（${p} ＋ ${s}）× ${n} ＝ ${left} 元。`],mistake:'漏掉括號，只把筆記本的錢乘以份數。'}));
    }
    if(type===1){
      const [x,y,u]=r.pick([['大箱','小箱','顆蘋果'],['大盒','小盒','枝鉛筆']]), p=r.int(24,40), s=r.int(10,18), a=r.int(3,8), b=until(()=>r.int(3,9),z=>z!==a);
      return only(wordItem(`${x}每${x[1]}裝 ${p} ${u}，${y}每${y[1]}裝 ${s} ${u}。${a} 個${x}和 ${b} 個${y}都裝滿，一共有多少${u}？${ask}`,a*p+b*s,u[0],{rubric,accepts:'兩種箱子或盒子的順序可以交換。',
        solution:[`兩種各自的數量合起來：${p} × ${a} ＋ ${s} × ${b} ＝ ${a*p+b*s} ${u[0]}。`],mistake:'把個數和每個裝的數量全部相加。'}));
    }
    const [thing,u]=r.pick([['餅乾','片'],['貼紙','張'],['彈珠','顆']]), {a,k,b,each}=until(()=>({a:r.int(3,8),k:r.int(6,15),b:r.int(4,9),each:r.int(5,20)}),z=>z.a!==z.b), total=a*k+b*each;
    return only(wordItem(`有 ${total} ${u}${thing}，先裝成 ${a} 包，每包 ${k} ${u}。剩下的平均分給 ${b} 人，每人可以分到多少${u}？${ask}`,each,u,{rubric,accepts:'只要是正確的一個算式就可以。',
      solution:[`先減去裝成包的，再平均分：（${total} － ${k} × ${a}）÷ ${b} ＝ ${each} ${u}。`],mistake:'沒有加括號，先算了除法。'}));
  }),
  revised(2,'f-chance-b1','basic',['D-6-2'],'根據次數差異判斷最可能或最不可能', r => {
    const most=r.int(0,1)===1, low=r.int(1,4), mid=r.int(12,16), high=r.int(40,50);
    const names=r.sample(['紅色','藍色','黃色','綠色'],4);
    const rows=r.sample([[names[0],high],[names[1],mid],[names[2],mid+2],[names[3],low]],4);
    const right=most?names[0]:names[3];
    return pictured({type:'table',head:['轉到的顏色','次數'],rows},
      pickOne(r,`下表是某轉盤過去 ${high+mid+mid+2+low} 次轉動的紀錄。根據紀錄推測，下一次轉到哪個顏色${most?'最有可能':'最不可能'}？`,right,names.filter(x=>x!==right),{
        solution:[`${right}出現 ${most?high:low} 次，是表中${most?'最多':'最少'}，而且和其他顏色的次數差距很大。`],
        mistake:'沒有比較所有顏色的紀錄次數。',
        rubric:[{points:10,desc:'選出符合題意的顏色'}],
        accepts:'選出正確顏色即可。'
      }));
  }),
  revised(2,'f-chance-r1','reason',['D-6-2'],'根據統計紀錄判斷可能性的說法', r => {
    const high=r.int(82,92), low=r.int(2,5), middle=100-high-low, right=r.int(0,1)===1, mode=r.int(0,2);
    const c=r.pick([
      {head:'借閱種類',names:['故事書','科學書','工具書'],who:'下一位借書的人',action:'借',intro:'圖書館最近 100 人次借書的紀錄'},
      {head:'午餐選擇',names:['飯','麵','水餃'],who:'下一位用餐的人',action:'選',intro:'餐廳最近 100 人次午餐的紀錄'},
      {head:'到訪方式',names:['搭公車','騎自行車','走路'],who:'下一位訪客',action:'',intro:'公園最近 100 人次到訪方式的紀錄'},
      {head:'報名活動',names:['繪畫','陶藝','書法'],who:'下一位報名的人',action:'選',intro:'活動中心最近 100 人次報名的紀錄'}
    ]), h=c.action+c.names[0], l=c.action+c.names[2];
    const said=[[`${c.who}${l}，比${h}更有可能`,`${c.who}${h}，比${l}更有可能`],[`${c.who}一定會${h}`,`${c.who}很有可能${h}，但不一定`],[`${c.who}一定不會${l}`,`${c.who}很不可能${l}，但還是有可能`]][mode][right?1:0];
    return group(`下表是${c.intro}。`,{type:'table',head:[c.head,'人次'],rows:[[c.names[0],high],[c.names[1],middle],[c.names[2],low]]},[
      claim(r.pick(KIDS),`根據這份紀錄，${said}。`,right,[`紀錄中，${c.names[0]}有 ${high} 人次，${c.names[2]}只有 ${low} 人次，差距很大。`,mode===0?`所以${c.who}${h}比${l}更有可能。`:`過去的紀錄只能用來推測，不能保證下一次的結果，所以不能說「一定」。`],
        mode===0?'沒有比較紀錄中的次數。':'把很有可能當成一定，或把很不可能當成一定不會。')]);
  }),
  revised(1,'f-r6-decdiv-r1','reason',['N-6-4'],'判斷除以小數時商與被除數的大小', r => {
    const below=r.int(0,1)===0, divisor=below?r.pick([2,4,5,8]):r.pick([12,15,18,25]);
    const quotient=r.int(2,12), dividend=divisor*quotient;
    const truth=r.int(0,1)===1, saysGreater=truth?below:!below;
    const text=`${dec(dividend)} ÷ ${dec(divisor)} 的商比 ${dec(dividend)} ${saysGreater?'大':'小'}。`;
    return only(claim(r.pick(KIDS),text,truth,
      [`被除數大於 0 時，看除數和 1 的大小就能判斷：除數 ${dec(divisor)} ${below?'小於':'大於'} 1，所以商比被除數${below?'大':'小'}。`,`驗算：${dec(dividend)} ÷ ${dec(divisor)} ＝ ${quotient}。`],
      '誤以為除法的商一定比被除數小。'));
  }),
  revised(1,'f-r6-mixed-a1','applied',['N-6-5'],'整數、分數和小數混合的兩到三步驟問題', r => {
    const type=r.int(0,2), extra=(solution,mistake)=>({equation:true,work:'large',solution,mistake,accepts:'先求用掉的再相減，或直接求剩下的，都可以；分數和小數可以互換。',rubric:[{points:4,desc:'用正確的方法求出需要的中間結果；算式、圖示或文字都可以'},{points:4,desc:'由中間結果求出正確的答案'},{points:2,desc:'寫出答案和單位'}]});
    const part=type===2?1:r.pick([1,2]), used=F(part,3), rest=F(3-part,3);
    if(type===0){
      const [box,thing,unit]=r.pick([['瓶','果汁','公升'],['桶','清潔液','公升'],['包','麵粉','公斤']]), n=r.int(3,9), t=r.pick([6,8,9,12,15].filter(x=>x*n%3===0)), all=n*t, left=all/3*(3-part);
      return only(decimalItem(`有 ${n} ${box}${thing}，每${box} ${dec(t)} ${unit}。用掉全部的 ${used}，還剩多少${unit}？`,dec(left),unit,extra([`全部有 ${dec(t)} × ${n} ＝ ${dec(all)} ${unit}。`,`剩下全部的 ${rest}：${dec(all)} × ${rest} ＝ ${dec(left)} ${unit}。`],'把用掉的部分當成剩下的部分。')));
    }
    if(type===1){
      const [thing,unit,size,box]=r.pick([['米','公斤',5,'袋'],['果汁','公升',2,'杯'],['緞帶','公尺',4,'段']]), n=r.int(3,12), left=n*size, all=left*3/(3-part);
      if(Number.isInteger(all)) return only(decimalItem(`有 ${dec(all)} ${unit}的${thing}，用掉全部的 ${used}。剩下的每 ${dec(size)} ${unit}分成一${box}，可以分成幾${box}？`,String(n),box,extra([`剩下 ${dec(all)} × ${rest} ＝ ${dec(left)} ${unit}。`,`${dec(left)} ÷ ${dec(size)} ＝ ${n} ${box}。`],'用全部的量去分，忘記先扣掉用掉的部分。')));
    }
    const price=r.int(10,40)*10, w=r.pick([12,15,18,24]), cost=price*w/10, pay=cost*(3-part)/3, thing=r.pick(['豬肉','葡萄','櫻桃','魚片']);
    return only(decimalItem(`${thing}每公斤 ${price} 元。媽媽買了 ${dec(w)} 公斤，用折價券抵掉總價的 ${used}。還要付多少元？`,dec(Math.round(pay*10)),'元',extra([`總價是 ${price} × ${dec(w)} ＝ ${cost} 元。`,`還要付總價的 ${rest}：${cost} × ${rest} ＝ ${dec(Math.round(pay*10))} 元。`],'算出抵掉的錢就停下來。')));
  }),
  revised(1,'f-r6-relation-r1','reason',['R-6-3'],'依情境和表格判斷數量關係式', r => {
    const type=r.int(0,3), k=r.int(2,5), fixed=r.int(3,9), right=r.int(0,1)===1;
    const xs=[2,3,4];
    const contexts=[
      {head:['盒數 x（盒）','球數 y（顆）'],text:`每盒有 ${k} 顆球，x 盒共有 y 顆球`,value:x=>k*x,correct:`y ＝ ${k} × x`,wrong:`x ＝ ${k} × y`},
      {head:['遊戲次數 x（次）','一共付的錢 y（元）'],text:`園遊會的入場費是 ${fixed*10} 元，每玩一次遊戲再付 ${k*10} 元。玩 x 次一共付 y 元`,value:x=>fixed*10+k*10*x,correct:`y ＝ ${fixed*10} ＋ ${k*10} × x`,wrong:`y ＝（${fixed*10} ＋ ${k*10}）× x`},
      {head:['弟弟的年齡 x（歲）','哥哥的年齡 y（歲）'],text:`哥哥比弟弟大 ${fixed} 歲；弟弟 x 歲時，哥哥 y 歲`,value:x=>x+fixed,correct:`y － x ＝ ${fixed}`,wrong:`x ＋ y ＝ ${fixed}`},
      {head:['袋數 x（袋）','餅乾數 y（片）'],text:`每袋裝 ${k} 片餅乾，x 袋共有 y 片餅乾`,value:x=>k*x,correct:`y ＝ ${k} × x`,wrong:`y ＝ x ＋ ${k}`}
    ];
    const c=contexts[type], rows=xs.map(x=>[x,c.value(x)]), expression=right?c.correct:c.wrong;
    return group(`${c.text}。下表是其中幾筆資料。`,{type:'table',head:c.head,rows},[
      claim(r.pick(KIDS),`x 和 y 的關係可以寫成 ${expression}。`,right,
        [`依照題意，正確的關係是 ${c.correct}。`,`用表中的數檢查：x 是 ${xs[1]} 時，y 是 ${c.value(xs[1])}，符合這個關係。`],
        '沒有依照情境判斷固定量、倍數或差的關係。')]);
  }),
];
