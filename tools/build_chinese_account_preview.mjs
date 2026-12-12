import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildCloudConfigSource } from "../edu-hub/chinese-account/vendor/build-pages-config.mjs";

const source = fileURLToPath(new URL("../edu-hub/chinese-account/", import.meta.url));

export function buildPreview(hub, env) {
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
  const project = config ? new URL(env.SUPABASE_URL.trim()).origin : "";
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
  if (existsSync(landing)) {
    const guest = readFileSync(landing, "utf8");
    if (!guest.includes("<!-- restricted-sync -->")) throw new Error("Guest account landing is missing the restricted preview marker");
    writeFileSync(landing, guest.replace(/(?:<p><a href="\/account\/sync\.html">開啟私人帳號預覽<\/a><\/p>)?<!-- restricted-sync -->/, '<p><a href="/account/sync.html">開啟私人帳號預覽</a></p><!-- restricted-sync -->'));
  }
  writeFileSync(join(target, "sync.html"), html);
  writeFileSync(join(target, "account.js"), read("account.mjs"));
  writeFileSync(join(target, "googleAuth.js"), read("vendor/googleAuth.mjs"));
  writeFileSync(join(target, "cloudConfig.js"), config ?? read("vendor/cloudConfig.mjs"));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 3) {
    console.error("Usage: node tools/build_chinese_account_preview.mjs <local hub build>");
    process.exitCode = 2;
  } else {
    try {
      buildPreview(resolve(process.argv[2]), process.env);
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}
