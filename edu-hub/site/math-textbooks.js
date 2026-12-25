// Unit order of three publishers for school year 115, taken from course plans that schools publish.
// Only unit numbers, unit titles and the matching topics are kept; no textbook questions, text or pictures.
export const MATH_YEAR = 115;
export const MATH_PUBLISHERS = Object.freeze([['kang-xuan', '康軒'], ['nan-yi', '南一'], ['han-lin', '翰林']].map(([id, name]) => Object.freeze({id, name})));
const book = (publisher, grade, semester, units) => Object.freeze({publisher, grade, semester,
  units: Object.freeze(units.map(([title, ...topics], i) => Object.freeze({id: `${semester}-${i + 1}`, number: i + 1, semester, title, topics: Object.freeze(topics)})))});
export const MATH_TEXTBOOKS = Object.freeze([
  book('kang-xuan', 1, 1, [['10 以內的數', 'a-n10'], ['比長短', 'a-len'], ['排順序、比多少', 'a-order'], ['分與合', 'a-split'], ['方盒、圓罐、球', 'a-shape'], ['30 以內的數', 'a-n30'], ['10 以內的加法', 'a-add10'], ['10 以內的減法', 'a-sub10'], ['幾點鐘', 'a-clock']]),
  book('kang-xuan', 1, 2, [['50 以內的數', 'a-n50'], ['18 以內的加法', 'a-add18'], ['圖形與分類', 'a-figure', 'a-sort'], ['18 以內的減法', 'a-sub18'], ['有多長', 'a-len2'], ['100 以內的數', 'a-n100'], ['認識錢幣', 'a-money'], ['二位數的加減', 'a-calc2'], ['幾月幾日星期幾', 'a-calendar']]),
  book('nan-yi', 1, 1, [['數到 10', 'a-n10'], ['比長短', 'a-len'], ['分與合', 'a-split'], ['順序和多少', 'a-order'], ['數到 30', 'a-n30'], ['加一加', 'a-add10'], ['認識形狀', 'a-shape'], ['減一減與加減應用', 'a-sub10', 'a-add10'], ['讀鐘錶', 'a-clock']]),
  book('nan-yi', 1, 2, [['數到 100', 'a-n100'], ['18 以內的加法', 'a-add18'], ['長度', 'a-len2'], ['18 以內的減法', 'a-sub18'], ['圖形和形體', 'a-figure'], ['幾月幾日', 'a-calendar'], ['錢幣', 'a-money'], ['二位數的加減', 'a-calc2'], ['做紀錄', 'a-sort']]),
  book('han-lin', 1, 1, [['10 以內的數', 'a-n10'], ['比長短', 'a-len'], ['順序與多少', 'a-order'], ['分與合', 'a-split'], ['認識形狀', 'a-shape'], ['10 以內的加法', 'a-add10'], ['10 以內的減法', 'a-sub10'], ['30 以內的數', 'a-n30'], ['時間', 'a-clock']]),
  book('han-lin', 1, 2, [['20 以內的加法', 'a-add18'], ['長度', 'a-len2'], ['20 以內的減法', 'a-sub18'], ['100 以內的數', 'a-n100'], ['形狀與形體', 'a-figure'], ['數數看有多少元', 'a-money'], ['幾月幾日星期幾', 'a-calendar'], ['兩位數的加減法', 'a-calc2'], ['分類整理', 'a-sort']]),
  book('kang-xuan', 2, 1, [['200 以內的數', 'b-n200'], ['二位數的直式加減', 'b-calc2'], ['量長度', 'b-cm'], ['加減關係與應用', 'b-inverse'], ['面積的大小比較', 'b-area'], ['兩步驟的加減', 'b-two-addsub'], ['2、5、4、8 的乘法', 'b-mul2548'], ['幾時幾分', 'b-time'], ['3、6、9、7 的乘法', 'b-mul3679'], ['容量與重量', 'b-capacity', 'b-weight']]),
  book('kang-xuan', 2, 2, [['1000 以內的數', 'b-n1000'], ['三位數的加減', 'b-calc3', 'b-estimate'], ['平面圖形', 'b-shape'], ['年、月、日', 'b-date'], ['乘法', 'b-mul10'], ['兩步驟應用問題', 'b-two-mul'], ['公尺和公分', 'b-metre'], ['分類與立體形體', 'b-solid'], ['分分看', 'b-share'], ['分數', 'b-fraction']]),
  book('nan-yi', 2, 1, [['數到 300', 'b-n200'], ['二位數的加減', 'b-calc2'], ['幾公分', 'b-cm'], ['加減的關係與應用', 'b-inverse'], ['容量', 'b-capacity'], ['兩步驟的加減', 'b-two-addsub'], ['2、5、4、8 的乘法', 'b-mul2548'], ['幾時幾分', 'b-time'], ['3、6、7、9 的乘法', 'b-mul3679'], ['平面圖形', 'b-shape']]),
  book('nan-yi', 2, 2, [['數到 1000', 'b-n1000'], ['加加減減', 'b-calc3', 'b-estimate'], ['幾公尺', 'b-metre'], ['年月日', 'b-date'], ['0、1、10 的乘法', 'b-mul10'], ['重量', 'b-weight'], ['兩步驟的計算', 'b-two-mul'], ['分東西', 'b-share'], ['單位分數', 'b-fraction'], ['面的大小與立體', 'b-area', 'b-solid']]),
  book('han-lin', 2, 1, [['200 以內的數', 'b-n200'], ['二位數的加減法', 'b-calc2'], ['認識公分', 'b-cm'], ['加減應用', 'b-inverse'], ['容量', 'b-capacity'], ['加減兩步驟', 'b-two-addsub'], ['乘法（一）', 'b-mul2548'], ['時間', 'b-time'], ['乘法（二）', 'b-mul3679'], ['面的大小比較', 'b-area']]),
  book('han-lin', 2, 2, [['1000 以內的數', 'b-n1000'], ['重量', 'b-weight'], ['加加減減', 'b-calc3', 'b-estimate'], ['平面圖形與立體形體', 'b-shape', 'b-solid'], ['乘法', 'b-mul10'], ['公尺與公分', 'b-metre'], ['乘與加減兩步驟', 'b-two-mul'], ['年、月、日', 'b-date'], ['分裝與平分', 'b-share'], ['認識分數', 'b-fraction']]),
]);
export const mathUnits = (publisher, grade) => MATH_TEXTBOOKS.filter(b => b.publisher === publisher && b.grade === grade).flatMap(b => b.units);
