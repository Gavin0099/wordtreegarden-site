const params = new URLSearchParams(location.search);
const allowed = ["garden", "desk", "library"];
const design = allowed.includes(params.get("design"))
  ? params.get("design")
  : "desk";
const requestedTool =
  params.get("tool") || document.documentElement.dataset.tool;
const isWorkbench = requestedTool === "workbench";
const tool = ["zh", "en", "spelling", "cards"].includes(requestedTool) ? requestedTool : "";
const toolNames = { zh: "自訂國字練習紙", en: "英文單字聽寫卷", spelling: "英文拼字練習單", cards: "英文單字卡" };
const wire = params.get("view") === "wireframe";
const names = { garden: "花園週記", desk: "練習桌", library: "學習書架" };
const link = (d = design, t = "", w = wire) =>
  `${t === "zh" ? "/tools/chinese-worksheet/" : t === "en" ? "/tools/english-dictation/" : t === "spelling" ? "/tools/english-spelling/" : t === "cards" ? "/tools/english-flashcards/" : "/"}?design=${d}${w ? "&view=wireframe" : ""}`;
const cards = `<a class="toolcard zh" href="${link(design, "zh")}&new=1">
<span class="card-icon">字</span>
<span>
<small>國語・寫字練習</small>
<strong>自訂國字練習紙</strong>
<span>輸入想練習的字，做成一份專屬練習紙。</span>
</span>
<b aria-hidden="true">↗</b>
</a>
<a class="toolcard en" href="${link(design, "en")}&new=1">
<span class="card-icon">Aa</span>
<span>
<small>英文・拼字練習</small>
<strong>英文單字聽寫卷</strong>
<span>輸入單字，產生孩子卷和家長朗讀表。</span>
</span>
<b aria-hidden="true">↗</b>
</a>
<a class="toolcard spelling" href="${link(design, "spelling")}&new=1">
<span class="card-icon">Ab</span><span><small>英文・自主練習</small><strong>英文拼字練習單</strong><span>用同一份單字，準備拼字練習。</span></span><b aria-hidden="true">↗</b></a>
<a class="toolcard en" href="${link(design, "cards")}&new=1"><span class="card-icon">Aa</span><span><small>英文・剪下複習</small><strong>英文單字卡</strong><span>把單字和提示印成可剪下的卡片。</span></span><b aria-hidden="true">↗</b></a>`;
const examCard = `<a class="toolcard zh" href="/tools/chinese-exam/"><span class="card-icon">試</span><span><small>國語・詞語測驗</small><strong>國語考卷</strong><span>輸入詞語和注音，產生考卷與答案。</span></span><b aria-hidden="true">↗</b></a>`;
const brand = `<a class="brand" href="${link()}">
<span class="brandmark" aria-hidden="true">✳</span>
<span>字樹學習園地<small>WORDS GROW HERE</small>
</span>
</a>`;
const header = `<header class="header">
<div class="header-inner">
${brand}<nav aria-label="主要導覽">
<a href="${link()}#tools">學習工具</a>
<a href="/reading/">孩子讀故事</a>
<a href="/app/">英文單字 App</a>
${design === "desk" ? "" : `<a href="${link()}#how">如何使用</a>`}
</nav>
<a class="header-cta" href="/workbench/">我的練習桌 <span>↗</span>
</a>
</div>
</header>`;
const footer = `<footer>
<div id="contact">
${brand}<p>陪孩子練習，也留一點餘裕給大人。</p><p><a href="mailto:hello@wordtreegarden.com">聯絡我們</a> · <a href="https://gavin0099.github.io/english-vocab-trainer/privacy.html">隱私權政策</a> · <a href="https://gavin0099.github.io/english-vocab-trainer/support.html">使用支援</a></p>
</div>
<p>為每個家的學習日常，留一張紙的空間。<br>
<small>${design === "desk" ? "依自己的教材準備練習" : "本機設計原型・名稱與內容尚待確認"}</small>
</p>
</footer>`;
const switcher = `<details class="review-bar" aria-label="設計比較">
<summary>設計比較</summary>
<div class="review-options">
${allowed.map((d) => `<a ${d === design ? 'aria-current="page"' : ""} href="${link(d, tool, wire)}">
${names[d]}
</a>`).join("")}<a class="wire-link" href="${link(design, tool, !wire)}">
${wire ? "觀看完整設計" : "查看線框"}
</a>
</div>
</details>`;
const intro = `<div class="eyebrow">
<span>
</span> 給家長與老師的學習工具</div>`;
function r9Home() {
  return `<main id="main" class="r9-home wrap">
    <div class="r9-top" id="learning">
      <section class="r9-intro">
        <h1>國小學習單與<br>閱讀練習</h1>
        <ol class="r9-steps"><li><b>1</b> 選練習</li><li><b>2</b> 輸入內容</li><li><b>3</b> 預覽列印</li></ol>
        <section class="week-home" id="week-home"></section>
      </section>
      <section class="r9-areas" id="tools" aria-label="學習工具分類">
        <article class="r9-area r9-zh"><span class="r9-icon">字</span><h2>國語練習</h2><p>練字與詞語測驗</p><div><a href="${link(design, 'zh')}&new=1">國字練習紙 →</a><a href="/tools/chinese-exam/">國語考卷 →</a></div></article>
        <article class="r9-area r9-en"><span class="r9-icon">Aa</span><h2>英文練習</h2><p>聽寫與拼字練習</p><div><a href="${link(design, 'en')}&new=1">英文聽寫卷 →</a><a href="${link(design, 'spelling')}&new=1">英文拼字練習 →</a></div></article>
        <article class="r9-area r9-read"><span class="r9-icon">讀</span><h2>閱讀理解</h2><p>故事、科普、生活資訊</p><div><a href="/reading/">開始閱讀 →</a><a href="/reading/library/">選一篇文章 →</a></div></article>
        <article class="r9-area r9-desk"><span class="r9-icon">▦</span><h2>我的練習桌</h2><p>接續保留的教材</p><div><a href="/workbench/">開啟我的練習桌 →</a></div></article>
      </section>
    </div>
    <section class="r9-examples"><div><h2>學習單樣張</h2></div><div class="r9-examples-grid">
      <a href="${link(design, 'zh')}&new=1"><img src="/assets/r9-worksheet.webp" alt="國字練習紙，含範字和練習格"><strong>國字練習紙</strong><span>輸入國字，練寫與注音 →</span></a>
      <a href="${link(design, 'en')}&new=1"><img src="/assets/r9-dictation.webp" alt="英文聽寫孩子卷，附題號與作答線"><strong>英文聽寫卷</strong><span>同時準備孩子卷與朗讀表 →</span></a>
      <a href="/tools/chinese-exam/"><img src="/assets/r9-exam.webp" alt="國語詞語考卷，含注音與填答空格"><strong>國語考卷</strong><span>輸入詞語，準備測驗 →</span></a>
      <a href="/reading/"><img src="/assets/r9-reading.webp" alt="小書架，站起來了的孩子練習單"><strong>閱讀理解</strong><span>讀故事，練習找線索 →</span></a>
    </div></section>
    <section class="r9-examples" id="parents"><h2>隨時練英文單字</h2><p>用 App 複習單字與拼字。</p><p><a href="/app/">認識英文單字 App →</a> · <a href="https://apps.apple.com/tw/app/id6797821317">在 App Store 下載</a></p></section>
  </main>`;
}
function home() {
  if (design === "desk") return r9Home();
  if (design === "garden")
    return `<main id="main">
<section class="garden-hero wrap">
<div class="hero-copy">
${intro}<h1>把今天的學習，<br>
<em>種成明天的自信。</em>
</h1>
<p>從一張自己做的練習紙開始。國字、英文單字，依照孩子現在的進度，慢慢練習。</p>
<div class="actions">
<a class="button primary" href="${link(design, "zh")}">國字練習紙 ↗</a>
<a class="button secondary" href="${link(design, "en")}">英文聽寫卷 ↗</a>
</div>
<div class="hero-note">
<span>✳</span> 不用登入，從手邊的內容開始</div>
</div>
<div class="hero-photo">
<img src="/assets/study-desk.webp" alt="桌上的紙張、鉛筆與學習用品">
</div>
</section>
<section class="tool-section wrap" id="tools">
<div class="section-heading">
<div>
<span class="kicker">學習工具</span>
<h2>今天，想練習什麼？</h2>
</div>
<p>選一個工具，放入自己的內容，<br>就能開始準備這次的練習。</p>
</div>
<div class="card-grid">
${cards}${examCard}
</div>
</section>
${how()}
</main>`;
  if (design === "desk")
    return `<main id="main">
<section class="week-home wrap" id="week-home">
</section>
<section class="r7-hero wrap">
<div class="r7-intro">
<span class="kicker">給家長和孩子的日常練習</span>
<h1>把想學的，<br>
<em>變成今天的一頁。</em>
</h1>
<p>家長可用自己的教材準備國語、英文練習。孩子也能讀 <a class="hero-reading-link" href="/reading/">低年級故事〈小書架，站起來了〉↗</a>。</p>
<div class="actions">
<a class="button primary" href="${link(design, "zh")}&new=1">國字練習紙 ↗</a>
<a class="button secondary" href="${link(design, "en")}&new=1">英文聽寫卷 ↗</a>
</div>
</div>
<div class="r7-paper" aria-label="練習紙範例">
<div class="paper-top">
<span>國字練習範例</span>
</div>
<p>從「木」開始練習</p>
<div class="practice-row">
<span>木</span>
<span>木</span>
<span aria-label="空白練習格">
</span>
</div>
<div class="practice-labels">
<span>看範字</span>
<span>試著描寫</span>
<span>自己寫寫看</span>
</div>
<div class="paper-bottom">
<a href="${link(design, "zh")}&new=1&example=wood">用「木」試做練習紙 ↗</a>
</div>
</div>
</section>
<section class="r7-tools wrap" id="tools">
<div class="r7-section-head">
<div>
<span class="kicker">選擇練習</span>
<h2>今天想練習什麼？</h2>
</div>
<p>選擇一種方式，放入自己的內容。</p>
</div>
<div class="r7-subjects">
<article>
<span class="subject-number">國語</span>
<h3>把字寫熟，把詞讀懂。</h3>
<p>從一個字到一份考卷，依照孩子的進度準備。</p>
<div class="subject-links">
<a href="${link(design, "zh")}&new=1">國字練習紙 <span>↗</span>
</a>
<a href="/tools/chinese-exam/">國語考卷 <span>↗</span>
</a>
</div>
</article>
<article>
<span class="subject-number">英文</span>
<h3>讓單字多練習幾次。</h3>
<p>同一份單字，可以做成聽寫卷或拼字練習。</p>
<div class="subject-links">
<a href="${link(design, "en")}&new=1">英文單字聽寫卷 <span>↗</span>
</a>
<a href="${link(design, "spelling")}&new=1">英文拼字練習單 <span>↗</span>
</a>
</div>
</article>
<article class="reading-feature">
<span class="subject-number">閱讀</span>
<h3>一起讀，慢慢想。</h3>
<p>從閱讀開始，陪孩子練習理解與表達。</p>
<div class="subject-links">
<a href="/reading/">前往閱讀練習 <span>↗</span>
</a>
</div>
</article>
</div>
</section>
</main>`;
  return `<main id="main">
<section class="library-hero wrap">
<div>
<div class="eyebrow">
<span>
</span> 字樹的練習資源</div>
<h1>一本為日常<br>
<em>準備的學習書架。</em>
</h1>
<p>不同的練習，不必從零開始。挑選此刻需要的資源，做成屬於你們的一頁。</p>
<div class="actions">
<a class="button primary" href="${link(design, "zh")}">國字練習紙 ↗</a>
<a class="button secondary" href="${link(design, "en")}">英文聽寫卷 ↗</a>
</div>
</div>
<div class="library-art">
<span>THE PRACTICE<br>COLLECTION</span>
<div class="book book-a">國語<br>
<strong>寫字</strong>
<small>01 / CHINESE</small>
</div>
<div class="book book-b">ENGLISH<br>
<strong>Words</strong>
<small>02 / DICTATION</small>
</div>
<div class="shelf">
</div>
</div>
</section>
<section id="tools" class="collection wrap">
<div class="section-heading">
<div>
<span class="kicker">學習工具</span>
<h2>依照練習，找到工具。</h2>
</div>
<p>為每次練習保留選擇的空間。</p>
</div>
<div class="collection-list">
${cards}${examCard}
</div>
</section>
${how()}
</main>`;
}
function how() {
  return `<section class="how wrap" id="how">
<div>
<span class="kicker">如何使用</span>
<h2>從熟悉的內容開始，<br>照自己的步調練習。</h2>
</div>
<div class="how-copy">
<p>選擇國語或英文工具，輸入這次想練習的內容，確認預覽後列印。</p>
<p>每天不必做很多，一張紙也可以是很好的開始。</p>
<a class="text-link" href="#tools">選擇工具 ↗</a>
</div>
</section>`;
}
function workbench() {
  return `<main id="main" class="wrap r7-workbench">
<div class="r7-workbench-intro">
<span class="kicker">本週準備</span>
<h1>我的練習桌</h1>
<p>接續這個瀏覽器保留的教材，或選擇一份新的練習。</p>
</div>
<section class="week-home" id="week-home">
</section>
<section class="workbench-choices">
<div class="r7-section-head">
<h2>開始新的練習</h2>
<a href="/#tools">了解各種練習 ↗</a>
</div>
<div class="workbench-links">
<a href="${link(design, "zh")}&new=1">
<b>國</b>
<span>國字練習紙<small>寫字與注音</small>
</span>↗</a>
<a href="/tools/chinese-curriculum/">
<b>課</b>
<span>國字課次查詢<small>匯入手邊的教材</small>
</span>↗</a>
<a href="/tools/chinese-exam/">
<b>詞</b>
<span>國語考卷<small>詞語與注音</small>
</span>↗</a>
<a href="${link(design, "en")}&new=1">
<b>Aa</b>
<span>英文聽寫卷<small>孩子卷與朗讀表</small>
</span>↗</a>
<a href="${link(design, "spelling")}&new=1">
<b>Ab</b>
<span>英文拼字練習單<small>抄寫與默寫</small>
</span>↗</a>
<a href="/reading/">
<b>讀</b>
<span>閱讀練習<small>閱讀與理解</small>
</span>↗</a>
</div>
</section>
</main>`;
}
function toolPage() {
  const zh = tool === "zh";
  const title = toolNames[tool];
  const desc = {
    zh: "輸入生字，確認注音，再印出逐筆示範與習寫格。",
    en: "貼上本週單字，同時準備孩子的聽寫卷與家長朗讀表。",
    spelling: "讓孩子先看單字抄寫，再遮住範例默寫。可沿用已保留的英文教材。",
    cards: "把英文與中文提示印在同一面，剪下後隨時複習。可沿用已保留的英文教材。",
  }[tool];
  const aside = { zh: "國語・寫字", en: "英文・聽寫", spelling: "英文・拼字", cards: "英文・單字卡" }[tool];
  const nextTool = tool === "en" ? "spelling" : "en";
  return `<main id="main" class="tool-main wrap">
<div class="breadcrumb">
<a href="${link()}">首頁</a>
<span>/</span>
<a href="${link()}#tools">學習工具</a>
<span>/</span>
<span>
${title}
</span>
</div>
<div class="tool-layout">
<aside class="tool-sidebar">
<span class="kicker">學習工具</span>
<h2>選擇練習</h2>
<a class="${zh ? "selected" : ""}" href="${link(design, "zh")}">國字練習紙</a>
<a class="${tool === "en" ? "selected" : ""}" href="${link(design, "en")}">英文聽寫卷</a>
<a class="${tool === "spelling" ? "selected" : ""}" href="${link(design, "spelling")}">英文拼字練習單</a>
<a href="/tools/chinese-exam/">國語考卷</a>
<p>用自己的內容，準備適合今天的練習。</p>
</aside>
<div class="tool-content">
<div class="tool-heading">
<span class="kicker">
${aside}
</span>
<h1>
${title}
</h1>
<p>
${desc}
</p>

</div>
${!zh ? `<details class="other-formats" ${tool === "cards" ? "open" : ""}>
<summary>其他輸出格式</summary>
<a class="${tool === "cards" ? "selected" : ""}" href="${link(design, "cards")}&resume=1">英文單字卡（使用已保留教材） ↗</a>
</details>` : ""}
<div class="workspace">
<div id="${tool}-tool">
</div>
</div>
<div id="week-panel"></div>
<div class="next-tool">
<span>還想準備另一份練習？</span>
<a href="${link(design, nextTool)}">
${toolNames[nextTool]} ↗</a>
</div>
</div>
</div>
</main>`;
}
document.title = tool
  ? toolNames[tool] + "｜字樹學習園地"
  : isWorkbench
    ? "我的練習桌｜字樹學習園地"
    : "字樹學習園地｜國語與英文練習工具";
document.body.className = `theme-${design}${design === "desk" ? " r9-product" : ""}${wire ? " wireframe" : ""}`;
document.getElementById("app").innerHTML =
  header + (tool ? toolPage() : isWorkbench ? workbench() : home()) + footer + (params.get("review") === "1" ? switcher : "");
document.querySelector(".tool-sidebar .selected")?.setAttribute("aria-current", "page");
async function getAdapter(isChinese) {
  const name = isChinese ? "EduChinese" : "EduDictation";
  if (!window[name]) {
    // Only legacy query links can request a tool whose assets are absent in the route shell.
    const file = isChinese ? "/chinese" : "/dictation";
    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = file + ".css";
    const script = document.createElement("script");
    script.src = file + ".js";
    await Promise.all([stylesheet, script].map(element => new Promise((resolve, reject) => {
      element.onload = resolve;
      element.onerror = reject;
      document.head.append(element);
    })));
  }
  return window[name];
}

async function mountTool() {
  const host = document.getElementById(tool + "-tool");
  const adapter = await getAdapter(tool === "zh").catch(() => null);
  if (adapter && typeof adapter.mount === "function") {
    const instance = adapter.mount(host, {mode: tool === "spelling" ? "spelling" : tool === "cards" ? "cards" : "dictation"});
    const weekPanel = document.getElementById("week-panel");
    host.querySelector(tool === "zh" ? ".zh-editor" : ".dictation-editor").appendChild(weekPanel);
    window.EduWeek?.mount(weekPanel, tool === "zh" ? "zh" : "en", instance, host);
    setupPreviewZoom(host, tool === "zh");
    if (tool !== "cards") setupWorkspaceNavigation(host, tool === "zh");
    if (tool === "zh" && params.get("from") === "curriculum") {
      try {
        const key = "edu-zh-curriculum-draft";
        const text = sessionStorage.getItem(key);
        if (text && /^\p{Script=Han}+$/u.test(text)) {
          const input = host.querySelector("#zh-input");
          input.value = text;
          input.dispatchEvent(new Event("input", { bubbles: true }));
          sessionStorage.removeItem(key);
          input.focus();
        }
      } catch {
        // An unavailable browser store leaves the ordinary editor available.
      }
    }
    if (tool === "zh" && params.get("example") === "wood") {
      const input = host.querySelector("#zh-input");
      if (!input.value.trim()) {
        input.value = "木";
        input.dispatchEvent(new Event("input", {bubbles: true}));
      }
      input.focus();
    }
  }
  else
    host.innerHTML = `<p class="adapter-missing">工具模組尚未載入。${tool === "zh" ? '<a href="/zh-worksheet/index.html?local=1">開啟國字練習工具 ↗</a>' : "請確認英文工具模組已放入原型目錄。"}
</p>`;
}

if (tool) mountTool();
else window.EduWeek?.home(document.getElementById("week-home"), {workbench: isWorkbench});

function setupPreviewZoom(host, isChinese) {
  const preview = host.querySelector(isChinese ? '[data-zh-preview]' : '[data-dictation-preview]');
  const scroll = isChinese ? preview : host.querySelector('.dictation-preview-scroll');
  const controls = document.createElement('div');
  controls.className = 'preview-zoom-controls';
  controls.hidden = true;
  controls.innerHTML = '<button type="button" aria-pressed="false">放大預覽</button><span>僅放大螢幕畫面，不影響列印大小；放大後可左右移動。</span>';
  const button = controls.querySelector('button');
  scroll.setAttribute('tabindex', '0');
  scroll.setAttribute('role', 'region');
  scroll.setAttribute('aria-label', '練習紙預覽，可左右移動');
  scroll.before(controls);
  button.addEventListener('click', () => {
    const on = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(on));
    button.textContent = on ? '符合螢幕' : '放大預覽';
    scroll.classList.toggle('preview-enlarged', on);
    if (!on) scroll.scrollLeft = 0;
  });
  if (isChinese) {
    const sync = () => { controls.hidden = !preview.querySelector('.zh-page-viewport'); };
    new MutationObserver(sync).observe(preview, {childList:true});
    sync();
  } else {
    controls.hidden = false; // The enclosing result remains hidden until preview generation succeeds.
  }
}

// Keep editing and the real generated preview within reach on small screens.
function setupWorkspaceNavigation(host, isChinese) {
  const editor = host.querySelector(isChinese ? ".zh-editor" : ".dictation-editor");
  const input = host.querySelector(isChinese ? "#zh-input" : "#dictation-input");
  const generate = host.querySelector(isChinese ? "#zh-generate" : "#dictation-generate");
  const result = host.querySelector(isChinese ? ".zh-preview" : ".dictation-results");
  const preview = host.querySelector(isChinese ? "[data-zh-preview]" : "[data-dictation-preview]");
  const toPreview = document.createElement("button");
  toPreview.type = "button";
  toPreview.className = "workspace-jump";
  toPreview.textContent = "查看這份預覽 ↓";
  toPreview.hidden = true;
  generate.insertAdjacentElement("afterend", toPreview);

  const toEditor = document.createElement("button");
  toEditor.type = "button";
  toEditor.className = "workspace-jump workspace-back";
  toEditor.textContent = "← 返回編輯教材";
  result.prepend(toEditor);
  result.tabIndex = -1;
  toPreview.addEventListener("click", () => result.focus());
  toEditor.addEventListener("click", () => input.focus());

  let empty;
  if (!isChinese) {
    empty = document.createElement("div");
    empty.className = "workspace-empty";
    empty.innerHTML = `<strong>練習紙預覽</strong>
      <p>輸入單字後選擇「產生預覽」，就能在這裡檢查這份練習。</p>
      <button type="button">填入範例單字</button>`;
    result.before(empty);
    empty.querySelector("button").addEventListener("click", () => {
      if (input.value.trim()) return;
      input.value = "cat | 貓\nsun | 太陽";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
    });
  }
  const sync = () => {
    const ready = isChinese
      ? !!preview.querySelector(".zh-page-viewport") && !preview.classList.contains("zh-stale")
      : !result.hidden;
    toPreview.hidden = !ready;
    if (empty) {
      empty.hidden = ready;
      empty.querySelector("button").hidden = Boolean(input.value.trim());
    }
  };
  if (empty) input.addEventListener("input", sync);
  new MutationObserver(sync).observe(isChinese ? preview : result, {
    attributes: true, childList: true, attributeFilter: ["hidden", "class"],
  });
  sync();
}
