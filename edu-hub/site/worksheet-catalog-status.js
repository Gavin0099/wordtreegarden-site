(() => {
  if (window.worksheetStrokeCatalogReady?.()) return;

  const generate = document.getElementById("generateBtn");
  const notice = document.createElement("p");
  notice.setAttribute("role", "alert");
  notice.textContent = "國字筆順資料載入不完整，請重新載入這個工具。";
  generate.disabled = true;
  generate.after(notice);
})();
