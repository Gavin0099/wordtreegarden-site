import { deploymentCloud } from "./cloudConfig.js";
import { finishGoogleFlow, googleIdentity, readGoogleCallback, startGoogleFlow, takeGoogleFlow } from "./googleAuth.js";
import { createIndexedDbQueueStorage } from "./indexedDbQueueStorage.js";

const SDK = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/+esm";
const changeEvent = "edu-family-sync-changed";
const format = "wordtreegarden-web-family";
const project = deploymentCloud.url;
const storageKey = "write-practice-auth:" + project;
const pendingChildKey = "edu-family-child-request-v1";
const revokingKey = "edu-family-signout-v1";
const queueName = "edu-family-learning-v1";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const blank = () => ({ format, version: 1, subjects: {zh:null, en:null}, reading: {} });
const emptyCloud = () => ({ revision:0, snapshot:blank() });
const isRevision = n => Number.isSafeInteger(n) && n >= 0;
const callbackPage = () => new URL("/account/sync.html", location.origin);
const connectionError = () => Error("目前無法連線，請稍後再試。");
const storeError = () => Error("無法確認目前孩子的教材，請到帳號頁重新開啟同步。");
const canStore = () => typeof navigator.locks?.request === "function" && typeof indexedDB?.open === "function";
const parseGuest = key => localStorage.getItem(key);

function decodeToken(session) {
  try {
    const part = session?.access_token?.split(".")[1]?.replaceAll("-", "+").replaceAll("_", "/");
    const token = JSON.parse(atob(part));
    return token.sub === session.user.id && uuid.test(token.sub) && uuid.test(token.session_id) &&
      Number.isSafeInteger(token.exp) && Date.now() < token.exp * 1000
      ? {owner:token.sub, session:token.session_id, expires:token.exp} : null;
  } catch {
    return null;
  }
}
function localIdentity(includeRevoking = false) {
  try {
    const identity = decodeToken(JSON.parse(localStorage.getItem(storageKey)));
    return identity && (includeRevoking || localStorage.getItem(revokingKey) !== identity.session) ? identity : null;
  } catch { return null; }
}
function accountStorage(mode, operation) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(queueName, 1);
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore("queue");
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      blocked = true;
      reject(Error("瀏覽器的同步儲存區目前鎖定。"));
    };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) { db.close(); return; }
      const tx = db.transaction("queue", mode);
      const action = operation(tx.objectStore("queue"));
      tx.oncomplete = () => { db.close(); resolve(action?.result); };
      tx.onabort = tx.onerror = () => { db.close(); reject(tx.error); };
    };
  });
}
const storedKeys = () => accountStorage("readonly", store => store.getAllKeys());
const eraseKeys = keys => keys.length && accountStorage("readwrite", store => {
  for (const key of keys) store.delete(key);
});
function sameAuth(left, right) {
  return left && right && left.owner === right.owner && left.session === right.session;
}
const ownerPrefix = identity => [project,identity.owner,""].join("/");
const ownerLock = identity => "edu-family-owner:" + ownerPrefix(identity);
const outboxKey = scope => ownerPrefix(scope) + [scope.family, scope.child].join("/");
async function backupScope(scope) {
  const bytes = new TextEncoder().encode("wordtreegarden-child-backup-v1:" + outboxKey(scope));
  const hashed = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hashed), byte => byte.toString(16).padStart(2,"0")).join("");
}
const counts = data => ({
  chinese:data.subjects.zh?.recipe.readings.length ?? 0,
  english:data.subjects.en?.recipe.materials.length ?? 0,
  reading:Object.keys(data.reading).length,
  review:(data.subjects.zh?.review?.length ?? 0) + (data.subjects.en?.review?.length ?? 0),
});

function validatePreference(preference) {
  const {publisher,year,grade,semester,lesson} = preference ?? {};
  const inRange = (number, low, high) => Number.isInteger(number) && number >= low && number <= high;
  if (!["kang-xuan","nan-yi","han-lin"].includes(publisher) || !inRange(year,1,999) ||
      !inRange(grade,1,6) || !inRange(semester,1,2) || !(lesson === null || inRange(lesson,1,99))) throw storeError();
  return {publisher,year,grade,semester,lesson};
}

function validateSnapshot(snapshot) {
  if (!snapshot || snapshot.format !== format || snapshot.version !== 1 ||
      !snapshot.subjects || !Object.hasOwn(snapshot.subjects, "zh") || !Object.hasOwn(snapshot.subjects, "en") ||
      !snapshot.reading || Array.isArray(snapshot.reading)) throw storeError();
  for (const item of [snapshot.subjects.zh, snapshot.subjects.en]) {
    if (item !== null && item?.source !== "personal-input") throw storeError();
  }
  for (const [slug, item] of Object.entries(snapshot.reading)) {
    if (item?.source !== "original-reading" || !ReadingProgress.lessonFor(slug)) throw storeError();
    // Content IDs which changed are retained for restore/history. ReadingProgress
    // validates the installed version again when an individual story is opened.
  }
  if (Object.hasOwn(snapshot, "curriculumPreference")) validatePreference(snapshot.curriculumPreference);
  return snapshot;
}

export async function initialize(bridge) {
  const configured = Boolean(project && deploymentCloud.key);
  const queue = canStore() && createIndexedDbQueueStorage({indexedDB, dbName:queueName});
  // Only the preview has this module. No IDs or stored material leave through the dashboard API.
  const bus = typeof BroadcastChannel === "function" ? new BroadcastChannel("edu-family-learning-v1") : null;
  let client, user, verified, family, record, busy, message, forcedSignout;
  let phase = configured ? "loading" : "disabled";
  let children = [];
  let preferred = null;
  let cloudCaughtUp = false;
  let started = false;
  let providerVerified = false;
  let connecting;
  let syncPromise;
  let guestCopy;
  let restoreDraft;
  let signOutReview;
  let legacyEpoch = 0;
  let legacyRequest;
  let legacyView;
  let legacySignOut = false;
  let networkErrors = 0;
  let generation = 0;
  const selected = bridge.selection;
  const account = location.pathname.startsWith("/account/");
  const arrival = new URL(location.href);
  let callback = arrival.pathname === callbackPage().pathname ? readGoogleCallback(arrival) : null;
  if (callback) history.replaceState(null, "", arrival.pathname);
  const emit = () => {
    window.dispatchEvent(new Event(changeEvent));
    window.dispatchEvent(new Event("edu-week-changed"));
    window.dispatchEvent(new Event("edu-reading-changed"));
  };
  const report = (next, note = "") => {
    phase = next;
    message = note;
    emit();
  };
  const enabled = () => Boolean(selected());
  // An absent session is different from an expired session, which may refresh.
  const freshGuest = () => !client && !callback && !enabled() && localStorage.getItem(storageKey) === null;
  const picked = () => selected()?.child ?? preferred;
  const usable = () => {
    const scope = selected();
    if (!scope || !queue || !scope.allowed || !uuid.test(scope.family) || !uuid.test(scope.child) ||
        !sameAuth(scope, verified) || !sameAuth(scope, localIdentity())) throw storeError();
    return scope;
  };
  const current = () => record?.draft?.snapshot ?? record?.cloud?.snapshot ?? blank();
  function legacyBinding() {
    const identity = localIdentity();
    const child = picked();
    if (!client || !providerVerified || !navigator.onLine || !user || !family || busy || legacySignOut ||
        !sameAuth(verified, identity) || !children.some(value => value.id === child && value.primary)) return null;
    return {owner:identity.owner,session:identity.session,family,child,epoch:legacyEpoch};
  }
  const sameLegacy = scope => {
    const currentScope = legacyBinding();
    return sameAuth(scope, currentScope) && scope.family === currentScope.family &&
      scope.child === currentScope.child && scope.epoch === currentScope.epoch;
  };
  function clearLegacy() {
    legacyEpoch++;
    legacyRequest = null;
    legacyView = null;
  }
  const meta = () => ({
    configured,
    authenticated: Boolean(user && sameAuth(verified, localIdentity())),
    googleLinked:googleIdentity(user),
    canLink:Boolean(user && deploymentCloud.allowGoogleLink && !googleIdentity(user)),
    enabled:enabled(),
    phase:record?.conflict && !["loading","disabled","unavailable"].includes(phase) ? "conflict" : phase,
    message, revision:record?.cloud?.revision ?? record?.draft?.base ?? 0,
    pending:Boolean(busy || phase === "loading" || phase === "syncing"),
    queued:Boolean(record?.draft),
    children:children.map(({id,primary}) => ({handle:id,label:primary ? "主要孩子" : "孩子 " + id.slice(-6).toUpperCase()})),
    activeChild:picked(),
    canViewLegacy:Boolean(legacyBinding()),
    legacyLoading:Boolean(legacyRequest && sameLegacy(legacyRequest)),
    legacyCounts:legacyView && sameLegacy(legacyView.scope) ? legacyView.counts : null,
    legacyEmpty:Boolean(legacyView && !legacyView.backup && sameLegacy(legacyView.scope)),
    canAddChild:Boolean(providerVerified && family && user && !busy && sameAuth(verified, localIdentity())),
    canEnable:Boolean(user && queue && providerVerified && !busy && family !== undefined),
    canExport:Boolean(record && enabled() && !busy),
    canRestore:Boolean(record && enabled() && !busy && window.EduWeek && typeof ReadingProgress !== "undefined"),
    canCopyGuest:Boolean(record && enabled() && !busy && typeof ReadingProgress !== 'undefined' && window.EduWeek),
    counts:counts(enabled() && sameAuth(verified, localIdentity()) ? current() : blank()),
    cloudCounts:enabled() && sameAuth(verified, localIdentity()) && record?.conflict ? counts(record.conflict.snapshot) : null,
  });

  async function rpc(name, args) {
    const {data,error,status} = await client.rpc(name,args);
    if (error) {
      throw Object.assign(Error("家庭同步請求未完成。"), {
        conflict:status === 409 || error.code === "PT409",
        retry:!status || [408,429,500,502,503,504].includes(status),
        denied:status === 401 || status === 403 || error.code === "42501",
      });
    }
    return data;
  }
  async function previewLegacyBackup() {
    const scope = legacyBinding();
    if (!scope || legacyRequest) throw Error("請連線並選擇原帳號的主要孩子。");
    legacyView = null;
    legacyRequest = scope;
    window.dispatchEvent(new Event(changeEvent));
    const check = () => {
      if (!sameLegacy(scope)) throw Error("帳號或孩子已變更，請重新選擇後再查看。");
    };
    try {
      // Use the original authenticated RPC on demand. Its invoker policies derive
      // the owner from auth.uid(), so no family or child ID is passed to it.
      const {data: sessionData, error: sessionError} = await client.auth.getSession();
      check();
      const session = sessionData?.session;
      if (sessionError || !sameAuth(scope, decodeToken(session))) throw storeError();
      const {data, error} = await client.auth.getUser(session.access_token);
      check();
      if (error || data?.user?.id !== scope.owner || data.user.is_anonymous) throw storeError();
      const ownership = await rpc("hub_family_children_v1", {p_provision:false});
      check();
      if (ownership?.familyId !== scope.family ||
          !ownership.children?.some(child => child.id === scope.child && child.primary === true)) throw storeError();
      const adapter = await import("./legacy-backup-format.js");
      check();
      const result = await rpc("read_family_backup");
      check();
      if (!result || !isRevision(result.revision) || !Object.hasOwn(result, "backup") ||
          (result.backup === null && result.revision !== 0)) {
        throw Error("原國語備份格式無法確認。");
      }
      let backup = null;
      if (result.backup !== null) {
        try { backup = adapter.validateBackup(result.backup); }
        catch { throw Error("原國語備份格式無法確認，請回原服務檢查。"); }
      }
      legacyView = {scope, backup, counts:backup ? adapter.backupCounts(backup) : null, download:adapter.downloadBackupFile};
    } catch (error) {
      if (sameLegacy(scope)) throw error;
    } finally {
      if (legacyRequest === scope) {
        legacyRequest = null;
        window.dispatchEvent(new Event(changeEvent));
      }
    }
  }
  function downloadLegacyBackup() {
    const view = legacyView;
    if (!view?.backup || !sameLegacy(view.scope)) throw Error("請重新查看目前孩子的原國語教材。");
    view.download(view.backup);
  }

  async function loadChildren(provision = false) {
    const data = await rpc("hub_family_children_v1", {p_provision:provision});
    if (!data || !Array.isArray(data.children) ||
        !(data.familyId === null || uuid.test(data.familyId)) ||
        data.children.some(child => !uuid.test(child.id) || typeof child.primary !== "boolean")) throw storeError();
    family = data.familyId;
    children = data.children;
  }

  function confirmScope(scope, before) {
    if (outboxKey(scope) !== outboxKey(usable()) || before !== generation) throw storeError();
  }

  async function withRecord(run) {
    const scope = usable(), before = generation, key = outboxKey(scope);
    return navigator.locks.request(ownerLock(scope), async () => {
      confirmScope(scope, before);
      let next = await queue.getItem(key);
      confirmScope(scope, before);
      if (next === null) next = {version:1, cloud:emptyCloud(), draft:null, conflict:null};
      if (next.version !== 1) throw storeError();
      const persist = async value => {
        confirmScope(scope, before);
        await queue.setItem(key, value);
        confirmScope(scope, before);
        record = value;
      };
      record = next;
      const result = await run(next, scope, persist, () => confirmScope(scope, before));
      confirmScope(scope, before);
      return result;
    });
  }
  async function getCloud(scope, check) {
    const result = await rpc("hub_read_child_v1", {p_family_id:scope.family,p_child_id:scope.child});
    check();
    if (!result || result.familyId !== scope.family || result.childId !== scope.child ||
        !isRevision(result.revision) || ((result.revision === 0) !== (result.snapshot === null))) throw storeError();
    return {revision:result.revision,snapshot:result.snapshot === null ? blank() : validateSnapshot(result.snapshot)};
  }
  const retryDelay = () => Math.min(60000, 1000 * 2 ** Math.min(networkErrors, 6));
  let retryTimer;
  function retryLater() {
    if (!enabled() || retryTimer || !navigator.onLine) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      void sync();
    }, retryDelay());
  }
  async function sync() {
    if (!enabled()) return;
    if (syncPromise) return syncPromise;
    const before = generation;
    syncPromise = (async () => {
      if (navigator.onLine) report("syncing");
      else providerVerified = false;
      try {
        if (navigator.onLine && !providerVerified) await connect();
        await withRecord(async (state, scope, persist, check) => {
          if (!navigator.onLine) { report("offline", "離線變更會在重新連線後同步。"); return; }
          if (state.conflict) {
            const cloud = await getCloud(scope, check);
            await persist({...state, conflict:cloud});
            report("conflict", "這部裝置與雲端有不同的版本。");
            return;
          }
          if (state.draft) {
            const {base, id, snapshot} = state.draft;
            try {
              check();
              const revision = await rpc("hub_save_child_v1", {p_family_id:scope.family, p_child_id:scope.child,
                p_expected_revision:base,p_mutation_id:id,p_snapshot:snapshot});
              check();
              if (revision !== base + 1) throw storeError();
            } catch (error) {
              if (!error.conflict) throw error;
              const conflict = await getCloud(scope, check);
              await persist({...state, conflict});
              report("conflict", "這部裝置與雲端有不同的版本。");
              return;
            }
            const cloud = await getCloud(scope, check);
            await persist({...state, cloud, draft:null, conflict:null});
          } else {
            const cloud = await getCloud(scope, check);
            await persist({...state, cloud, conflict:null});
          }
          cloudCaughtUp = true;
          networkErrors = 0;
          report("ready");
        });
      } catch (error) {
        if (before !== generation) return;
        if (error.denied) {
          suspend({clearSelection:false});
          report("unavailable", "已無法存取這個孩子的資料，請重新確認帳號。");
          clearDocument();
        } else if (error.retry || !navigator.onLine) {
          providerVerified = false;
          networkErrors++;
          report("offline", "連線暫時無法使用，已保留待同步變更。");
          retryLater();
        } else {
          report("unavailable", "無法完成家庭同步，請重新確認帳號或稍後再試。");
        }
      }
    })();
    try { return await syncPromise; }
    finally { syncPromise = null; }
  }
  function clearDocument() {
    if (!account) {
      // Hide data synchronously while navigating away from loaded work and rendered previews.
      const content = document.querySelector("main");
      if (content) content.hidden = true;
      location.replace("/account/");
    }
  }
  function suspend({clearSelection = true, notify = true} = {}) {
    generation++;
    clearLegacy();
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
    record = null;
    guestCopy = null;
    restoreDraft = null;
    signOutReview = null;
    cloudCaughtUp = false;
    if (clearSelection) {
      bridge.select(null);
      sessionStorage.removeItem("edu-zh-curriculum-draft");
    }
    if (notify) emit();
  }
  async function capture(edit) {
    await withRecord(async (state, scope, persist) => {
      if (!state.cloud && !state.draft) throw storeError();
      const snapshot = structuredClone(state.draft?.snapshot ?? state.cloud.snapshot);
      if (!edit(snapshot)) return;
      validateSnapshot(snapshot);
      if (new TextEncoder().encode(JSON.stringify(snapshot)).byteLength > 950000) throw Error("教材已超過同步儲存容量。");
      const draft = {base:state.draft?.base ?? state.cloud.revision, id:crypto.randomUUID(), snapshot};
      await persist({...state, draft});
      bus?.postMessage({topic:"saved", key:outboxKey(scope)});
    });
    emit();
    void sync();
  }
  async function enable(handle = null) {
    if (!user || !queue || !providerVerified || !sameAuth(verified, localIdentity()) || busy || syncPromise) throw storeError();
    if (!navigator.onLine) throw connectionError();
    busy = true;
    clearLegacy();
    window.dispatchEvent(new Event(changeEvent));
    try {
      if (!children.length) await loadChildren(true);
      const child = handle ?? preferred ?? children[0]?.id;
      if (location.pathname !== "/workbench/" && !account) throw storeError();
      if (!children.some(option => option.id === child)) throw storeError();
      const next = {...verified, family, child, allowed:true};
      const original = selected();
      if (original && outboxKey(original) === outboxKey(next)) return;
      const received = await getCloud(next, () => {
        if (!sameAuth(verified, localIdentity())) throw storeError();
      });
      suspend({notify:false});
      bridge.select(next);
      report("syncing");
      try {
        await withRecord(async (state, _, persist) => {
          const conflict = state.draft && state.draft.base !== received.revision ? received : null;
          await persist({...state, cloud:received, conflict});
        });
      } catch (error) {
        if (sameAuth(next, localIdentity())) {
          bridge.select(original);
          if (original) await withRecord(async () => {});
        }
        report("unavailable", "無法開啟所選孩子，請確認帳號後再試。");
        throw error;
      }
      report(record.conflict ? "conflict" : "ready");
      cloudCaughtUp = true;
      if (record.draft && !record.conflict) void sync();
    } finally { busy = false; emit(); }
  }
  async function addChild() {
    if (!meta().canAddChild || !navigator.onLine || syncPromise) throw storeError();
    busy = true;
    emit();
    try {
      const owner = verified, original = family;
      let request;
      try { request = JSON.parse(sessionStorage.getItem(pendingChildKey)); } catch { /* Replace invalid state. */ }
      if (request?.owner !== owner.owner || request.family !== original || !uuid.test(request.id)) {
        request = {owner:owner.owner, family:original, id:crypto.randomUUID()};
        sessionStorage.setItem(pendingChildKey, JSON.stringify(request));
      }
      const added = await rpc("hub_add_child_v1", {p_family_id:original, p_new_child_id:request.id});
      if (!sameAuth(owner, localIdentity()) || added !== request.id) throw storeError();
      await loadChildren();
      if (!sameAuth(owner, localIdentity()) || family !== original || !children.some(child => child.id === added)) throw storeError();
      sessionStorage.removeItem(pendingChildKey);
      report("ready", "已新增孩子。可選擇新加入的孩子開始練習。");
    } finally {
      busy = false;
      emit();
    }
  }
  async function selectChild(handle) {
    if (!children.some(child => child.id === handle)) throw storeError();
    if (enabled()) await enable(handle);
    else {
      if (preferred !== handle) clearLegacy();
      preferred = handle;
      emit();
    }
  }
  async function resolve(which) {
    if (!["keep-local","use-cloud"].includes(which)) throw storeError();
    if (!navigator.onLine) throw connectionError();
    await withRecord(async (state, scope, persist, check) => {
      if (!state.draft || !state.conflict) throw storeError();
      const cloud = await getCloud(scope, check);
      if (cloud.revision !== state.conflict.revision) {
        await persist({...state, conflict:cloud});
        emit();
        throw Error("雲端版本再次變更，請確認後重新選擇。");
      }
      const draft = which === "keep-local" ? {...state.draft, id:crypto.randomUUID(), base:cloud.revision} : null;
      await persist({...state, cloud, draft, conflict:null});
      bus?.postMessage({topic:"saved", key:outboxKey(scope)});
    });
    report("ready");
    if (which === "keep-local") await sync();
  }
  async function exportChildBackup() {
    return withRecord(async (state, scope, _, check) => {
      if (!state.cloud && !state.draft) throw storeError();
      const scopeId = await backupScope(scope);
      check();
      const backup = {
        format:"wordtreegarden-web-child-backup", version:1, scope:scopeId, exportedAt:new Date().toISOString(),
        confirmed:state.cloud === null ? null : {
          revision:state.cloud.revision, snapshot:validateSnapshot(state.cloud.snapshot),
        },
        pending:state.draft === null ? null : {
          baseRevision:state.draft.base, snapshot:validateSnapshot(state.draft.snapshot),
        },
        conflict:state.conflict === null ? null : {
          revision:state.conflict.revision, snapshot:validateSnapshot(state.conflict.snapshot),
        },
      };
      return new Blob([JSON.stringify(backup, null, 2)], {type:"application/json"});
    });
  }
  function cleanArchiveSnapshot(snapshot) {
    validateSnapshot(snapshot);
    const clean = blank();
    const subjects = window.EduWeek.parseBundle({version:2, subjects:snapshot.subjects});
    for (const [subject,item] of Object.entries(subjects)) {
      if (item?.source === "personal-input") {
        delete item.previousSource;
        clean.subjects[subject] = item;
      }
    }
    for (const [slug,item] of Object.entries(snapshot.reading)) {
      clean.reading[slug] = {...ReadingProgress.exportValue(slug, JSON.stringify(item)),source:"original-reading"};
    }
    if (snapshot.curriculumPreference) clean.curriculumPreference = validatePreference(snapshot.curriculumPreference);
    return clean;
  }
  async function previewChildRestore(file, section) {
    restoreDraft = null;
    if (!meta().canRestore || !file?.size || file.size > 4500000) throw Error("請選擇這個孩子的家庭備份檔。");
    const scope = usable();
    let archive;
    try { archive = JSON.parse(await file.text()); }
    catch { throw Error("無法讀取家庭備份檔，請重新選擇。"); }
    const scopeId = await backupScope(scope);
    if (outboxKey(scope) !== outboxKey(usable()) || archive?.format !== "wordtreegarden-web-child-backup" ||
        archive.version !== 1 || archive.scope !== scopeId) throw Error("這份家庭備份不屬於目前選定的孩子。");
    const versions = ["confirmed","pending","conflict"].filter(name => archive[name]?.snapshot);
    const selectedVersion = section ?? versions[0];
    if (!versions.includes(selectedVersion)) throw Error("這份備份沒有選定的版本。");
    const incoming = cleanArchiveSnapshot(archive[selectedVersion].snapshot);
    const baseline = current();
    const candidate = blank();
    const conflicts = {chinese:0,english:0,reading:0,preference:0};
    for (const [subject,label] of [["zh","chinese"],["en","english"]]) {
      if (baseline.subjects[subject] && incoming.subjects[subject]) conflicts[label] = 1;
      else candidate.subjects[subject] = incoming.subjects[subject];
    }
    for (const [slug,value] of Object.entries(incoming.reading)) {
      if (Object.hasOwn(baseline.reading,slug)) conflicts.reading++;
      else candidate.reading[slug] = value;
    }
    if (incoming.curriculumPreference) {
      if (baseline.curriculumPreference) conflicts.preference = 1;
      else candidate.curriculumPreference = incoming.curriculumPreference;
    }
    const hasChanges = Boolean(candidate.subjects.zh || candidate.subjects.en ||
      Object.keys(candidate.reading).length || candidate.curriculumPreference);
    restoreDraft = {key:outboxKey(scope), baseline:JSON.stringify(baseline), candidate, hasChanges};
    return {counts:{...counts(candidate),preference:Number(Boolean(candidate.curriculumPreference))},
      conflicts, versions, selectedVersion, hasChanges};
  }
  async function restoreChildBackup() {
    const scope = usable(), restore = restoreDraft;
    restoreDraft = null;
    if (!restore || restore.key !== outboxKey(scope)) throw Error("請先預覽這個孩子的備份。");
    await capture(snapshot => {
      if (JSON.stringify(snapshot) !== restore.baseline) throw Error("同步資料已有變更，請重新預覽備份。");
      if (!restore.hasChanges) return false;
      for (const f of ["zh","en"]) if (restore.candidate.subjects[f]) snapshot.subjects[f] = restore.candidate.subjects[f];
      Object.assign(snapshot.reading, restore.candidate.reading);
      if (restore.candidate.curriculumPreference) snapshot.curriculumPreference = restore.candidate.curriculumPreference;
      return true;
    });
  }

  function guestReading() {
    const reading = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(ReadingProgress.prefix)) continue;
      const slug = key.slice(ReadingProgress.prefix.length);
      try {
        const value = ReadingProgress.exportValue(slug, parseGuest(key));
        reading[slug] = {...value, source:"original-reading"};
      } catch { /* A malformed or outdated public lesson is ineligible. */ }
    }
    return reading;
  }
  function previewGuestCopy() {
    const scope = usable();
    const reading = guestReading();
    const {subjects, skipped} = window.EduWeek.guestTransferSubjects();
    const target = current();
    const entries = Object.entries(reading).filter(([slug]) => !Object.hasOwn(target.reading, slug));
    const cloud = blank();
    cloud.reading = Object.fromEntries(entries);
    const allowedSubjects = Object.entries(subjects).filter(([subject, value]) => value && !target.subjects[subject]);
    for (const [subject, value] of allowedSubjects) cloud.subjects[subject] = value;
    const occupied = Object.values(subjects).filter(Boolean).length - allowedSubjects.length;
    guestCopy = {key:outboxKey(scope), entries, subjects:allowedSubjects};
    return {...counts(cloud), skipped:skipped + occupied + Object.keys(reading).length - entries.length};
  }
  async function copyGuest(selection = {chinese:true,english:true,reading:true}) {
    const scope = usable(), copy = guestCopy;
    guestCopy = null;
    if (!copy || copy.key !== outboxKey(scope)) throw Error("請重新預覽要帶入的訪客進度。");
    const requested = {
      entries:selection.reading === true ? copy.entries : [],
      subjects:copy.subjects.filter(([subject]) => selection[subject === "zh" ? "chinese" : "english"] === true),
    };
    await capture(snapshot => {
      const fresh = guestReading();
      const manual = window.EduWeek.guestTransferSubjects().subjects;
      if (requested.entries.some(([slug,value]) =>
        Object.hasOwn(snapshot.reading, slug) || JSON.stringify(fresh[slug]) !== JSON.stringify(value)) ||
        requested.subjects.some(([subject,value]) =>
          snapshot.subjects[subject] || JSON.stringify(manual[subject]) !== JSON.stringify(value))) {
        throw Error("資料已有變更，請重新預覽後再確認。");
      }
      for (const [slug, value] of requested.entries) snapshot.reading[slug] = value;
      for (const [subject, value] of requested.subjects) snapshot.subjects[subject] = value;
      return Boolean(requested.entries.length || requested.subjects.length);
    });
  }

  bridge.store = {
    subjects() {
      usable();
      if (!record) throw storeError();
      return structuredClone(current().subjects);
    },
    readings() {
      usable();
      if (!record) throw storeError();
      return structuredClone(current().reading);
    },
    changeSubjects(change, preparedSubject) {
      if (preparedSubject === "zh" && new URLSearchParams(location.search).get("from") === "curriculum") {
        throw Error("匯入的課次教材僅能保留在訪客瀏覽器。");
      }
      return capture(snapshot => {
        change(snapshot.subjects);
        if (preparedSubject && snapshot.subjects[preparedSubject]) {
          snapshot.subjects[preparedSubject].source = "personal-input";
        }
        return true;
      });
    },
    curriculumPreference() {
      usable();
      if (!record) throw storeError();
      return current().curriculumPreference ? {...current().curriculumPreference} : null;
    },
    saveCurriculumPreference(value) {
      const clean = validatePreference(value);
      return capture(snapshot => {
        if (JSON.stringify(snapshot.curriculumPreference) === JSON.stringify(clean)) return false;
        snapshot.curriculumPreference = clean;
        return true;
      });
    },
    saveReading(slug, value, prior) {
      return capture(snapshot => {
        const existing = snapshot.reading[slug];
        if (prior !== undefined && (existing ? JSON.stringify(existing) : null) !== prior) {
          throw Error("這篇閱讀進度已在其他分頁變更，請重新確認。");
        }
        if (value === null) delete snapshot.reading[slug];
        else snapshot.reading[slug] = {...ReadingProgress.exportValue(slug, value),source:"original-reading"};
        return true;
      });
    },
  };
  // The teacher pages use the original family backup, whose vocabulary is
  // shared by the family. Every handle is bound to the selected child and
  // session; switching either invalidates it immediately.
  bridge.teacherScope = () => {
    try {
      const scope = usable();
      if (!record || !providerVerified) return null;
      return JSON.stringify([scope.owner,scope.session,scope.family,scope.child]);
    } catch { return null; }
  };
  bridge.openTeacher = async () => {
    const scope = usable(), before = generation;
    const check = () => confirmScope(scope, before);
    if (!client || !providerVerified || !navigator.onLine || !record) throw storeError();
    const adapter = await import('./legacy-backup-format.js');
    check();
    const ownership = await rpc('hub_family_children_v1', {p_provision:false});
    check();
    if (ownership?.familyId !== scope.family || !ownership.children?.some(child => child.id === scope.child)) throw storeError();
    const initial = await rpc('read_family_backup');
    check();
    if (!initial || !isRevision(initial.revision) || !Object.hasOwn(initial,'backup') ||
        (initial.backup === null && initial.revision !== 0)) throw storeError();
    let revision = initial.revision;
    let backup = initial.backup === null ? {
      format:'chinese-writing-practice-backup', version:1, exportedAt:new Date().toISOString(),
      vocabulary:{books:[],words:[],exams:[]}, teachingProgress:{activeKey:null,records:[]}, writingRecords:{},
    } : structuredClone(initial.backup);
    adapter.validateBackup(backup);
    let saving = false;
    let pending = await withRecord(async state => structuredClone(state.teacherDraft ?? null));
    check();
    if (pending && (pending.session !== scope.session || !uuid.test(pending.id) || !isRevision(pending.base))) throw storeError();
    if (pending) adapter.validateBackup({...backup, vocabulary:pending.vocabulary});
    let invalid = Boolean(pending);
    const canonical = value => Array.isArray(value) ? value.map(canonical) :
      value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(key => [key,canonical(value[key])])) : value;
    const sameValue = (a,b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
    async function removePending(id) {
      await withRecord(async (state, _, persist) => {
        if (state.teacherDraft?.id !== id || state.teacherDraft?.session !== scope.session) throw storeError();
        const next = {...state}; delete next.teacherDraft;
        await persist(next);
      });
      check();
      pending = null;
    }
    return {
      ownerId:scope.owner, sessionId:scope.session, familyId:scope.family, childId:scope.child,
      scopeKey:JSON.stringify([scope.owner,scope.session,scope.family,scope.child]),
      get hasPending() { check(); return Boolean(pending); },
      pendingVocabulary() { check(); return pending ? structuredClone(pending.vocabulary) : null; },
      assert:check,
      getItem(key) {
        check();
        const section = Object.entries(adapter.backupSections).find(([, value]) => value === key)?.[0];
        return section ? JSON.stringify(backup[section]) : null;
      },
      async setItem(key, value) {
        check();
        if (key !== adapter.backupSections.vocabulary || saving || invalid) throw storeError();
        saving = true;
        try {
          const validated = adapter.validateBackup({...backup, exportedAt:new Date().toISOString(), vocabulary:JSON.parse(value)});
          // The family backup contains primary-child sections. The teacher
          // changes only vocabulary; preserve those server values byte-for-byte
          // at the JSON value level, including fields unknown to this client.
          const next = {...backup, exportedAt:validated.exportedAt, vocabulary:validated.vocabulary};
          check();
          const draft = {id:crypto.randomUUID(),session:scope.session,base:revision,vocabulary:validated.vocabulary};
          await withRecord(async (state, _, persist) => {
            if (state.teacherDraft) throw storeError();
            await persist({...state, teacherDraft:draft});
          });
          check();
          pending = draft;
          invalid = true;
          const saved = await rpc('save_family_backup', {p_expected_revision:revision,p_backup:next});
          check();
          if (saved !== revision + 1) throw storeError();
          revision = saved;
          backup = next;
          await removePending(draft.id);
          invalid = false;
          return {status:'synced'};
        } catch (error) {
          // Never retry a whole-family overwrite after a conflict or an
          // ambiguous response. Require a fresh read and user reconciliation.
          if (error.conflict || error.retry) {
            invalid = true;
            throw Error('儲存未確認或家庭資料已有變更。請保留修改，重新開啟後核對。');
          }
          throw error;
        } finally { saving = false; }
      },
      async verifyLastSave() {
        check();
        if (!pending || saving) throw storeError();
        const result = await rpc('read_family_backup');
        check();
        if (!result || !isRevision(result.revision) || !Object.hasOwn(result,'backup')) throw storeError();
        if (result.revision === pending.base) return 'not-confirmed';
        if (result.revision === pending.base + 1 && result.backup &&
            sameValue(result.backup.vocabulary,pending.vocabulary)) {
          await removePending(pending.id);
          // Keep the handle closed to further writes until the page reloads its UI.
          return 'confirmed';
        }
        return 'conflict';
      },
      async retryLastSave() {
        check();
        if (!pending || saving || !navigator.onLine || !providerVerified) throw storeError();
        saving = true;
        try {
          const result = await rpc('read_family_backup');
          check();
          if (!result || result.revision !== pending.base || (result.backup === null && result.revision !== 0)) throw Error('家庭資料版本已變更，請先核對。');
          const latest = result.backup ?? backup;
          adapter.validateBackup(latest);
          const checked = adapter.validateBackup({...latest,exportedAt:new Date().toISOString(),vocabulary:pending.vocabulary});
          const next = {...latest,exportedAt:checked.exportedAt,vocabulary:checked.vocabulary};
          await withRecord(async state => { if (state.teacherDraft?.id !== pending.id) throw storeError(); });
          check();
          const saved = await rpc('save_family_backup',{p_expected_revision:pending.base,p_backup:next});
          check();
          if (saved !== pending.base + 1) throw storeError();
          await removePending(pending.id);
          return 'synced';
        } finally { saving = false; }
      },
      async readReviewAttempts() {
        check();
        const results = [];
        let after;
        for (;;) {
          let query = client.from('review_attempts').select('attempt_id,attempt')
            .eq('owner_id',scope.owner).eq('attempt->>childId',scope.child).order('attempt_id').limit(100);
          if (after !== undefined) query = query.gt('attempt_id',after);
          const {data,error} = await query;
          check();
          if (error || !Array.isArray(data)) throw storeError();
          results.push(...data.map(row => row.attempt).filter(item => item?.childId === scope.child));
          if (data.length < 100) return results;
          after = data.at(-1).attempt_id;
        }
      },
      async appendReviewAttempts(attempts) {
        check();
        if (!Array.isArray(attempts) || attempts.some(item => item.childId !== scope.child)) throw storeError();
        const count = await rpc('append_review_attempts',{p_attempts:attempts});
        check();
        if (count !== attempts.length) throw storeError();
      },
      async readCurriculumCatalog() { check(); return {}; },
    };
  };
  const accountGoogle = async (link = false) => {
    if (!navigator.onLine) throw connectionError();
    if (!client) await connect();
    if (!client || (link ? !meta().canLink : meta().authenticated)) throw storeError();
    try {
      const redirect = await startGoogleFlow(client.auth, {projectUrl:project, page:callbackPage().href,
        ownerId:link ? user.id : null, storage:sessionStorage});
      location.assign(redirect);
    } catch (error) { report("guest", error.message); throw error; }
  };
  async function cachedAccount(context) {
    if (!queue) return [];
    const keys = (await storedKeys()).filter(key => typeof key === "string" && key.startsWith(ownerPrefix(context))).sort();
    const entries = await Promise.all(keys.map(key => queue.getItem(key)));
    return keys.map((key, i) => ({key, child:key.split("/").at(-1), record:entries[i]}));
  }
  function teacherCache(context) {
    const prefix = `wordtree.teacher.private.v1:${context.owner}:${context.session}:`;
    const keys = Array.from({length:localStorage.length}, (_, i) => localStorage.key(i))
      .filter(key => key?.startsWith(prefix)).sort();
    const pending = keys.filter(key => key.slice(prefix.length).includes(':__pending_review__:'));
    return {keys, pending, prefix};
  }
  async function previewSignOut() {
    const context = localIdentity(true);
    if (!context || !queue) return {pending:[]};
    return navigator.locks.request(ownerLock(context), async () => {
      const entries = await cachedAccount(context);
      const pending = entries.filter(item => item.record?.draft || item.record?.conflict || item.record?.teacherDraft);
      const teacher = teacherCache(context);
      signOutReview = {session:context.session, pending:[...pending.map(item => [item.key, item.record?.draft?.id,
        item.record?.conflict?.revision,item.record?.teacherDraft?.id]), ...teacher.pending.map(key => ['teacher-review',key])]};
      const ordinary = pending.filter(item => item.record?.draft || item.record?.conflict).map(({child}) => ({
        handle:child, canSelect:children.some(option => option.id === child),
        label:children.find(option => option.id === child)?.primary ? "主要孩子" : "孩子 " + child.slice(-6).toUpperCase(),
      }));
      const teacherChildren = [...new Set(teacher.pending.map(key => key.slice(teacher.prefix.length).split(':')[1]))];
      const drafts = pending.filter(item => item.record?.teacherDraft).map(({child}) => ({handle:child,
        canSelect:children.some(option => option.id === child), teacher:true, label:'詞庫待同步（請先回老師詞庫核對）'}));
      return {pending:[...ordinary,...drafts,...teacherChildren.map(child => ({handle:child,teacher:true,
        canSelect:children.some(option => option.id === child), label:'批改紀錄（請先回批改頁同步）'}))]};
    });
  }
  async function signOut({discardPending = false} = {}) {
    const context = localIdentity(true);
    if (!context) { storageChanged(); clearDocument(); return; }
    const finish = async () => {
      if (!sameAuth(context, localIdentity(true))) return;
      const entries = await cachedAccount(context);
      const teacher = teacherCache(context);
      const pending = [...entries.filter(item => item.record?.draft || item.record?.conflict || item.record?.teacherDraft)
        .map(item => [item.key,item.record?.draft?.id,item.record?.conflict?.revision,item.record?.teacherDraft?.id]),
        ...teacher.pending.map(key => ['teacher-review',key])];
      if (pending.length && (!discardPending || signOutReview?.session !== context.session ||
          JSON.stringify(signOutReview.pending) !== JSON.stringify(pending))) {
        throw Error("有尚未同步的孩子資料。請先同步或下載各孩子的備份，再確認捨棄並登出。");
      }
      forcedSignout = context;
      localStorage.setItem(revokingKey, context.session);
      if (enabled() && !account) document.querySelector("main")?.setAttribute("hidden", "");
      suspend();
      user = verified = family = null;
      children = [];
      preferred = null;
      providerVerified = false;
      bus?.postMessage({topic:"signed-out", session:context.session});
      // Hold the account lock and remove every scoped record, including children
      // removed from the cloud list. Other tabs cannot enqueue after revocation.
      try {
        await eraseKeys(entries.map(({key}) => key));
        for (const key of teacher.keys) localStorage.removeItem(key);
      } catch {
        if (localStorage.getItem(revokingKey) === context.session) localStorage.removeItem(revokingKey);
        forcedSignout = null;
        await connect();
        if (!account) location.replace("/workbench/");
        throw Error("無法清除這個帳號在此瀏覽器的資料，未完成登出。請重試。");
      }
      let failure;
      try {
        if (client) ({error:failure} = await client.auth.signOut({scope:"local"}));
      } catch (error) {
        failure = error;
      } finally {
        if (sameAuth(context, localIdentity(true))) localStorage.removeItem(storageKey);
        sessionStorage.removeItem("write-practice-google-flow");
        sessionStorage.removeItem(pendingChildKey);
        if (localStorage.getItem(revokingKey) === context.session) localStorage.removeItem(revokingKey);
        forcedSignout = null;
      }
      report("guest", failure ? "這個瀏覽器已登出。供應商登出因連線待確認。" : "已登出。");
      clearDocument();
    };
    legacySignOut = true;
    clearLegacy();
    window.dispatchEvent(new Event(changeEvent));
    try {
      if (queue) await navigator.locks.request(ownerLock(context), finish);
      else await finish();
    } finally {
      legacySignOut = false;
      window.dispatchEvent(new Event(changeEvent));
    }
  }
  window.EduFamilySync = {
    getState:meta, enable, selectChild, addChild, sync, resolve, previewGuestCopy, copyGuest, exportChildBackup, previewChildRestore, restoreChildBackup,
    async disable() { suspend(); report(user ? "ready" : "guest"); clearDocument(); },
    signIn:() => accountGoogle(), linkGoogle:() => accountGoogle(true), previewSignOut, signOut,
    previewLegacyBackup, downloadLegacyBackup,
  };

  function storageChanged() {
    if (verified && !sameAuth(verified, localIdentity())) {
      const old = verified;
      if (queue && localStorage.getItem(revokingKey) !== old.session) {
        void navigator.locks.request(ownerLock(old), async () => {
          // An unexpected account change is not consent to discard a teacher
          // draft. Keep that scoped record inaccessible to the new identity.
          const entries = await cachedAccount(old);
          await eraseKeys(entries.filter(item => !item.record?.teacherDraft).map(({key}) => key));
        }).catch(() => {});
      }
      providerVerified = false;
      const wasPrivate = enabled();
      if (wasPrivate && !account) document.querySelector("main")?.setAttribute("hidden", "");
      suspend();
      user = verified = family = null;
      children = [];
      preferred = null;
      report("guest", "帳號已變更，請重新確認。");
      if (wasPrivate) clearDocument();
    }
  }
  window.addEventListener("storage", event => {
    if (event.key === storageKey || event.key === revokingKey || event.key === null) storageChanged();
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted && enabled()) {
      document.querySelector("main")?.setAttribute("hidden", "");
      location.reload();
    } else storageChanged();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    storageChanged();
    if (started && enabled() && !cloudCaughtUp) void sync();
  });
  window.addEventListener("offline", () => {
    providerVerified = false;
    clearLegacy();
    if (enabled()) report("offline", "離線變更會在重新連線後同步。");
    else window.dispatchEvent(new Event(changeEvent));
  });
  window.addEventListener("online", () => {
    if (!started) return;
    if (enabled()) void sync();
    else if (freshGuest()) report("guest");
    else void connect().catch(() => report("unavailable", "目前無法確認登入狀態，請稍後再試。"));
  });
  bus?.addEventListener("message", ({data}) => {
    if (data?.topic === "signed-out" && verified?.session === data.session) {
      providerVerified = false;
      const wasPrivate = enabled();
      if (wasPrivate && !account) document.querySelector("main")?.setAttribute("hidden", "");
      forcedSignout = verified;
      user = verified = family = null;
      children = [];
      preferred = null;
      suspend();
      report("guest", "已從其他分頁結束私人工作。");
      if (wasPrivate) clearDocument();
    }
    if (data?.topic === "saved" && enabled() && data.key === outboxKey(selected())) {
      void withRecord(async () => {}).then(emit, () => {});
    }
  });

  async function reopenCachedWork() {
    const active = selected(), savedIdentity = localIdentity();
    if (!active?.allowed || !(active.expires * 1000 > Date.now()) ||
        !sameAuth(active, savedIdentity) || sameAuth(savedIdentity, forcedSignout) || !queue) return false;
    verified = savedIdentity;
    user = {id:savedIdentity.owner};
    family = active.family;
    children = [{id:active.child}];
    try {
      await withRecord(async state => {
        if (!state.cloud && !state.draft) throw storeError();
      });
      report("offline", "正在使用這個孩子的本機資料。重新連線並確認帳號後即可同步。");
      return true;
    } catch {
      suspend({clearSelection:false});
      return false;
    }
  }

  function connect() {
    if (connecting) return connecting;
    connecting = connectProvider().finally(() => { connecting = null; });
    return connecting;
  }

  async function connectProvider() {
    if (!navigator.onLine) throw Object.assign(connectionError(), {retry:true});
    if (!client) {
      try {
        const {createClient} = await import(SDK);
        client = createClient(project, deploymentCloud.key, {
          auth:{storageKey, detectSessionInUrl:false, flowType:"pkce"},
        });
        client.auth.onAuthStateChange?.(event => {
          if (event === "SIGNED_OUT") storageChanged();
          if (event === "TOKEN_REFRESHED" && verified && sameAuth(verified, localIdentity()) && enabled()) {
            bridge.select({...selected(), expires:localIdentity().expires});
          }
        });
      } catch {
        throw Object.assign(connectionError(), {retry:true});
      }
    }
    let callbackError = "";
    if (callback) {
      const response = callback;
      callback = null;
      try { await finishGoogleFlow(client.auth, response, takeGoogleFlow(sessionStorage, project)); }
      catch (error) { callbackError = error.message; }
    }
    const {data,error} = await client.auth.getSession();
    if (error) throw Object.assign(connectionError(), {retry:true});
    const identity = decodeToken(data.session);
    const active = selected();
    const keepPrivate = Boolean(active && sameAuth(active, identity) && sameAuth(identity, localIdentity()));
    if (active && !keepPrivate) {
      if (!account) document.querySelector("main")?.setAttribute("hidden", "");
      suspend();
      clearDocument();
    }
    if (!identity || sameAuth(identity, forcedSignout)) {
      user = verified = family = null;
      children = [];
      providerVerified = false;
      report("guest", callbackError);
      return;
    }
    const {data: profile, error: failure} = await client.auth.getUser();
    if (failure) {
      const denied = [400,401,403,404].includes(failure.status);
      throw Object.assign(Error("無法確認登入的帳號，請重新登入。"), {retry:!denied, denied});
    }
    if (profile.user?.id !== identity.owner || profile.user.is_anonymous || !sameAuth(identity, localIdentity())) {
      throw Object.assign(Error("無法確認登入的帳號，請重新登入。"), {denied:true});
    }
    user = profile.user;
    verified = identity;
    try {
      await loadChildren();
    } catch (error) {
      if (keepPrivate) throw error;
      family = undefined;
      children = [];
      report("unavailable", "家庭同步服務尚未開放，仍可使用訪客練習工具。");
      return;
    }
    if (keepPrivate && (family !== active.family || !children.some(child => child.id === active.child))) {
      throw Object.assign(Error("無法確認目前孩子的同步權限。"), {denied:true});
    }
    providerVerified = true;
    if (!enabled()) report("ready", callbackError);
  }

  emit();
  if (!configured) return;
  started = true;
  if (!navigator.onLine) {
    if (!(await reopenCachedWork())) report(enabled() ? "unavailable" : "guest", "目前離線；可繼續使用練習工具。");
    return;
  }
  if (freshGuest()) { report("guest"); return; }
  try {
    await connect();
    if (enabled() && providerVerified) await sync();
  } catch (error) {
    if (error.retry && await reopenCachedWork()) return;
    if (enabled()) suspend({clearSelection:false});
    if (error.denied) {
      user = verified = family = null;
      children = [];
      clearDocument();
    }
    report("unavailable", error.message || "目前無法確認登入狀態，請稍後再試。");
  }
}
