import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildCloudConfigSource } from "../edu-hub/chinese-account/vendor/build-pages-config.mjs";

const source = fileURLToPath(new URL("../edu-hub/chinese-account/", import.meta.url));
const originalProject = "https://ejsjuyrpoqybpombxwsx.supabase.co";

function wireFamilyPreview(hub, target, read, project, production) {
  const scopes = [
    "index.html", "workbench/index.html", "account/index.html", "resources/index.html",
    "tools/chinese-worksheet/index.html", "tools/chinese-exam/index.html", "tools/chinese-curriculum/index.html",
    "tools/english-dictation/index.html", "tools/english-spelling/index.html",
    "tools/english-flashcards/index.html",
    "teacher/vocabulary.html", "teacher/exam.html", "teacher/review.html",
  ];
  const reading = join(hub, "reading");
  for (const route of ["index.html", ...readdirSync(reading, {withFileTypes:true})
    .filter(entry => entry.isDirectory()).map(entry => entry.name + "/index.html")]) {
    scopes.push("reading/" + route);
  }
  for (const name of scopes) {
    const path = join(hub, name);
    if (!existsSync(path)) continue;
    let html = readFileSync(path, "utf8");
    // These pages present reading counts, guest transfer and restore controls.
    // Reading pages already load their own helpers; teachers have no family bridge.
    const helpers = (["account/index.html", "workbench/index.html"].includes(name) ? ["reading-lessons.js", "reading-progress.js"] : [])
      .filter(file => !html.includes(`src="/${file}"`))
      .map(file => `<script defer src="/${file}"></script>`).join("");
    const deferredBootstrap = ["index.html", "reading/library/index.html", "tools/chinese-exam/index.html"].includes(name);
    const bootstrap = name.startsWith("teacher/") ? "" : `<script${deferredBootstrap ? " defer" : ""} src="/account/family-bootstrap.js"></script>`;
    const hashes = Array.from(html.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/gi))
      .map(match => match[1]).filter(Boolean)
      .map(script => "'sha256-" + createHash("sha256").update(script.replaceAll("\r\n","\n")).digest("base64") + "'");
    const privateRoute = name === "account/index.html" || name === "workbench/index.html" || name.startsWith("teacher/");
    // LAUNCH-L02: keep the GA4 hosts the hub build allowed, on public pages that load /ga4.js only.
    const ga4 = !privateRoute && html.includes('src="/ga4.js"');
    const ga4Hits = ga4 ? " https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com" : "";
    const scriptPolicy = ["'self'", ...(project ? ["https://cdn.jsdelivr.net"] : []), ...(ga4 ? ["https://*.googletagmanager.com"] : []), ...hashes].join(" ");
    const policy = `default-src 'self'; script-src ${scriptPolicy}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:${ga4Hits}; font-src 'self' data:; connect-src 'self' blob:${project ? " " + project : ""}${ga4Hits}; frame-src 'self' blob:; object-src 'none'; form-action 'none'; base-uri 'none'`;
    html = (production && !privateRoute ? html : html.replace(/<meta name="robots"[^>]*>/ig, ""))
      .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/ig, "")
      .replace(/<head>/i, `<head>${!production || privateRoute ? '<meta name="robots" content="noindex, nofollow, noarchive">' : ""}<meta http-equiv="Content-Security-Policy" content="${policy}">` + bootstrap + helpers);
    writeFileSync(path, html);
    if (name === "account/index.html") {
      writeFileSync(join(target, "sync.html"), html.replace(/<link rel="canonical"[^>]*>/ig, ""));
    }
  }
  const fallback = join(hub, "zh-worksheet/index.html");
  if (existsSync(fallback)) {
    const html = readFileSync(fallback, "utf8");
    writeFileSync(fallback, html.replace("</body>",
      '<p class="unified-footer" id="hub-account-return"><a href="/account/" target="_top">字樹學習園地帳號</a></p>\n</body>'));
  }
  writeFileSync(join(target, "family-bootstrap.js"), read("family-bootstrap.js").toString("utf8").replaceAll("\r\n", "\n"));
  // This fixed, data-free guard is the only account asset eligible for offline use.
  const workerPath = join(hub, "sw.js");
  let worker = readFileSync(workerPath, "utf8");
  for (const declaration of ["const PUBLIC = ", "const allowed = new Set("]) {
    const start = worker.indexOf(declaration) + declaration.length;
    const end = worker.indexOf("]", start) + 1;
    if (start < declaration.length || end === 0) throw new Error("Unexpected service worker format");
    const paths = JSON.parse(worker.slice(start, end));
    if (paths.includes("/account/family-bootstrap.js")) throw new Error("Duplicate family guard");
    paths.push("/account/family-bootstrap.js");
    worker = worker.slice(0, start) + JSON.stringify(paths) + worker.slice(end);
  }
  const revision = createHash("sha256").update(worker).update(readFileSync(join(target, "family-bootstrap.js")))
    .update(scopes.filter(name => existsSync(join(hub, name))).map(name => readFileSync(join(hub, name))).join(""))
    .digest("hex").slice(0, 16);
  worker = worker.replace(/wtg-public-[0-9a-f]{16}/, "wtg-public-" + revision);
  writeFileSync(workerPath, worker);
  writeFileSync(join(target, "family-sync.js"), read("family-sync.mjs").toString("utf8").replaceAll("\r\n", "\n"));
  writeFileSync(join(target, "indexedDbQueueStorage.js"), read("vendor/indexedDbQueueStorage.mjs").toString("utf8").replaceAll("\r\n", "\n"));
  const backupFormat = read("vendor/backupData.mjs").toString("utf8").replaceAll("\r\n", "\n")
    .replace(/from '\.\/([a-zA-Z]+)\.mjs'/g, "from '/zh-worksheet/$1.js'");
  writeFileSync(join(target, "legacy-backup-format.js"), backupFormat);
  if (!production) writeFileSync(join(hub, "robots.txt"), "User-agent: *\nDisallow: /\n");
}

export function buildPreview(hub, env, {familySync = false, production = false} = {}) {
  const read = name => readFileSync(join(source, name));
  const manifest = JSON.parse(read("sources.json"));
  for (const [name, file] of Object.entries(manifest.files)) {
    const bytes = read("vendor/" + name);
    const hash = data => createHash("sha256").update(data).digest("hex");
    if (hash(bytes) !== file.sha256 && hash(bytes.toString("utf8").replaceAll("\r\n", "\n")) !== file.sha256) {
      throw new Error(`Account preview source differs from its pinned copy: ${name}`);
    }
  }

  // Only the upstream publishable-key configuration is accepted in browser builds.
  const config = buildCloudConfigSource(env);
  if (production && !config) throw new Error("Production family sync requires the publishable configuration.");
  const project = config ? new URL(env.SUPABASE_URL.trim()).origin : "";
  if (familySync && project && project !== originalProject) {
    throw new Error("The family sync preview only accepts the existing Chinese learning project.");
  }
  const script = project ? " https://cdn.jsdelivr.net" : "";
  const connect = project ? " " + project : "";
  const policy = `default-src 'self'; script-src 'self'${script}; connect-src 'self'${connect}; style-src 'self'; object-src 'none'; form-action 'none'; base-uri 'none'`;
  const html = read("sync.html").toString("utf8").replace(
    "<!-- account-preview-policy -->",
    `<meta http-equiv="Content-Security-Policy" content="${policy}">`
  );

  const target = join(hub, "account");
  mkdirSync(target, { recursive: true });
  const landing = join(target, "index.html");
  if (existsSync(landing) && !familySync) {
    const guest = readFileSync(landing, "utf8");
    if (!guest.includes("<!-- restricted-sync -->")) throw new Error("Guest account landing is missing the restricted preview marker");
    writeFileSync(landing, guest.replace(/(?:<p><a href="\/account\/sync\.html">開啟私人帳號預覽<\/a><\/p>)?<!-- restricted-sync -->/, '<p><a href="/account/sync.html">開啟私人帳號預覽</a></p><!-- restricted-sync -->'));
  }
  writeFileSync(join(target, "sync.html"), html);
  if (!familySync) writeFileSync(join(target, "account.js"), read("account.mjs"));
  writeFileSync(join(target, "googleAuth.js"), read("vendor/googleAuth.mjs").toString("utf8").replaceAll("\r\n", "\n"));
  writeFileSync(join(target, "cloudConfig.js"), config ?? read("vendor/cloudConfig.mjs"));
  if (familySync) wireFamilyPreview(hub, target, read, project, production);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 3 && !(process.argv.length === 4 && ["--family-sync", "--family-production"].includes(process.argv[3]))) {
    console.error("Usage: node tools/build_chinese_account_preview.mjs <local hub build> [--family-sync|--family-production]");
    process.exitCode = 2;
  } else {
    try {
      buildPreview(resolve(process.argv[2]), process.env, {familySync:["--family-sync", "--family-production"].includes(process.argv[3]), production:process.argv[3] === "--family-production"});
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}
