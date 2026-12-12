import { deploymentCloud } from "./cloudConfig.js";
import {
  finishGoogleFlow,
  googleIdentity,
  readGoogleCallback,
  startGoogleFlow,
  takeGoogleFlow,
} from "./googleAuth.js";

const SDK = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/+esm";
const { url, key, allowGoogleLink } = deploymentCloud;
const signIn = document.getElementById("google-sign-in");
const link = document.getElementById("google-link");
const signOut = document.getElementById("account-sign-out");
const retry = document.getElementById("account-retry");
const status = document.getElementById("account-status");

const page = new URL(location.href);
const callback = readGoogleCallback(page);
if (callback) history.replaceState(null, "", new URL(page.pathname, page.origin));

let auth;
let user;

function renderAccount() {
  signIn.hidden = !auth || !!user;
  signOut.hidden = !user;
  link.hidden = !user || !allowGoogleLink || googleIdentity(user);
  status.textContent = user
    ? (googleIdentity(user) ? "已登入 Google 帳號。" : "目前已登入原國語帳號。")
    : "請選擇要使用的 Google 帳號。";
}

async function refreshUser() {
  const { data, error } = await auth.getSession();
  if (error) throw new Error("無法確認登入狀態。");
  user = null;
  const session = data.session;
  if (!session?.user) return;
  const verified = await auth.getUser();
  if (verified.error || verified.data.user?.id !== session.user.id || verified.data.user.is_anonymous) {
    throw new Error("無法確認登入的帳號。");
  }
  user = verified.data.user;
}

async function openGoogle(button, ownerId = null) {
  signIn.disabled = link.disabled = signOut.disabled = true;
  try {
    if (ownerId) {
      await refreshUser();
      if (user?.id !== ownerId) throw new Error("目前的國語帳號已變更。請重新確認。");
    }
    status.textContent = "正在開啟 Google…";
    const redirect = await startGoogleFlow(auth, {
      projectUrl: url,
      page: page.href,
      ownerId,
      storage: sessionStorage,
    });
    location.assign(redirect);
  } catch (error) {
    status.textContent = error.message;
    if (ownerId && user?.id !== ownerId) {
      link.hidden = true;
      retry.hidden = false;
    }
    signIn.disabled = link.disabled = signOut.disabled = false;
    if (!button.hidden) button.focus();
  }
}

signIn.addEventListener("click", () => openGoogle(signIn));
link.addEventListener("click", () => {
  if (user && confirm("要把所選 Google 帳號連結到目前的國語帳號嗎？")) openGoogle(link, user.id);
});
signOut.addEventListener("click", async () => {
  signOut.disabled = link.disabled = true;
  try {
    const { error } = await auth.signOut({ scope: "local" });
    if (error) throw error;
    user = null;
    renderAccount();
    status.textContent = "已登出。";
  } catch {
    status.textContent = "目前無法登出，請檢查連線後重試。";
  } finally {
    signOut.disabled = link.disabled = false;
  }
});
retry.addEventListener("click", () => location.reload());

if (!url || !key) {
  status.textContent = "國語 Google 登入尚未開放，仍可使用訪客練習工具。";
} else {
  try {
    const flow = callback ? takeGoogleFlow(sessionStorage, url) : null;
    const { createClient } = await import(SDK);
    ({ auth } = createClient(url, key, {
      auth: { storageKey: `write-practice-auth:${url}`, detectSessionInUrl: false, flowType: "pkce" },
    }));
    let callbackError;
    if (callback) {
      try {
        await finishGoogleFlow(auth, callback, flow);
      } catch (error) {
        callbackError = error.message;
      }
    }
    await refreshUser();
    renderAccount();
    if (callbackError) status.textContent = callbackError;
  } catch {
    status.textContent = "目前無法確認國語帳號，請檢查連線後重試。";
    retry.hidden = false;
  }
}
