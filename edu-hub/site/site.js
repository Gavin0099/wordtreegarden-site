window.mountFamilyControls = mountFamilyControls;
if (document.getElementById("app")) {
const params = new URLSearchParams(location.search);
const allowed = ["garden", "desk", "library"];
const design = allowed.includes(params.get("design"))
  ? params.get("design")
  : "desk";
const requestedTool =
  params.get("tool") || document.documentElement.dataset.tool;
const isWorkbench = requestedTool === "workbench";
const editMaterials = isWorkbench && params.get("materials") === "1";
if (isWorkbench) {
  const forwardOldBackupLink = () => { if (location.hash === "#backup") location.replace("/account/#backup"); };
  forwardOldBackupLink();
  window.addEventListener("hashchange", forwardOldBackupLink);
}
const tool = ["zh", "en", "spelling", "cards"].includes(requestedTool) ? requestedTool : "";
const toolNames = { zh: "國字練習紙", en: "英文單字聽寫卷", spelling: "英文拼字練習單", cards: "英文單字卡" };
const wire = params.get("view") === "wireframe";
const names = { garden: "花園週記", desk: "練習桌", library: "學習書架" };
const cleanToolHref = (t = "") =>
  t === "zh" ? "/tools/chinese-worksheet/" : t === "en" ? "/tools/english-dictation/" : t === "spelling" ? "/tools/english-spelling/" : t === "cards" ? "/tools/english-flashcards/" : "/";
const link = (d = design, t = "", w = wire) =>
  `${cleanToolHref(t)}?design=${d}${w ? "&view=wireframe" : ""}`;
const cards = `<a class="toolcard zh" href="/tools/chinese-worksheet/">
<span class="card-icon">字</span>
<span>
<small>國語・寫字練習</small>
<strong>自訂國字練習紙</strong>
<span>輸入想練習的字，做成一份專屬練習紙。</span>
</span>
<b aria-hidden="true">↗</b>
</a>
<a class="toolcard en" href="/tools/english-dictation/">
<span class="card-icon">Aa</span>
<span>
<small>英文・拼字練習</small>
<strong>英文單字聽寫卷</strong>
<span>輸入單字，產生孩子卷和家長朗讀表。</span>
</span>
<b aria-hidden="true">↗</b>
</a>
<a class="toolcard spelling" href="/tools/english-spelling/">
<span class="card-icon">Ab</span><span><small>英文・自主練習</small><strong>英文拼字練習單</strong><span>用同一份單字，準備拼字練習。</span></span><b aria-hidden="true">↗</b></a>
<a class="toolcard en" href="/tools/english-flashcards/"><span class="card-icon">Aa</span><span><small>英文・剪下複習</small><strong>英文單字卡</strong><span>把單字和提示印成可剪下的卡片。</span></span><b aria-hidden="true">↗</b></a>`;
const examCard = `<a class="toolcard zh" href="/tools/chinese-exam/"><span class="card-icon">試</span><span><small>國語・詞語測驗</small><strong>國語考卷</strong><span>輸入詞語和注音，產生考卷與答案。</span></span><b aria-hidden="true">↗</b></a>`;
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
function gardenHome() {
  return `<main id="main" class="garden-home wrap">
  <div class="garden-opening">
    <section class="garden-welcome" id="learning" aria-labelledby="home-title">
      <h1 id="home-title">每天一小步，<span>陪孩子慢慢學習<span class="home-stop">。</span></span></h1>
      <p>國小國語、數學、英文與閱讀的免費學習資源。製作練習單、讀故事和作答都免登入。</p>
      <div class="garden-actions">
        <a class="wtg-action wtg-primary" href="/tools/chinese-exam/"><strong>國語考卷</strong><small>選課出題，含注音與生字</small></a>
        <a class="wtg-action wtg-primary" href="/tools/chinese-worksheet/"><strong>國字練習紙</strong><small>筆順、注音、田字格</small></a>
        <a class="wtg-action" href="/tools/chinese-idioms/"><strong>成語練習單</strong><small>120 則，低、中、高年級</small></a>
        <a class="wtg-action" href="/tools/math-exam/"><strong>數學考卷</strong><small>一到六年級，選單元出題</small></a>
        <a class="wtg-action" href="/resources/#english"><strong>英文練習</strong><small>單字、句型、聽寫、短文</small></a>
        <a class="wtg-action" href="/reading/library/"><strong>閱讀故事</strong><small>60 篇短文與題目</small></a>
        <!-- english-trial-home -->
      </div>
    </section>
    <section class="home-tasks" id="tools" aria-labelledby="home-tasks-title">
      <h2 id="home-tasks-title">今天想做什麼？</h2>
      <div class="home-task-grid">
        <section class="wtg-card home-task home-task-chinese" aria-labelledby="home-chinese-title">
          <h3 id="home-chinese-title">國語練習</h3>
          <ul><li><a class="wtg-text" href="/tools/chinese-worksheet/">國字練習紙</a></li>
            <li><a class="wtg-text" href="/tools/chinese-exam/">國語考卷</a></li>
            <li><a class="wtg-text" href="/tools/chinese-idioms/">成語練習單</a></li></ul>
        </section>
        <section class="wtg-card home-task home-task-math" aria-labelledby="home-math-title">
          <h3 id="home-math-title">數學練習</h3>
          <ul><li><a class="wtg-text" href="/tools/math-exam/">一到六年級數學考卷</a></li></ul>
        </section>
        <section class="wtg-card home-task home-task-english" aria-labelledby="home-english-title">
          <h3 id="home-english-title">英文練習</h3>
          <ul><li><a class="wtg-text" href="/tools/english-dictation/">英文聽寫卷</a></li>
            <li><a class="wtg-text" href="/tools/english-spelling/">英文拼字練習單</a></li>
            <li><a class="wtg-text" href="/tools/english-flashcards/">英文單字卡</a></li>
            <li><a class="wtg-text" href="/tools/english-story-exam/">英文情境短文考卷</a></li></ul>
        </section>
        <section class="wtg-card home-task home-task-reading" aria-labelledby="home-reading-title">
          <h3 id="home-reading-title">閱讀故事</h3>
          <ul><li><a class="wtg-text" href="/reading/library/">閱讀圖書館</a></li>
            <li><a class="wtg-text" href="/reading/">開始讀一篇故事</a></li></ul>
        </section>
        <section class="wtg-card home-task home-task-app" aria-labelledby="home-app-task-title">
          <h3 id="home-app-task-title">字樹花園英文學習</h3>
          <ul><li><a class="wtg-text" href="/app/">字樹花園 App 介紹</a></li></ul>
          <p>iOS App 已提供，Android／電腦版開發中。</p>
        </section>
      </div>
    </section>
    <div class="garden-illustration">
      <img src="/assets/garden-hero.webp" width="1056" height="792" alt="" fetchpriority="high" decoding="async">
    </div>
  </div>
  <section class="week-plan" aria-labelledby="week-plan-title">
    <h2 id="week-plan-title">一週練習安排</h2>
    <p>每次一張就好，照孩子的時間調整。</p>
    <ol>${[["1", "週一", "/tools/chinese-worksheet/", "國字練習紙"], ["3", "週三", "/tools/math-exam/", "數學單元考卷"], ["5", "週五", "/tools/english-dictation/", "英文單字聽寫"], ["0", "週日", "/reading/library/", "閱讀與綜合複習"]]
      .map(([day, name, href, label]) => `<li data-day="${day}"><a href="${href}"><small>${name}</small><strong>${label}</strong></a></li>`).join("")}</ol>
  </section>
  <div id="parents"><section class="week-home" id="week-home" hidden></section></div>
  <section class="home-examples" aria-labelledby="home-samples-title">
    <h2 id="home-samples-title">看看練習樣張</h2>
    <div class="home-example-grid">
      ${[
        ["worksheet", "國字練習紙", 1072],
        ["dictation", "英文聽寫卷", 1071],
        ["exam", "國語考卷", 1071],
        ["reading", "閱讀練習單", 1071],
      ].map(([asset, label, width]) => `<a class="wtg-card" href="/assets/r9-${asset}.webp" data-sample="${label}">
        <img src="/assets/r9-${asset}.webp" width="${width}" height="1516" alt="" loading="lazy" decoding="async">
        <span>${label}<small>放大樣張</small></span>
      </a>`).join("")}
    </div>
    <dialog class="home-sample-dialog" aria-labelledby="home-sample-caption">
      <div><h3 id="home-sample-caption"></h3><form method="dialog"><button class="wtg-action" autofocus>關閉</button></form></div>
      <img width="1071" height="1516" alt="">
    </dialog>
  </section>
  <section class="home-community-card wtg-card" aria-labelledby="home-community-title">
    <div><h2 id="home-community-title">追蹤字樹花園 Facebook 粉絲團</h2>
      <p>分享免費練習紙、閱讀文章與教材更新。</p></div>
    <a class="wtg-action wtg-primary" href="https://www.facebook.com/profile.php?id=61594719447092&amp;locale=zh_TW" target="_blank" rel="noopener noreferrer">前往 Facebook 粉絲團 ↗</a>
  </section>
  <section class="home-app wtg-card" id="app-download" aria-labelledby="home-app-title">
    <div><h2 id="home-app-title">字樹花園 App</h2>
      <p>在 iPhone 或 iPad 練習英文單字、聽音與拼字。每日任務會安排新字和複習，進度可在 App 內查看。</p>
      <a class="home-app-store" href="https://apps.apple.com/tw/app/id6797821317"><img src="/assets/app-store-zh-tw.svg" width="131" height="48" alt="在 App Store 下載"></a>
    </div>
    <div class="home-app-shots">
      <img src="/assets/app-iphone-garden.webp" width="459" height="998" alt="iPhone 上的字樹花園學習首頁" loading="lazy" decoding="async">
      <img src="/assets/app-iphone-spelling.webp" width="459" height="998" alt="iPhone 上的獨立拼字練習" loading="lazy" decoding="async">
    </div>
  </section>
  </main>`;
}
function home() {
  if (design === "desk") return gardenHome();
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
<img src="/assets/study-desk.webp" width="1536" height="1024" alt="桌上的紙張、鉛筆與學習用品">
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
<a class="button primary" href="/tools/chinese-worksheet/">國字練習紙 ↗</a>
<a class="button secondary" href="/tools/english-dictation/">英文聽寫卷 ↗</a>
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
<a href="/tools/chinese-worksheet/?example=wood">用「木」試做練習紙 ↗</a>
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
<a href="/tools/chinese-worksheet/">國字練習紙 <span>↗</span>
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
<a href="/tools/english-dictation/">英文單字聽寫卷 <span>↗</span>
</a>
<a href="/tools/english-spelling/">英文拼字練習單 <span>↗</span>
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
  return `<main id="main" class="wrap r7-workbench dashboard">
  <header class="r7-workbench-intro dashboard-head">
    <div><h1>我的練習桌</h1><p id="dashboard-intro">免登入即可在本裝置保存與接續練習。</p></div>
    <div class="teacher-entry-wrap"><a class="dashboard-start wtg-action wtg-primary" href="/teacher/vocabulary.html">班級詞庫與歷史考卷 <span aria-hidden="true">→</span></a><span id="teacher-entry-notice" class="teacher-entry-notice" hidden>登入家庭帳號時不能使用；登出後可開啟。</span></div>
  </header>
  <section class="dashboard-empty" hidden aria-label="開始使用練習桌"><h2>一起開始今天的練習</h2><p>還沒有練習進度也沒關係，先選一個喜歡的方式開始吧。</p><nav class="workbench-links" aria-label="快速開始"><a href="/tools/chinese-worksheet/">製作國字練習紙</a><a href="/tools/chinese-exam/">製作國語考卷</a><a href="/tools/math-exam/">製作數學考卷</a><a href="/reading/library/">逛閱讀圖書館</a></nav></section>
  <section aria-labelledby="dashboard-continue">
    <h2 id="dashboard-continue">選擇練習</h2>
    <div class="dashboard-tasks">
      <a href="/tools/chinese-worksheet/"><strong>國語</strong><span data-subject="chinese">國字練習紙</span><small>開始國語練字 →</small></a>
      <a href="/tools/math-exam/"><strong>數學</strong><span data-subject="math">數學單元考卷</span><small>開始出數學考卷 →</small></a>
      <a href="/tools/english-dictation/"><strong>英文</strong><span data-subject="english">英文單字聽寫卷</span><small>開始英文聽寫 →</small></a>
      <a href="/reading/library/"><strong>閱讀</strong><span data-subject="reading">查看保留進度</span><small>選擇文章 →</small></a>
    </div>
    <details class="dashboard-details"><summary>重練標記與閱讀進度</summary><section class="week-home" id="week-home"></section></details>
  </section>
  <section class="family-status" id="family-status" aria-live="polite"></section>
  <section id="curriculum-management" aria-labelledby="curriculum-management-title">
    <h2 id="curriculum-management-title">${editMaterials ? '自備教材管理' : '教材管理'}</h2>
    <a class="wtg-text" href="${editMaterials ? '/workbench/#curriculum-management' : '/workbench/?materials=1#curriculum-management'}">${editMaterials ? '返回教材選擇' : '管理自備教材'}</a>
    <div id="curriculum-manager"><p role="status">正在載入教材…</p></div>
  </section>
  <nav class="dashboard-resources" aria-label="準備其他練習"><a href="/resources/">瀏覽所有學習資源 →</a></nav>
  </main>`;
}
function toolPage() {
  const zh = tool === "zh";
  const title = toolNames[tool];
  const desc = {
    zh: "選一課或貼上生字，預覽後下載 PDF。",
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
<a class="${zh ? "selected" : ""}" href="/tools/chinese-worksheet/">國字練習紙</a>
<a class="${tool === "en" ? "selected" : ""}" href="/tools/english-dictation/">英文聽寫卷</a>
<a class="${tool === "spelling" ? "selected" : ""}" href="/tools/english-spelling/">英文拼字練習單</a>
<a href="/tools/chinese-exam/">國語考卷</a>
<a class="${tool === "cards" ? "selected" : ""}" href="/tools/english-flashcards/"${tool === "cards" ? ' aria-current="page"' : ""}>英文單字卡</a>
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
<p>免費、免登入即可製作列印。</p>
${!zh ? '<!-- english-trial-tool -->' : ""}
</div>
${!zh ? `<details class="other-formats" ${tool === "cards" ? "open" : ""}>
<summary>其他輸出格式</summary>
<a class="${tool === "cards" ? "selected" : ""}" href="/tools/english-flashcards/?resume=1">英文單字卡（使用已保留教材） ↗</a>
</details>` : ""}
<ol class="tool-steps" aria-label="製作流程"><li>1 教材</li><li>2 設定</li><li>3 預覽</li><li>4 ${zh ? "下載 PDF" : "列印 / PDF"}</li></ol>
<div class="workspace">
<div id="${tool}-tool"><p class="${zh ? "zh-startup" : ""}" role="status">${zh ? "正在準備國字練習紙…" : "正在準備英文練習工具…"}</p>
</div>
</div>
<div id="week-panel"></div>
<div class="next-tool">
<span>還想準備另一份練習？</span>
<a href="${cleanToolHref(nextTool)}">
${toolNames[nextTool]} ↗</a>
</div>
</div>
</div>
</main>`;
}
if (!tool || !document.title.trim()) {
  document.title = tool
    ? toolNames[tool] + "｜字樹花園"
    : isWorkbench
      ? "我的練習桌｜字樹花園"
      : "字樹花園｜國語、英文與閱讀練習";
}
document.body.className = `theme-${design}${wire ? " wireframe" : ""}`;
function updateTeacherEntryNotice() {
  const notice = document.getElementById('teacher-entry-notice');
  if (!notice) return;
  try {
    let marked = sessionStorage.getItem('edu-family-scope-v1') !== null;
    for (let i = 0; !marked && i < localStorage.length; i++) {
      const key = localStorage.key(i);
      marked = key === 'write_practice_key' || key?.startsWith('write-practice-auth:');
    }
    notice.hidden = !marked;
  } catch (_) { notice.hidden = true; }
  // Screen readers announce hidden descriptions too, so guests must not have the reference.
  const link = notice.parentElement.querySelector('a');
  if (notice.hidden) link.removeAttribute('aria-describedby'); else link.setAttribute('aria-describedby', notice.id);
}
for (const event of ['pageshow', 'storage', 'edu-family-sync-changed']) addEventListener(event, updateTeacherEntryNotice);
document.getElementById("app").innerHTML =
  (tool ? toolPage() : isWorkbench ? workbench() : home()) + (params.get("review") === "1" ? switcher : "");
updateTeacherEntryNotice();
const sampleDialog = document.querySelector(".home-sample-dialog");
if (sampleDialog?.showModal) {
  const caption = sampleDialog.querySelector("h3");
  const image = sampleDialog.querySelector("img");
  document.querySelector(".home-example-grid").addEventListener("click", (event) => {
    const sample = event.target.closest("[data-sample]");
    if (!sample || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    caption.textContent = sample.dataset.sample;
    image.alt = `${sample.dataset.sample}的完整 A4 頁面`;
    image.src = sample.href;
    sampleDialog.showModal();
  });
}
if (tool && !document.querySelector('.unified-header [aria-current="page"][href="/resources/"]')) {
  document.querySelector('.unified-header [aria-current="page"]')?.removeAttribute("aria-current");
  document.querySelector('.unified-header a[href="/resources/"]')?.setAttribute("aria-current", "page");
}
document.querySelector(".tool-sidebar .selected")?.setAttribute("aria-current", "page");
async function getAdapter(isChinese) {
  const name = isChinese ? "EduChinese" : "EduDictation";
  if (!window[name]) {
    // Only legacy query links can request a tool whose assets are absent in the route shell.
    const file = isChinese ? "/chinese" : "/dictation";
    const loadEl = element => new Promise((resolve, reject) => {
      element.onload = resolve;
      element.onerror = reject;
      document.head.append(element);
    });
    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = file + ".css";
    const loads = [loadEl(stylesheet)];
    if (!isChinese && !window.EnglishWordPacks) {
      const packsScript = document.createElement("script");
      packsScript.src = "/english-word-packs.js";
      await loadEl(packsScript);
    }
    if (!isChinese && !window.EnglishSentencePacks) {
      const sentenceScript = document.createElement("script");
      sentenceScript.src = "/english-sentence-packs.js";
      await loadEl(sentenceScript);
    }
    const script = document.createElement("script");
    script.src = file + ".js";
    loads.push(loadEl(script));
    await Promise.all(loads);
  }
  return window[name];
}

async function mountTool() {
  const host = document.getElementById(tool + "-tool");
  const [adapter, lessonSession, privateSurface] = await Promise.all([
    getAdapter(tool === "zh"),
    tool === "zh" ? import('/lesson-session.js') : null,
    tool === "zh" ? import('/private-surface.js').catch(() => null) : null,
  ]).catch(() => []);
  if (adapter && typeof adapter.mount === "function") {
    const instance = adapter.mount(host, {mode: tool === "spelling" ? "spelling" : tool === "cards" ? "cards" : "dictation",
      lessonSession, createPrivateSurface:privateSurface?.createPrivateSurface});
    const weekPanel = document.getElementById("week-panel");
    host.querySelector(tool === "zh" ? ".zh-editor" : ".dictation-editor").appendChild(weekPanel);
    window.EduWeek?.mount(weekPanel, tool === "zh" ? "zh" : "en", instance, host);
    labelWorkspaceSections(host, tool === "zh");
    setupPreviewZoom(host, tool === "zh");
    if (tool !== "cards") setupWorkspaceNavigation(host, tool === "zh");
    if (tool === "zh" && params.get("from") === "curriculum") {
      try {
        const key = "edu-zh-curriculum-draft";
        const text = sessionStorage.getItem(key);
        if (text && /^\p{Script=Han}+$/u.test(text)) {
          const input = host.querySelector("#zh-input");
          instance.setInitialText(text);
          sessionStorage.removeItem(key);
          input.focus();
        }
      } catch { /* The ordinary editor remains available. */ }
    }
    if (tool === "zh" && params.get("example") === "wood") {
      const input = host.querySelector("#zh-input");
      if (!input.value.trim()) {
        instance.setInitialText("木");
      }
      input.focus();
    }
  }
  else
    host.innerHTML = `<p class="adapter-missing" role="status">練習工具暫時無法開啟。${tool === "zh" ? '請重新整理後再試。<a class="wtg-text" href="/zh-worksheet/index.html?local=1">開啟國字練習工具 ↗</a>' : "請重新整理，或到學習資源選擇其他練習。"}
</p>`;
}

// The plan is drawn by this file, so its marker loads after it.
if (document.querySelector(".week-plan")) document.head.append(Object.assign(document.createElement("script"), {src: "/week-plan.js"}));
if (tool) mountTool();
else window.EduWeek?.home(document.getElementById("week-home"), {workbench: isWorkbench, hideBackup: isWorkbench});

function labelWorkspaceSections(host, isChinese) {
  const add = (target, text) => {
    if (!target) return;
    const heading = document.createElement("h2");
    heading.className = "workspace-section-label";
    heading.textContent = text;
    target.before(heading);
  };
  add(host.querySelector(isChinese ? 'label[for="zh-input"]' : 'label[for="dictation-input"]'), "1 教材");
  add(host.querySelector(isChinese ? ".zh-readings" : ".dictation-actions"), "2 設定");
  add(host.querySelector(isChinese ? ".zh-preview-head" : ".dictation-toolbar"), isChinese ? "3 預覽" : "3 預覽與列印");
}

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
  (isChinese ? generate.closest(".zh-actions") : generate).insertAdjacentElement("afterend", toPreview);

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
    if (isChinese) toEditor.hidden = !ready;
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

if (isWorkbench) {
  window.mountFamilyControls(document.getElementById("family-status"), {dashboard:true});
  (async () => {
    const manager = document.getElementById('curriculum-manager');
    try {
      if (!window.EduWeek?.readScope) throw new Error('Week scope unavailable');
      if (window.EduFamilyLearning?.ready) await window.EduFamilyLearning.ready;
      const [{mountLessonPicker}, {sendLessonToTool}] = await Promise.all([import('/lesson-picker.js'), import('/lesson-transfer.js')]);
      mountLessonPicker(manager, {management: true, editMaterials, async onApply(text, selection) {
        const result = await sendLessonToTool(selection, selection.target, selection.current);
        return result.ok;
      }});
    } catch { manager.textContent = '教材管理無法載入，請重新整理後再試。'; }
  })();
  const details = document.querySelector(".dashboard-details");
  const empty = document.querySelector(".dashboard-empty");
  let currentScope;
  let userAdjusted = false;
  details.querySelector("summary").addEventListener("click", () => { userAdjusted = true; });
  const tasks = [
    ["chinese", "/tools/chinese-worksheet/", "國語練字"],
    ["english", "/tools/english-dictation/", "英文聽寫"],
  ].map(([key, href, label]) => ({key, href, label, link: document.querySelector(".dashboard-tasks [data-subject=" + key + "]").closest("a")}));
  const updateTaskLinks = (counts) => {
    for (const {key, href, label, link} of tasks) {
      const resume = counts?.[key] > 0;
      link.setAttribute("href", href + (resume ? "?resume=1" : ""));
      link.querySelector("small").textContent = (resume ? "接續" : "開始") + label + " →";
    }
  };
  const updateContinuation = () => {
    const family = window.EduFamilySync?.getState();
    const bridge = window.EduFamilyLearning;
    if (bridge?.loadPending || bridge?.loadFailed ||
        (family?.configured && (family.phase === "loading" || family.phase === "syncing" || family.pending))) {
      empty.hidden = true;
      updateTaskLinks();
      return;
    }
    const scope = family?.authenticated
      ? (family.enabled ? `child:${family.activeChild}` : "account-local")
      : "guest";
    if (scope !== currentScope) {
      currentScope = scope;
      userAdjusted = false;
      details.open = false;
      empty.hidden = true;
    }
    try {
      const saved = family?.authenticated && family.enabled
        ? family.counts
        : window.EduWeek?.dashboardSummary();
      updateTaskLinks(saved);
      if (!saved) {
        empty.hidden = true;
        return;
      }
      const counts = [saved.chinese, saved.english, saved.reading, saved.review];
      const hasProgress = counts.some(value => Number.isInteger(value) && value > 0);
      empty.hidden = hasProgress || counts.some(value => !Number.isInteger(value));
      if (!userAdjusted) details.open = hasProgress;
    } catch (_) {
      empty.hidden = true;
      updateTaskLinks();
    }
  };
  new MutationObserver(updateContinuation).observe(document.getElementById("week-home"), {childList:true, subtree:true});
  for (const name of ["edu-family-sync-changed", "edu-week-changed", "edu-reading-changed"]) {
    window.addEventListener(name, updateContinuation);
  }
  updateContinuation();
}
}
function mountFamilyControls(host, options = {}) {
  if (!host) return;
  const review = document.createElement("div");
  review.className = "family-review";
  host.after(review);
  let openSettings = false;
  const node = (tag, text, className) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (className) el.className = className;
    return el;
  };
  const report = (text) => {
    let target = options.account ? document.getElementById("account-status") : host.querySelector("[data-family-message]");
    if (target) target.textContent = text;
  };
  const download = (blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "孩子家庭備份.json";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const action = (label, fn, disabled = false) => {
    const b = node("button", label);
    b.type = "button";
    b.disabled = disabled;
    b.onclick = async () => {
      b.disabled = true;
      try {
        await fn();
      } catch (e) {
        report(e.message || "操作未完成，請再試一次。");
      } finally {
        b.disabled = false;
      }
    };
    return b;
  };
  async function askSignOut(api, reviewOnly = false) {
    const result = await api.previewSignOut();
    review.replaceChildren();
    if (!result.pending.length) {
      if (!reviewOnly) {
        await api.signOut();
        return;
      }
      review.append(
        node("p", "目前沒有待同步的資料。"),
        action("確認登出", async () => {
          await api.signOut();
          review.replaceChildren();
        }),
        action("取消登出", async () => review.replaceChildren()),
      );
      return;
    }
    review.append(
      node("h3", "登出前確認"),
      node(
        "p",
        "以下資料尚未同步。練習桌資料可逐一下載備份。老師詞庫與批改資料請回對應頁面核對或同步。",
      ),
    );
    for (const child of result.pending) {
      const row = node("div", "", "family-pending");
      row.append(node("span", child.label));
      if (child.teacher) {
        review.append(row);
        continue;
      }
      row.append(
        action(
          "下載此孩子備份",
          async () => {
            await api.selectChild(child.handle);
            const current = api.getState();
            if (!current.canExport)
              throw Error("無法取得此孩子的備份，請先檢查同步狀態。");
            download(await api.exportChildBackup());
            await askSignOut(api, true);
          },
          !child.canSelect,
        ),
      );
      review.append(row);
    }
    const cancel = action("取消登出", async () => review.replaceChildren());
    const discard = action("確認捨棄待同步資料並登出", async () => {
      await api.signOut({ discardPending: true });
      review.replaceChildren();
    });
    review.append(cancel, discard);
    review.scrollIntoView({ block: "nearest" });
  }
  function render() {
    const api = window.EduFamilySync,
      state = api?.getState();
    host.replaceChildren();
    const intro = document.getElementById(
      options.account ? "account-intro" : "dashboard-intro",
    );
    const status = document.getElementById("account-status");
    if (intro) intro.hidden = !!state?.authenticated;
    const bridge = window.EduFamilyLearning;
    if (bridge?.loadPending || bridge?.loadFailed) {
      const message = bridge.loadFailed
        ? "家庭帳號載入失敗，請重新整理後再試。"
        : "登入確認較久，仍在連線。";
      if (status) status.textContent = message;
      else host.append(node("p", message));
      host.append(action("重新整理", () => location.reload()));
      for (const el of document.querySelectorAll("[data-subject]")) el.textContent = "資料尚未讀取";
      return;
    }
    if (status)
      status.textContent = state?.configured
        ? state.message ||
          (state.authenticated
            ? "已登入。"
            : "目前以訪客身分使用；可選擇登入。")
        : "目前以訪客身分使用。Google 帳號功能在此版本尚未開放。";
    if (options.dashboard) {
      let counts;
      try {
        counts = state?.authenticated
          ? state.enabled
            ? state.counts
            : null
          : window.EduWeek?.dashboardSummary();
      } catch (_) {}
      for (const key of ["chinese", "english", "reading"]) {
        const el = document.querySelector(`[data-subject="${key}"]`);
        if (!el) continue;
        const val = counts?.[key];
        el.textContent = Number.isInteger(val)
          ? val
            ? `已保留 ${val} ${key === "reading" ? "篇進度" : key === "chinese" ? "個字" : "個單字"}`
            : "尚未保留"
          : "資料尚未讀取";
      }
    }
    if (!state?.configured) return;
    const msg = node(
      "p",
      state.message ||
        (state.authenticated ? "已登入。" : "訪客模式，可選擇登入。"),
    );
    msg.dataset.familyMessage = "";
    msg.setAttribute("role", "status");
    if (!status) host.append(msg);
    if (!state.authenticated) {
      host.append(node("p", "登入後選擇孩子並確認啟用同步，才會讀取該孩子的雲端資料；所選孩子保留的自編教材與閱讀進度會同步到雲端。訪客資料不會自動帶入，課次來源不匯入。"));
      host.append(
        action("使用 Google 帳號登入", () => {
          for (const key of ["edu-lesson-return-v1", "edu-lesson-draft-v1-worksheet", "edu-lesson-draft-v1-exam", "edu-worksheet-settings-v1"]) {
            try {
              const record = JSON.parse(sessionStorage.getItem(key));
              if (record?.scope === null) sessionStorage.removeItem(key);
            } catch { /* Storage can be unavailable. */ }
          }
          return api.signIn();
        }, state.pending),
      );
      return;
    }
    const selector = node("label", "選擇孩子 ");
    const select = document.createElement("select");
    const prompt = node("option", "請選擇");
    prompt.value = "";
    select.append(prompt);
    for (const child of state.children || []) {
      const o = node("option", child.label);
      o.value = child.handle;
      select.append(o);
    }
    select.value = state.activeChild || "";
    select.disabled = !!state.pending;
    select.onchange = async () => {
      try {
        if (select.value) await api.selectChild(select.value);
      } catch (e) {
        report(e.message || "無法選擇孩子。");
      }
    };
    selector.append(select);
    host.append(selector);
    if (state.canAddChild)
      host.append(action("新增孩子", () => api.addChild(), state.pending));
    if (state.activeChild && state.enabled && state.counts)
      host.append(
        node(
          "p",
          `已保留：國語 ${state.counts.chinese} 字、英文 ${state.counts.english} 個單字、閱讀 ${state.counts.reading} 篇；待重練標記 ${state.counts.review} 項。`,
        ),
      );
    if (["conflict", "error", "offline"].includes(state.phase)) {
      const issue = node("div", "", "family-issue");
      issue.append(
        node(
          "strong",
          state.phase === "conflict"
            ? "資料有衝突"
            : state.phase === "offline"
              ? "目前離線"
              : "同步遇到問題",
        ),
      );
      if (state.enabled)
        issue.append(action("同步／重試", () => api.sync(), state.pending));
      if (state.phase === "conflict") {
        issue.append(
          action(
            "保留本機資料",
            () => {
              if (confirm("確定以本機資料處理衝突？"))
                return api.resolve("keep-local");
            },
            state.pending,
          ),
        );
        issue.append(
          action(
            "使用雲端資料",
            () => {
              if (confirm("確定使用雲端資料處理衝突？"))
                return api.resolve("use-cloud");
            },
            state.pending,
          ),
        );
      }
      host.append(issue);
    }
    const settings = node("details");
    settings.className = "family-settings";
    settings.open = openSettings;
    settings.ontoggle = () => {
      openSettings = settings.open;
    };
    settings.append(node("summary", "同步、備份與帳號設定"));
    const controls = node("div", "", "family-actions");
    settings.append(controls);
    if (state.canLink && !state.googleLinked)
      controls.append(
        action("連結 Google 帳號", () => api.linkGoogle(), state.pending),
      );
    if (state.canEnable && !state.enabled) {
      controls.append(node("p", "選擇孩子並確認啟用後，會讀取該孩子的雲端資料；所選孩子保留的自編教材與閱讀進度會同步到雲端。訪客資料不會自動帶入，課次來源不匯入。"));
      controls.append(
        action(
          "啟用同步",
          () => {
            if (
              confirm(
                state.children?.length
                  ? "確定為選定孩子啟用同步？"
                  : "確定建立主要孩子並啟用同步？",
              )
            )
              return api.enable(state.activeChild || undefined);
          },
          state.pending ||
            (Boolean(state.children?.length) && !state.activeChild),
        ),
      );
    }
    if (state.canCopyGuest)
      controls.append(
        action(
          "檢查並帶入訪客資料",
          async () => {
            const p = await api.previewGuestCopy();
            if (
              confirm(
                `可帶入國語 ${p.chinese}、英文 ${p.english}、閱讀 ${p.reading}；略過 ${p.skipped}。確認帶入？`,
              )
            )
              await api.copyGuest();
          },
          state.pending,
        ),
      );
    if (state.enabled) {
      if (!["conflict", "error", "offline"].includes(state.phase))
        controls.append(action("同步／重試", () => api.sync(), state.pending));
      controls.append(
        action(
          "下載此孩子備份",
          async () => download(await api.exportChildBackup()),
          !state.canExport,
        ),
      );
      const field = node("label", "選擇此孩子的備份檔 ");
      const file = document.createElement("input");
      file.type = "file";
      file.accept = ".json,application/json";
      file.disabled = !state.canRestore;
      field.append(file);
      controls.append(field);
      const preview = node("div", "", "family-restore");
      settings.append(preview);
      let version;
      let archive;
      async function showPreview(selected) {
        const result = await api.previewChildRestore(archive, selected);
        version = result.selectedVersion;
        preview.replaceChildren();
        const names = {
          confirmed: "已確認",
          pending: "待同步",
          conflict: "衝突",
        };
        const label = node("label", "備份版本 "),
          versions = document.createElement("select");
        for (const v of result.versions) {
          const opt = node("option", names[v] || v);
          opt.value = v;
          versions.append(opt);
        }
        versions.value = version;
        versions.onchange = async () => {
          try {
            await showPreview(versions.value);
          } catch (e) {
            preview.textContent = e.message;
          }
        };
        label.append(versions);
        preview.append(label);
        const c = result.counts,
          skipped = result.conflicts;
        preview.append(
          node(
            "p",
            `可補入：國語 ${c.chinese}、英文 ${c.english}、閱讀 ${c.reading}、課次設定 ${c.preference}；已有內容略過：國語 ${skipped.chinese}、英文 ${skipped.english}、閱讀 ${skipped.reading}、課次設定 ${skipped.preference}。`,
          ),
        );
        preview.append(
          action(
            "確認只補入空缺",
            async () => {
              await api.restoreChildBackup();
              preview.replaceChildren(
                node("p", "已處理備份，原有資料未被覆蓋。"),
              );
            },
            !result.hasChanges,
          ),
          action("取消還原", async () => {
            archive = null;
            file.value = "";
            preview.replaceChildren();
          }),
        );
      }
      file.onchange = async () => {
        archive = file.files[0];
        if (!archive) {
          preview.replaceChildren();
          return;
        }
        try {
          await showPreview();
        } catch (e) {
          preview.textContent = e.message || "無法預覽備份。";
        }
      };
      controls.append(
        action(
          "停用同步",
          () => {
            if (confirm("確定停用同步？")) return api.disable();
          },
          state.pending,
        ),
      );
    }
    if (state.canViewLegacy) {
      controls.append(action("查看原國語教材", () => api.previewLegacyBackup(), state.legacyLoading));
      if (state.legacyLoading)
        settings.append(node("p", "正在讀取原國語教材…"));
      if (state.legacyEmpty)
        settings.append(node("p", "這個帳號尚無原國語雲端備份。"));
      if (state.legacyCounts) {
        const {books, words, exams, progress, writing} = state.legacyCounts;
        const details = node("div", "", "family-restore");
        details.append(
          node("p", `原國語備份有 ${books} 本班級詞庫、${words} 個詞、${exams} 份考卷、${progress} 筆教學進度及 ${writing} 筆習寫紀錄。`),
          node("p", "檔案含原帳號的教材與紀錄，請自行保管。"),
          action("下載原國語備份", () => api.downloadLegacyBackup()),
        );
        settings.append(details);
      }
    }
    controls.append(action("登出", () => askSignOut(api), state.pending));
    host.append(settings);
  }
  render();
  window.addEventListener("edu-family-sync-changed", render);
  window.addEventListener("edu-week-changed", render);
  window.addEventListener("edu-reading-changed", render);
}
