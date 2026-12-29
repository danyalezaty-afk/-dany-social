/* Dany Social: owner-only control panel entry. Server authorization remains mandatory. */
(function () {
  "use strict";
  let syncPending = false;
  let checkedUserId = null;
  function removeEntry() { document.getElementById("danyOwnerEntry")?.remove(); }
  async function syncOwnerEntry() {
    if (syncPending || typeof db === "undefined" || !db.auth) return;
    syncPending = true;
    try {
      const sessionResult = await db.auth.getSession();
      if (!sessionResult.data?.session) { checkedUserId = null; removeEntry(); return; }
      const currentUserId = sessionResult.data.session.user.id;
      if (checkedUserId === currentUserId && !document.getElementById("danyOwnerEntry")) return;
      const result = await db.rpc("is_dany_owner");
      if (result.error || result.data !== true) { checkedUserId = currentUserId; removeEntry(); return; }
      const host = document.querySelector("#generalSettings .general-settings-panel") || document.getElementById("generalSettings");
      if (!host || document.getElementById("danyOwnerEntry")) return;
      const section = document.createElement("section");
      section.id = "danyOwnerEntry";
      section.className = "dany-owner-entry";
      const heading = document.createElement("h4");
      heading.textContent = "بخش ویژه مالک";
      const description = document.createElement("p");
      description.textContent = "مدیریت حساب‌ها، گزارش‌ها و نظارت بر محتوای عمومی.";
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "ورود به پنل مالک";
      button.addEventListener("click", async function () {
        button.disabled = true;
        try {
          const check = await db.rpc("is_dany_owner");
          if (check.error || check.data !== true) throw new Error("دسترسی مالک تأیید نشد.");
          if (typeof window.page !== "function") throw new Error("صفحه مدیریت در دسترس نیست.");
          window.page("admin");
        } catch (error) {
          window.alert(error.message || "ورود به پنل مالک ناموفق بود.");
        } finally { button.disabled = false; }
      });
      section.append(heading, description, button);
      host.appendChild(section);
      checkedUserId = currentUserId;
    } catch (error) {
      console.warn("Dany owner entry unavailable:", error);
    } finally { syncPending = false; }
  }
  const style = document.createElement("style");
  style.textContent = ".dany-owner-entry{margin-top:16px;padding:16px;border:1px solid var(--dany-line,#e5e7eb);border-radius:14px;background:var(--dany-card,#fff)}.dany-owner-entry h4{margin:0 0 8px}.dany-owner-entry p{font-size:13px;line-height:1.7;color:var(--dany-muted,#64748b)}.dany-owner-entry button{width:100%;min-height:44px}";
  document.head.appendChild(style);
  if (typeof db !== "undefined" && db.auth) {
    db.auth.getSession().then(syncOwnerEntry).catch(() => {});
    db.auth.onAuthStateChange(() => { checkedUserId = null; removeEntry(); setTimeout(syncOwnerEntry, 0); });
  }
  document.addEventListener("click", event => {
    if (event.target.closest('[onclick*="generalSettings"]')) setTimeout(syncOwnerEntry, 0);
  });
  window.addEventListener("dany:settings-open", syncOwnerEntry);
  const observer = new MutationObserver(() => {
    if (!document.getElementById("danyOwnerEntry") && document.querySelector("#generalSettings .general-settings-panel")) syncOwnerEntry();
  });
  observer.observe(document.body, { childList: true, subtree: true });
})();