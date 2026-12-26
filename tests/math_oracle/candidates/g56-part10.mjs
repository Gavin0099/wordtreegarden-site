// 五、六年級離線候選的獨立求解：由沒看過出題程式的一方只看學生題面寫成。
const sectorPattern = /扇形[\s\S]*占[\s\S]*整個圓[\s\S]*\[\s*(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)\s*\][\s\S]*圓心角[\s\S]*幾度/;

export const SOLVERS = [
  {
    match: (prompt) => sectorPattern.test(prompt),
    solve: (prompt, figure, response) => {
      const matches = [...prompt.matchAll(/\[\s*(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)\s*\]/g)];
      if (!sectorPattern.test(prompt) || matches.length !== 1 || response?.type !== 'number') {
        throw new Error('題目或作答格式不符');
      }

      const [, whole = '0', part, denominator] = matches[0];
      const d = BigInt(denominator);
      const p = BigInt(part);
      const w = BigInt(whole);
      if (d === 0n || (w > 0n && p >= d)) throw new Error('分數格式不合理');

      const n = w * d + p;
      // 圓心角等於全圓 360 度乘以扇形占比。
      if (n <= 0n || n > d || (360n * n) % d !== 0n) {
        throw new Error('占比或整數角度不合理');
      }
      return { kind: 'number', value: Number((360n * n) / d) };
    }
  }
];
