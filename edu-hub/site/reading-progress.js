"use strict";
// The original bookshelf story shares the same catalog used by the workbench.
const bookshelfLesson = {
  slug: "bookshelf",
  title: "小書架，站起來了",
  passages: [
    "啪、啪！下課鐘剛響，教室角落的小書架一歪，兩本圖畫書滑到地上。準備借書的小禾走過來，小安提醒他先退開。",
    "小安請小禾留在學習角入口。她去找老師，說書架的一隻腳比較短，下面有空隙。",
    "老師請大家站遠一點，修好短腳，再把書架固定在牆邊。老師輕輕推了推，書架沒有再搖。",
    "老師說可以靠近了，兩人才把圖畫書排回書架。「明天借書的人，就不用蹲在地上找了！」小安笑著說。",
  ],
  questions: [
    {
      q: "什麼東西從書架上滑到地上？",
      options: ["一張借書卡", "兩本圖畫書", "一塊學習角的牌子"],
      correct: 1,
      passages: [1],
      evidence: "兩本圖畫書滑到地上。",
      why: [
        "小禾準備借書，文中掉下來的是哪樣東西？",
        "故事開頭寫的是兩本圖畫書。",
        "找找開頭「啪、啪」後發生的事。",
      ],
      concept: "找出明寫的訊息",
    },
    {
      q: "小安去找老師時，為什麼請小禾留在學習角入口？",
      options: ["想讓小禾先挑一本圖畫書", "想讓小禾記下借書的時間", "想讓別的同學先別靠近"],
      correct: 2,
      passages: [1, 2],
      evidence: "小安提醒他先退開。……小安請小禾留在學習角入口。",
      why: [
        "她先提醒小禾遠離書架。想想當時可以靠近借書嗎？",
        "故事裡，此時他們忙著處理歪斜的書架。",
        "書架還歪著，小禾在入口可以提醒別人先別靠近。",
      ],
      concept: "根據線索推想",
    },
    {
      q: "書架歪了以後，大家先後做了哪些事？",
      options: [
        "退開等老師 → 老師修好 → 排回圖畫書",
        "老師修好 → 退開等老師 → 排回圖畫書",
        "退開等老師 → 排回圖畫書 → 老師修好",
      ],
      correct: 0,
      passages: [1, 3, 4],
      evidence: "小安提醒他先退開。……老師請大家站遠一點，修好短腳……兩人才把圖畫書排回書架。",
      why: [
        "先退開並找老師，等老師修好確認安全，再把書排回去。",
        "在老師來之前，小安先提醒小禾做什麼？",
        "找老師說可以靠近之前，有哪件事已經做完？",
      ],
      concept: "連結前後事件",
    },
    {
      q: "哪句最能看出老師修理後，書架已經穩住了？",
      options: ["老師請大家站遠一點", "老師輕輕推了推，書架沒有再搖", "兩人才把圖畫書排回書架"],
      correct: 1,
      passages: [3],
      evidence: "老師輕輕推了推，書架沒有再搖。",
      why: [
        "那是老師修理前的安全提醒。",
        "輕推後也沒有搖，這個結果直接說明書架已穩住。",
        "把書放回是後來的動作。哪句寫了確認的結果？",
      ],
      concept: "選擇支持想法的證據",
    },
  ],
};

const ReadingProgress = (() => {
  const prefix = "edu-reading-progress-v1-";
  const lessonFor = (slug) =>
    slug === "bookshelf" ? bookshelfLesson : readingLessons.find((item) => item.slug === slug);
  const content = (lesson) =>
    JSON.stringify([
      lesson.title,
      lesson.passages,
      lesson.questions.map((q) => [q.q, q.options, q.correct]),
    ]);
  // FNV-1a is a compact change detector, not an authentication mechanism.
  const identity = (lesson) => {
    let hash = 2166136261;
    for (const char of JSON.stringify([lesson.title, lesson.passages, lesson.questions])) {
      hash ^= char.codePointAt(0);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
  };
  function parse(slug, raw) {
    const lesson = lessonFor(slug);
    if (!lesson) throw Error("unknown lesson");
    const value = JSON.parse(raw),
      pageCount = Math.ceil(lesson.passages.length / 2),
      questions = lesson.questions;
    if (
      !value ||
      value.version !== 1 ||
      !(
        value.contentId === identity(lesson) ||
        (value.contentId === undefined && value.fingerprint === content(lesson))
      ) ||
      !["reading", "questions"].includes(value.stage) ||
      !Number.isInteger(value.page) ||
      value.page < 0 ||
      value.page >= pageCount ||
      !Number.isInteger(value.active) ||
      value.active < 0 ||
      value.active >= questions.length ||
      !Array.isArray(value.answers) ||
      value.answers.length !== questions.length ||
      value.answers.some(
        (v, i) => v !== null && (!Number.isInteger(v) || v < 0 || v >= questions[i].options.length),
      ) ||
      !Array.isArray(value.completed) ||
      new Set(value.completed).size !== value.completed.length ||
      value.completed.some(
        (i) =>
          !Number.isInteger(i) ||
          i < 0 ||
          i >= questions.length ||
          value.answers[i] !== questions[i].correct,
      )
    )
      throw Error("invalid progress");
    return { lesson, value };
  }
  function exportValue(slug, raw) {
    const {lesson, value} = parse(slug, raw);
    return {version:1, contentId:identity(lesson), stage:value.stage, page:value.page,
      active:value.active, answers:[...value.answers], completed:[...value.completed]};
  }
  const familyStore = () => {
    const access = window.EduFamilyLearning;
    if (!access?.active()) return null;
    if (!access.store) throw Error("family storage unavailable");
    return access.store;
  };
  const localKey = (slug, scope) => "edu-reading-local-v1:" + (scope ? scope + ":" : "") + slug;
  const readGuestVersioned = slug => localStorage.getItem(localKey(slug, "guest")) ?? localStorage.getItem(localKey(slug));
  function guestEntries() {
    const reading = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(prefix)) reading[key.slice(prefix.length)] = localStorage.getItem(key);
    }
    return reading;
  }
  function guestTransferEntries() {
    const reading = guestEntries();
    for (const lesson of readingLessons) {
      if (!lesson.contentVersion) continue;
      const raw = readGuestVersioned(lesson.slug);
      if (raw !== null) reading[lesson.slug] = raw;
    }
    return reading;
  }
  function savedEntries() {
    if (familyLoadBlocked()) return {};
    const scoped = familyStore();
    return scoped ? Object.fromEntries(Object.entries(scoped.readings()).map(([slug, value]) => [slug, JSON.stringify(value)])) : guestEntries();
  }
  function familyLoadBlocked() {
    const bridge = window.EduFamilyLearning;
    return (bridge?.loadPending || bridge?.loadFailed) && bridge.readToolScope?.().identityKey !== 'guest';
  }
  function storageFor(slug) {
    if (!lessonFor(slug)?.contentVersion) {
      if (familyLoadBlocked()) throw Error("Reading scope unavailable");
      return {scope:null, store:familyStore()};
    }
    const scope = window.ReadingLocalProgress?.scope() ?? null;
    return {scope, blocked:scope === null, store:scope && scope !== "guest" ? familyStore() : null};
  }
  function entry(slug) {
    const {scope, blocked, store} = storageFor(slug);
    if (blocked) return {raw:null, prior:null};
    if (store) {
      const saved = store.readings()[slug];
      const prior = saved ? JSON.stringify(saved) : null;
      return {raw:prior ?? (scope ? localStorage.getItem(localKey(slug, scope)) : null), prior};
    }
    const raw = scope === "guest" ? readGuestVersioned(slug) : localStorage.getItem(prefix + slug);
    return {raw, prior:raw};
  }
  async function saveStored(slug, value, prior) {
    const {scope, blocked, store} = storageFor(slug);
    if (blocked) throw Error("Reading scope unavailable");
    let saved;
    if (store) saved = await store.saveReading(slug, value, prior);
    else if (scope === "guest") window.ReadingLocalProgress.write(slug, value);
    else if (value === null) localStorage.removeItem(prefix + slug);
    else localStorage.setItem(prefix + slug, value);
    window.dispatchEvent(new Event("edu-reading-changed"));
    return saved;
  }
  return { prefix, lessonFor, identity, parse, exportValue, localKey, readGuestVersioned, guestTransferEntries,
    savedEntries, entry, readSaved:slug => entry(slug).raw, saveStored, storageFor };
})();
