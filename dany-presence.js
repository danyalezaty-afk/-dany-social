/* Dany Social presence: per-account sessions and explicit visibility preference. */
(function () {
  "use strict";
  const HEARTBEAT_MS = 45000;
  const ONLINE_WINDOW_MS = 120000;
  const STORAGE_KEY = "dany-presence-session-v1";
  let userId = null, sessionId = null, timer = null, enabled = true;
  let busy = false, channel = null, observer = null, startPromise = null;
  let generation = 0;

  function createSecureSessionId() {
    const api = window.crypto;
    if (api && typeof api.randomUUID === "function") return api.randomUUID();
    if (!api || typeof api.getRandomValues !== "function") {
      throw new Error("Secure random number generation is unavailable.");
    }
    const bytes = new Uint8Array(16);
    api.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
    return hex.slice(0, 8) + "-" + hex.slice(8, 12) + "-" + hex.slice(12, 16) + "-" + hex.slice(16, 20) + "-" + hex.slice(20);
  }

  function getSessionId(id) {
    const key = STORAGE_KEY + ":" + id;
    try {
      let value = localStorage.getItem(key);
      if (!value || value.length < 16) {
        value = createSecureSessionId();
        localStorage.setItem(key, value);
      }
      return value;
    } catch (_) {
      return createSecureSessionId();
    }
  }

  function statusNode() {
    let node = document.getElementById("danyPresenceSettings");
    if (node) return node;
    const host = document.querySelector("#generalSettings .general-settings-panel");
    if (!host) return null;
    node = document.createElement("section");
    node.id = "danyPresenceSettings";
    node.className = "dany-presence-settings";
    node.innerHTML = '<h4>وضعیت آنلاین و آخرین بازدید</h4><label class="dany-presence-toggle"><input id="danyPresenceEnabled" type="checkbox" checked><span>نمایش وضعیت آنلاین و آخرین بازدید من</span></label><p id="danyPresenceStatus" class="muted" role="status">در حال بررسی وضعیت…</p><small>خاموش‌کردن این گزینه، وضعیت حضور شما را برای دیگران پنهان می‌کند.</small>';
    host.appendChild(node);
    node.querySelector("#danyPresenceEnabled").addEventListener("change", async event => {
      enabled = !!event.currentTarget.checked;
      await heartbeat();
      setStatus(enabled ? "نمایش وضعیت آنلاین فعال است." : "وضعیت آنلاین و آخرین بازدید شما پنهان شد.");
      decoratePresence();
    });
    return node;
  }

  function setStatus(message) {
    const output = statusNode()?.querySelector("#danyPresenceStatus");
    if (output) output.textContent = message;
  }

  async function heartbeat() {
    if (!userId || !sessionId || busy || typeof db === "undefined" || document.hidden) return;
    busy = true;
    try {
      const now = new Date().toISOString();
      const { error } = await db.from("user_presence_sessions").upsert({
        session_id: sessionId,
        user_id: userId,
        last_seen_at: now,
        is_visible: enabled,
        updated_at: now
      }, { onConflict: "session_id" });
      if (error) throw error;
      setStatus(enabled ? "وضعیت حضور شما فعال است و هر ۴۵ ثانیه تازه می‌شود." : "نمایش وضعیت حضور شما خاموش است.");
    } catch (error) {
      console.warn("Dany presence heartbeat failed:", error);
      setStatus("ثبت وضعیت حضور انجام نشد؛ اتصال پایگاه داده را بررسی کنید.");
    } finally {
      busy = false;
    }
  }

  async function loadPreference() {
    if (!userId) return;
    const toggle = statusNode()?.querySelector("#danyPresenceEnabled");
    try {
      const { data, error } = await db.from("user_presence_sessions")
        .select("is_visible").eq("session_id", sessionId).maybeSingle();
      if (error) throw error;
      enabled = data ? data.is_visible !== false : true;
      if (toggle) toggle.checked = enabled;
    } catch (error) {
      console.warn("Dany presence preference read failed:", error);
      if (toggle) toggle.checked = enabled;
    }
  }

  function relativeLastSeen(value) {
    if (!value) return "آخرین بازدید در دسترس نیست";
    const elapsed = Math.max(0, Date.now() - new Date(value).getTime());
    if (elapsed < ONLINE_WINDOW_MS) return "آنلاین";
    const minutes = Math.floor(elapsed / 60000);
    if (minutes < 60) return "آخرین بازدید " + minutes + " دقیقه پیش";
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return "آخرین بازدید " + hours + " ساعت پیش";
    return "آخرین بازدید " + new Date(value).toLocaleDateString("fa-AF");
  }

  async function getStatuses(ids) {
    const unique = [...new Set((ids || []).filter(Boolean))];
    if (!unique.length || !userId) return {};
    const { data, error } = await db.from("user_presence_sessions")
      .select("user_id,last_seen_at,is_visible").in("user_id", unique)
      .eq("is_visible", true).order("last_seen_at", { ascending: false });
    if (error) throw error;
    const latest = {};
    (data || []).forEach(row => {
      if (!latest[row.user_id] || new Date(row.last_seen_at) > new Date(latest[row.user_id].last_seen_at)) latest[row.user_id] = row;
    });
    const result = {};
    unique.forEach(id => {
      const row = latest[id];
      result[id] = row ? {
        online: Date.now() - new Date(row.last_seen_at).getTime() < ONLINE_WINDOW_MS,
        label: relativeLastSeen(row.last_seen_at),
        lastSeenAt: row.last_seen_at
      } : { online: false, label: "وضعیت حضور پنهان است", lastSeenAt: null };
    });
    return result;
  }

  async function decoratePresence() {
    const elements = document.querySelectorAll("[data-user-id], [data-profile-id]");
    const ids = [...new Set([...elements].map(el => el.getAttribute("data-user-id") || el.getAttribute("data-profile-id")).filter(id => id && id !== userId))];
    if (!ids.length) return;
    try {
      const statuses = await getStatuses(ids);
      elements.forEach(el => {
        const id = el.getAttribute("data-user-id") || el.getAttribute("data-profile-id");
        if (!id || !statuses[id]) return;
        let badge = el.querySelector(":scope > .dany-presence-badge");
        if (!badge) {
          badge = document.createElement("small");
          badge.className = "dany-presence-badge";
          badge.setAttribute("aria-live", "polite");
          el.appendChild(badge);
        }
        badge.textContent = statuses[id].label;
        badge.classList.toggle("is-online", statuses[id].online);
      });
    } catch (error) {
      console.warn("Dany presence display failed:", error);
    }
  }

  async function start(user) {
    if (!user?.id || typeof db === "undefined") return;
    if (userId === user.id && timer) return;
    if (startPromise && userId === user.id) return startPromise;
    stop();
    const current = generation;
    userId = user.id;
    try {
      sessionId = getSessionId(user.id);
    } catch (error) {
      userId = null;
      setStatus("ساخت شناسه امن نشست ممکن نشد؛ مرورگر یا HTTPS را بررسی کنید.");
      console.warn("Dany presence secure session ID unavailable:", error);
      return;
    }
    const run = (async () => {
      await loadPreference();
      if (current !== generation || userId !== user.id) return;
      await heartbeat();
      if (current !== generation || userId !== user.id) return;
      timer = setInterval(heartbeat, HEARTBEAT_MS);
      document.addEventListener("visibilitychange", heartbeat);
      window.addEventListener("pagehide", heartbeat);
      if (channel) db.removeChannel(channel);
      channel = db.channel("dany-presence-refresh").on("postgres_changes", {
        event: "*", schema: "public", table: "user_presence_sessions"
      }, decoratePresence).subscribe();
      await decoratePresence();
      if (window.MutationObserver) {
        observer = new MutationObserver(() => {
          if (!decoratePresence.pending) {
            decoratePresence.pending = true;
            requestAnimationFrame(() => {
              decoratePresence.pending = false;
              decoratePresence();
            });
          }
        });
        observer.observe(document.getElementById("app") || document.body, { childList: true, subtree: true });
      }
    })();
    startPromise = run;
    try { await run; }
    finally { if (startPromise === run) startPromise = null; }
  }

  function stop() {
    generation++;
    if (timer) clearInterval(timer);
    timer = null;
    if (observer) observer.disconnect();
    observer = null;
    document.removeEventListener("visibilitychange", heartbeat);
    window.removeEventListener("pagehide", heartbeat);
    if (channel && typeof db !== "undefined") db.removeChannel(channel);
    channel = null;
    userId = null;
    sessionId = null;
    startPromise = null;
  }

  window.getDanyPresenceStatuses = getStatuses;
  window.refreshDanyPresence = decoratePresence;
  window.addEventListener("dany:settings-open", statusNode);
  if (typeof db !== "undefined" && db.auth) {
    db.auth.onAuthStateChange((_event, session) => {
      queueMicrotask(() => {
        if (session?.user) start(session.user);
        else stop();
      });
    });
  }
  document.addEventListener("click", event => {
    if (event.target.closest('[onclick*="generalSettings"]')) setTimeout(statusNode, 0);
  });
  const style = document.createElement("style");
  style.textContent = ".dany-presence-settings{margin-top:18px;padding:16px;border:1px solid var(--dany-border,#ddd);border-radius:15px;background:var(--dany-input,#f8fafc)}.dany-presence-toggle{display:flex!important;align-items:center;gap:10px;color:inherit!important}.dany-presence-toggle input{width:20px;height:20px;min-height:0!important;margin:0!important}.dany-presence-settings small{color:var(--dany-muted);line-height:1.7}.dany-presence-badge{display:inline-block;margin-inline-start:7px;color:#64748b;font-size:11px}.dany-presence-badge.is-online{color:#059669;font-weight:800}";
  document.head.appendChild(style);
})();