// Written from printed samples only, without the question code. Kinds whose wording changed after release.
function solveExtra(block, item) {
  const p = item?.prompt ?? "";
  const r = item?.response;
  const f = item?.figure ?? block?.figure;
  const num = value => ({ kind: "number", value });
  const choice = text => {
    if (r?.type !== "choice" || !Array.isArray(r.options)) return null;
    const indexes = r.options.flatMap((x, i) => x === text ? [i] : []);
    return indexes.length === 1 ? { kind: "choice", indexes } : null;
  };
  const yesNo = yes => choice(yes ? "對" : "不對");
  const weekdays = ["日", "一", "二", "三", "四", "五", "六"];
  let m;

  if ((m = p.match(/^.+說：「今天是\s*(\d+)\s*月\s*(\d+)\s*日，明天是星期([日一二三四五六])。」說得對嗎？圈起來，再寫出理由。$/u))) {
    const [, month, day, weekday] = m;
    if (f?.type !== "calendar" || +month !== f.month ||
        !Number.isInteger(f.first) || f.first < 0 || f.first > 6 ||
        !Number.isInteger(f.days) || +day < 1 || +day > f.days) return null;
    return yesNo(weekdays[(f.first + +day) % 7] === weekday);
  }

  if ((m = p.match(/^今天是\s*(\d+)\s*月\s*(\d+)\s*日。昨天是星期幾？圈起來，再寫出理由。$/u))) {
    const [, month, day] = m;
    if (f?.type !== "calendar" || +month !== f.month ||
        !Number.isInteger(f.first) || f.first < 0 || f.first > 6 ||
        !Number.isInteger(f.days) || +day < 2 || +day > f.days) return null;
    return choice("星期" + weekdays[(f.first + +day - 2) % 7]);
  }

  if ((m = p.match(/^.+在\s*(\d+)\s*月和\s*(\d+)\s*月每天都(?:開放|澆水)。這兩個月一共(?:開放|澆水)幾天？$/u))) {
    const days = [0, 31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const a = +m[1], b = +m[2];
    return r?.type === "number" && a !== b && days[a] && days[b]
      ? num(days[a] + days[b]) : null;
  }

  if ((m = p.match(/^.+，前後一共是\s*(\d+)\s*個星期又\s*(\d+)\s*天。合起來是幾天？$/u))) {
    return r?.type === "number" ? num(+m[1] * 7 + +m[2]) : null;
  }

  if ((m = p.match(/^.+說：「\s*(\d+)\s*年又\s*(\d+)\s*個月，就是\s*(\d+)\s*個月。」說得對嗎？圈起來，再寫出理由。$/u))) {
    return yesNo(+m[1] * 12 + +m[2] === +m[3]);
  }

  if ((m = p.match(/^.+在\s*(\d+)\s*時\s*(\d+)\s*分開始.+，經過\s*(\d+)\s*小時\s*(\d+)\s*分鐘結束。結束時是幾時幾分？$/u))) {
    const [, h, min, dh, dm] = m;
    if (r?.type !== "numbers" || +h > 23 || +min > 59 ||
        !Array.isArray(r.units) || r.units.length !== 2 ||
        !r.units.includes("時") || !r.units.includes("分")) return null;
    const total = (+h * 60 + +min + +dh * 60 + +dm) % 1440;
    return { kind: "numbers", values: r.units.map(u => u === "時" ? Math.floor(total / 60) : total % 60) };
  }

  if ((m = p.match(/^一個三角形紙片的一邊長\s*\d+\s*公分。把紙片(?:轉一個方向|翻到背面|移到旁邊)後，和原來的三角形比。\s*(.+?)說：「兩個三角形全等。」(.+?)說：「方向或位置變了，就不全等。」誰說得對？圈起來，再說明理由。$/u))) {
    return choice(m[1]);
  }

  if ((m = p.match(/^數線上相鄰兩小格的距離都一樣。\s*(\d+(?:\.\d+)?)\s*在哪兩個位置之間？圈起來，再寫出理由。$/u))) {
    if (f?.type !== "numberline" || !Array.isArray(f.labels) ||
        f.labels.length < 2 || !Array.isArray(f.marks) ||
        r?.type !== "choice" || !Array.isArray(r.options)) return null;
    const decimal = x => {
      const s = String(x);
      if (!/^\d+(?:\.\d+)?$/.test(s)) return null;
      const [a, b = ""] = s.split(".");
      return [BigInt(a + b), 10n ** BigInt(b.length)];
    };
    const a = f.labels[0], b = f.labels[1];
    const av = decimal(a.text), bv = decimal(b.text), target = decimal(m[1]);
    if (!av || !bv || !target || !Number.isSafeInteger(a.at) ||
        !Number.isSafeInteger(b.at) || a.at === b.at) return null;
    const delta = BigInt(b.at - a.at);
    const valueAt = at => [
      av[0] * bv[1] * delta +
        (bv[0] * av[1] - av[0] * bv[1]) * BigInt(at - a.at),
      av[1] * bv[1] * delta
    ];
    const cmp = (x, y) => {
      const d = x[0] * y[1] - y[0] * x[1];
      return (d < 0n ? -1 : d > 0n ? 1 : 0) * (x[1] * y[1] < 0n ? -1 : 1);
    };
    const matches = r.options.flatMap((option, i) => {
      const pair = typeof option === "string" && option.match(/^(.+?)和(.+?)之間$/u);
      if (!pair) return [];
      const left = f.marks.filter(x => x.text === pair[1]);
      const right = f.marks.filter(x => x.text === pair[2]);
      if (left.length !== 1 || right.length !== 1 ||
          !Number.isSafeInteger(left[0].at) || !Number.isSafeInteger(right[0].at)) return [];
      const x = cmp(target, valueAt(left[0].at));
      const y = cmp(target, valueAt(right[0].at));
      return x * y < 0 ? [i] : [];
    });
    return matches.length === 1 ? { kind: "choice", indexes: matches } : null;
  }

  return null;
}
export const solve = block => (block.items || []).map(item => solveExtra(block, item));
