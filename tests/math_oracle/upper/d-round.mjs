export function solve(block) {
  const clean = s => String(s ?? "")
    .replace(/(?<=\d)[,，](?=\d)/g, "")
    .replace(/\s/g, "");

  const num = s => {
    const t = clean(s);
    return /^\d+$/.test(t) && Number.isSafeInteger(Number(t))
      ? Number(t)
      : null;
  };

  const unit = s => ({
    十: 10,
    百: 100,
    千: 1000,
    萬: 10000,
    億: 100000000
  })[s];

  const round = (n, p, method) => {
    const q = Math.floor(n / p);
    const r = n % p;
    return (q + (
      method === "四捨五入" ? Number(r * 2 >= p) :
      method === "無條件進入" ? Number(r > 0) : 0
    )) * p;
  };

  const answer = n => Number.isSafeInteger(n)
    ? {kind: "number", value: n}
    : null;

  const choose = (response, test) => {
    if (!Array.isArray(response.options)) return null;
    const indexes = [];
    response.options.forEach((option, i) => {
      if (test(clean(option))) indexes.push(i);
    });
    if (!response.multi && indexes.length !== 1) return null;
    return indexes.length ? {kind: "choice", indexes} : null;
  };

  return (block?.items ?? []).map(item => {
    const p = clean(item.prompt);
    const r = item.response ?? {};
    const figure = item.figure ?? block.figure;
    let m;

    if (r.type === "number") {
      m = p.match(/四捨五入到([十百千萬億])位是(\d+).*?比(\d+)大、?比(\d+)小.*?個位是(\d)/);
      if (m) {
        const place = unit(m[1]);
        const target = num(m[2]);
        const low = num(m[3]);
        const high = num(m[4]);
        const digit = num(m[5]);
        if ([target, low, high, digit].some(x => x === null) || high <= low) {
          return null;
        }
        const start = Math.max(low + 1, target - Math.floor(place / 2));
        const end = Math.min(high - 1, target + Math.ceil(place / 2) - 1);
        const first = start + ((digit - start % 10 + 10) % 10);
        return target % place === 0 && first <= end && first + 10 > end
          ? answer(first) : null;
      }

      if (figure?.type === "table" && /合起來/.test(p) && /先算出合計/.test(p)) {
        const rows = Array.isArray(figure.rows) ? figure.rows : [];
        const found = rows.filter(row =>
          Array.isArray(row) && clean(row[0]) && p.includes(clean(row[0]))
        );
        const place = p.match(/四捨五入到([十百千萬億])位/);
        if (found.length !== 2 || !place) return null;
        const values = found.map(row => {
          const match = clean(row[1]).match(/^(\d+)/);
          return match ? num(match[1]) : null;
        });
        return values.some(x => x === null)
          ? null
          : answer(round(values[0] + values[1], unit(place[1]), "四捨五入"));
      }

      if (figure?.type === "numberline" && /較大的數/.test(p)) {
        const labels = figure.labels ?? [];
        const marks = figure.marks ?? [];
        const place = p.match(/四捨五入到([十百千萬億])位/);
        if (labels.length < 2 || marks.length < 2 || !place) return null;
        const a = labels[0];
        const b = labels[1];
        const x = num(a.text);
        const y = num(b.text);
        if (
          x === null || y === null ||
          !Number.isFinite(a.at) || !Number.isFinite(b.at) || a.at === b.at
        ) return null;
        const relevant = marks.filter(mark =>
          clean(mark.text) && p.includes(clean(mark.text))
        );
        if (
          relevant.length !== 2 ||
          relevant.some(mark => !Number.isFinite(mark.at))
        ) return null;
        const values = relevant.map(mark =>
          x + (y - x) * (mark.at - a.at) / (b.at - a.at)
        );
        if (!values.every(Number.isSafeInteger)) return null;
        return answer(round(Math.max(...values), unit(place[1]), "四捨五入"));
      }

      m = p.match(/把(\d+)(四捨五入|無條件捨去|無條件進入)到([十百千萬億])位/);
      if (m) {
        const n = num(m[1]);
        return n === null ? null : answer(round(n, unit(m[3]), m[2]));
      }

      m = p.match(/(?:累計有(\d+)人次|人次是(\d+)).*?四捨五入到([十百千萬億])位/);
      if (m) {
        const n = num(m[1] ?? m[2]);
        return n === null ? null : answer(round(n, unit(m[3]), "四捨五入"));
      }

      m = p.match(/把(\d+)[^，。]*全部裝箱，每箱最多裝(\d+)[^，。]*。至少要準備幾個箱子/);
      if (m) {
        const n = num(m[1]);
        const capacity = num(m[2]);
        return n === null || !capacity ? null : answer(Math.ceil(n / capacity));
      }

      m = p.match(/有(\d+)[^，。]*。每袋裝滿(\d+)[^，。]*，最多能裝滿幾袋/);
      if (m) {
        const n = num(m[1]);
        const capacity = num(m[2]);
        return n === null || !capacity ? null : answer(Math.floor(n / capacity));
      }
    }

    if (r.type === "choice") {
      m = p.match(/(\d+)(四捨五入|無條件捨去|無條件進入)到([十百千萬億])位是(\d+)/);
      if (m && /說得對嗎/.test(p)) {
        const n = num(m[1]);
        const claimed = num(m[4]);
        if (n === null || claimed === null) return null;
        const correct = round(n, unit(m[3]), m[2]) === claimed;
        return choose(r, option => option === (correct ? "對" : "不對"));
      }

      m = p.match(/人次是(\d+).*?四捨五入到([十百千萬億])位.*?公布的人次和原來相比/);
      if (m) {
        const n = num(m[1]);
        if (n === null) return null;
        const result = round(n, unit(m[2]), "四捨五入");
        return choose(r, option =>
          result > n ? /比原來多/.test(option) :
          result < n ? /比原來少/.test(option) : /和原來一樣/.test(option)
        );
      }

      m = p.match(/把(\d+)取到([十百千萬億])位/);
      if (m) {
        const n = num(m[1]);
        if (n === null) return null;
        const up = round(n, unit(m[2]), "無條件進入");
        const down = round(n, unit(m[2]), "無條件捨去");
        return choose(r, option => {
          if (option === "無條件進入後比原數大") return up > n;
          if (option === "無條件捨去後比原數大") return down > n;
          if (option === "兩種方法得到的數都等於原數") return up === n && down === n;
          return false;
        });
      }
    }

    return null;
  });
}
