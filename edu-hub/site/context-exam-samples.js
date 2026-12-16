const make = (id,title,gradeBand,paragraphs,words) => ({version:1,id,title,gradeBand,source:'original-sample',paragraphs,targets:words.map(([paragraphIndex,text,readings],i)=>({id:`${id}-${i+1}`,paragraphIndex,start:paragraphs[paragraphIndex].indexOf(text),length:text.length,text,readings,promptType:'mixed'}))});
export const contextExamSamples = [
make('garden','小小花園','low',['早上，我和姐姐到陽臺看花。昨天種下的種子，今天露出小小的芽。我輕輕澆水，姐姐說，植物要有陽光，也要有耐心。我們每天一起觀察，期待它慢慢長大。'],[[0,'陽光',['ㄧㄤˊ','ㄍㄨㄤ']],[0,'長大',['ㄓㄤˇ','ㄉㄚˋ']]]),
make('rain','雨後的路','middle',['放學時，一場大雨剛停。小安和同學走過熟悉的巷子，看見地上的水映著天空。轉角的排水口堆了落葉，水流得很慢。他們找來掃把，小心地把落葉掃到一旁。水漸漸流走，路面也露了出來。','回家的路很長，小安卻覺得腳步輕快。她想起窗邊那盆正在成長的植物：每天做一點小事，也能讓周圍變得更好。'],[[1,'很長',['ㄏㄣˇ','ㄔㄤˊ']],[1,'成長',['ㄔㄥˊ','ㄓㄤˇ']]]),
make('river','河邊的約定','high',['週末早晨，社區的孩子和大人相約到河邊散步。風吹過草地，水面泛起細細的波紋。大家原本只想欣賞風景，卻發現岸邊散落著塑膠袋和飲料杯。有人提議撿拾垃圾，也有人提醒大家先戴上手套，別直接碰觸尖銳物品。','他們分成幾組，一邊整理，一邊記錄垃圾出現的位置。有些垃圾卡在石縫裡，需要大人幫忙；有些藏在草叢旁，必須仔細尋找。工作結束後，大家將垃圾分類，並討論如何減少一次性用品。','回程時，小晴發現河岸恢復了整潔，但她知道，一次行動還不夠。她和朋友約好，下次帶著水壺出門，也邀請更多鄰居一起照顧這條河。每個小小的選擇，或許都能讓環境慢慢改變。'],[[0,'風景',['ㄈㄥ','ㄐㄧㄥˇ']],[1,'仔細',['ㄗˇ','ㄒㄧˋ']],[2,'環境',['ㄏㄨㄢˊ','ㄐㄧㄥˋ']]])
];

export const contextExamManifest = Object.freeze(contextExamSamples.map(({id,version,title,gradeBand,targets}) => Object.freeze({id,version,title,gradeBand,targetCoverage:Object.freeze([...new Set(targets.map(t => t.text))]),source:'original-sample',rights:'WordTreeGarden original sample (public)',reviewStatus:'reviewed',availableScope:'public'})));
