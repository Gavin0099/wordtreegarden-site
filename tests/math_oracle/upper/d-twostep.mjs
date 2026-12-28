export function solve(block) {
  const clean = x => typeof x === "string" ? x.replace(/\s+/g, "") : "";
  const N = "(\\d{1,4})";
  const T = "([^\\d，。？：＝÷×]+?)";
  const div = (a, b) => b > 0 && a % b === 0 ? a / b : null;
  const number = value => value === null || !Number.isSafeInteger(value)
    ? null : { kind: "number", value };
  const tableRow = (figure, head, name) => {
    if (!figure || figure.type !== "table" ||
        !Array.isArray(figure.head) ||
        figure.head.map(clean).join("|") !== head.join("|") ||
        !Array.isArray(figure.rows)) return null;
    const rows = figure.rows.filter(row =>
      Array.isArray(row) && row.length === 3 && clean(row[0]) === name
    );
    return rows.length === 1 ? rows[0].map(clean) : null;
  };
  const quantity = (text, unit) => {
    const m = /^(\d{1,4})([^\d]+)$/.exec(text);
    return m && m[2] === unit ? Number(m[1]) : null;
  };
  const expression = text => {
    const m = /^(\d{1,4})([×÷])(\d{1,4})([×÷])(\d{1,4})$/.exec(clean(text));
    if (!m) return null;
    const a = +m[1], b = +m[3], c = +m[5];
    let v = m[2] === "×" ? a * b : div(a, b);
    if (v === null) return null;
    v = m[4] === "×" ? v * c : div(v, c);
    return v === null ? null : { a, b, c, op1: m[2], op2: m[4], value: v };
  };
  const solveItem = item => {
    if (!item || !item.response) return null;
    const context = clean(block.context);
    const prompt = clean(item.prompt);
    const text = context + prompt;
    const figure = item.figure || block.figure;
    let m, a, b, c, d, value;

    if (item.response.type === "number") {
      m = new RegExp(`^有${N}${T}${T}，每\\2${N}${T}。全部平分給${N}${T}，剛好分完。每\\7分到幾\\5？$`).exec(text);
      if (m) return number(div(+m[1] * +m[4], +m[6]));

      m = new RegExp(`^${N}${T}${T}平分給${N}${T}，每\\5再平分給${N}${T}，都剛好分完。每\\7分到幾\\2？$`).exec(text);
      if (m) {
        a = div(+m[1], +m[4]);
        return number(a === null ? null : div(a, +m[6]));
      }

      m = new RegExp(`^${N}${T}${T}平均裝成${N}${T}，剛好裝完。其中${N}\\5一共有幾\\2？$`).exec(text);
      if (m) {
        a = div(+m[1], +m[4]);
        return number(a === null ? null : a * +m[6]);
      }

      m = new RegExp(`^有${N}${T}${T}，每\\2${N}${T}。全部改用另一種\\2子，每\\2裝${N}\\5，剛好裝完。改裝後有幾\\2？$`).exec(text);
      if (m) return number(div(+m[1] * +m[4], +m[6]));

      m = new RegExp(`^工廠把${N}${T}${T}裝盒，每盒${N}\\2。再把盒子裝箱，每箱${N}盒，兩次都剛好裝完。一共裝成幾箱？$`).exec(text);
      if (m) {
        a = div(+m[1], +m[4]);
        return number(a === null ? null : div(a, +m[5]));
      }

      m = new RegExp(`^買${N}${T}同樣的${T}要${N}元。照這樣的價錢，買${N}\\2要幾元？$`).exec(text);
      if (m) {
        a = div(+m[4], +m[1]);
        return number(a === null ? null : a * +m[5]);
      }

      m = new RegExp(`^學校把${N}${T}${T}平分給${N}${T}。每\\5把分到的\\3每${N}\\2裝一包，都剛好裝完。每\\5裝成幾包？$`).exec(text);
      if (m) {
        a = div(+m[1], +m[4]);
        return number(a === null ? null : div(a, +m[6]));
      }

      m = new RegExp(`^把全部的${T}照表中的數量裝包，再把裝好的包平分給${N}${T}，都剛好分完。每\\3分到幾包\\1？$`).exec(text);
      if (m) {
        const row = tableRow(figure, ["用品", "全部的數量", "每包要裝的數量"], m[1]);
        if (!row) return null;
        const total = /^(\d{1,4})([^\d]+)$/.exec(row[1]);
        if (!total) return null;
        a = +total[1];
        b = quantity(row[2], total[2]);
        if (b === null) return null;
        c = div(a, b);
        return number(c === null ? null : div(c, +m[2]));
      }

      m = new RegExp(`^同一種點心，每份用的麵粉一樣多。照表中的用量，做${N}份${T}要用幾公克麵粉？$`).exec(text);
      if (m) {
        const row = tableRow(figure, ["點心", "做的份數", "用掉的麵粉"], m[2]);
        if (!row) return null;
        a = quantity(row[1], "份");
        b = quantity(row[2], "公克");
        if (a === null || b === null) return null;
        c = div(b, a);
        return number(c === null ? null : c * +m[1]);
      }

      m = new RegExp(`^老師把幾${T}${T}拆開，全部平分給${N}位小朋友。每位剛好分到${N}${T}，每\\1有${N}\\5。老師拆了幾\\1？$`).exec(text);
      if (m) return number(div(+m[3] * +m[4], +m[6]));

      return null;
    }

    if (item.response.type !== "choice" || !Array.isArray(item.response.options)) return null;

    m = new RegExp(`^${N}${T}${T}平分給${N}${T}，每\\5再平分給${N}${T}，都剛好分完。${T}這樣算每\\7分到幾\\2：先算${N}÷${N}＝${N}，再算${N}÷${N}＝${N}。這樣算對嗎？圈起來，再寫出理由。$`).exec(text);
    if (m) {
      a = div(+m[1], +m[4]);
      b = a === null ? null : div(a, +m[6]);
      if (b === null) return null;
      const correct = +m[9] === +m[1] && +m[10] === +m[4] &&
        +m[11] === a && +m[12] === a && +m[13] === +m[6] && +m[14] === b;
      const wanted = correct ? "對" : "不對";
      const indexes = item.response.options.flatMap((option, i) =>
        clean(option) === wanted ? [i] : []
      );
      return indexes.length === 1 ? { kind: "choice", indexes } : null;
    }

    m = new RegExp(`^全班一共有${N}([張點])${T}，每${N}\\2換一枚獎章，每${N}枚獎章換一${T}，都剛好換完。哪個算式可以算出換到幾\\6？圈起來，再寫出第一步算的是什麼。$`).exec(text);
    if (m) {
      a = +m[1]; b = +m[4]; c = +m[5];
      d = div(a, b);
      value = d === null ? null : div(d, c);
      if (value === null) return null;
      const parsed = item.response.options.map(expression);
      const matches = parsed.flatMap((option, i) =>
        option && option.value === value ? [i] : []
      );
      if (matches.length !== 1) return null;
      const option = parsed[matches[0]];
      const meaningful = option.op1 === "÷" && option.op2 === "÷" &&
        option.a === a && option.b === b && option.c === c;
      return meaningful ? { kind: "choice", indexes: matches } : null;
    }

    return null;
  };
  return Array.isArray(block?.items) ? block.items.map(solveItem) : [];
}
