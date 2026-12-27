(() => {
  let raw = null, revision = null, pending = null, conflict = false, ready = false, polling = false, refresh = null, modalOpen = null;
  let status = "连接 NAS…";
  function label(text, failed = false) {
    status = text;
    const el = document.getElementById("nas-status");
    if (el) { el.textContent = text; el.style.color = failed ? "#b42332" : "#557667"; }
    let warning = document.getElementById("nas-warning");
    if (failed && !warning) {
      warning = document.createElement("button");
      warning.id = "nas-warning";
      warning.style.cssText = "position:fixed;bottom:12px;left:12px;right:12px;z-index:9999;padding:14px;background:#fff0f0;color:#9b2020;border:1px solid #9b2020;border-radius:8px";
      warning.onclick = open; document.body.append(warning);
    }
    if (warning) { warning.hidden = !failed; warning.textContent = text + "（点击处理）"; }
  }
  function validate(data) {
    if (!data || !Array.isArray(data.words) || data.words.some(w => !w || typeof w !== "object" || typeof w.ko !== "string" || typeof w.zh !== "string")) throw Error("NAS 档案格式无效");
  }
  async function read() {
    const r = await fetch("/api/profile", {cache:"no-store"});
    if (r.status !== 200 && r.status !== 404) throw Error("HTTP " + r.status);
    const rev = r.headers.get("ETag");
    if (!rev) throw Error("缺少档案版本");
    const body = r.status === 404 ? null : await r.text();
    if (body !== null) validate(JSON.parse(body));
    return {rev, body};
  }
  async function init() {
    const main = document.querySelector("main");
    main.inert = true;
    try {
      const data = await read();
      raw = data.body; revision = data.rev; ready = true;
      label("NAS 已连接"); main.inert = false; return true;
    } catch (e) {
      label("读取失败：" + e.message + "，请刷新重试", true); return false;
    }
  }
  function persist() {
    if (!pending || conflict || !ready) return false;
    try {
      const req = new XMLHttpRequest();
      req.open("POST", "/api/profile", false);
      req.setRequestHeader("Content-Type", "application/json");
      req.setRequestHeader("If-Match", revision);
      req.send(pending);
      if (req.status === 409) {
        conflict = true;
        label("其他设备已修改，请导出当前档案后重新读取 NAS", true);
        return false;
      }
      if (req.status !== 200) throw Error("HTTP " + req.status);
      const next = req.getResponseHeader("ETag");
      if (!next) throw Error("缺少保存确认");
      revision = next; raw = pending; pending = null;
      label("NAS 已保存"); return true;
    } catch (e) { label("保存失败：" + e.message + "，请重试", true); return false; }
  }
  function save(data) {
    pending = JSON.stringify(data);
    if (!ready || conflict) { label("尚未保存，请处理档案冲突", true); return false; }
    return persist();
  }
  async function poll(force = false) {
    if (!ready || polling || pending || conflict || (!force && (document.hidden || modalOpen?.()))) return;
    polling = true;
    const startingRevision = revision;
    try {
      const data = await read();
      if (revision !== startingRevision || pending || conflict || (!force && (document.hidden || modalOpen?.()))) return;
      if (data.rev !== revision) {
        if (data.body === null) { label("NAS 档案不存在，请检查数据目录", true); return; }
        raw = data.body; revision = data.rev;
        refresh?.();
        label("NAS 已同步");
      } else label("NAS 已同步");
    } catch (e) { label("同步失败：" + e.message, true); }
    finally { polling = false; }
  }
  function watch(callback, isModalOpen) {
    refresh = callback; modalOpen = isModalOpen;
    setInterval(() => poll(), 2000);
    window.addEventListener("focus", () => poll());
    document.addEventListener("visibilitychange", () => { if (!document.hidden) poll(); });
  }
  function download(data) {
    if (!data) { alert("没有可导出的档案"); return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], {type:"application/json"}));
    a.download = "hangul-note-profile.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function open() {
    const choice = prompt(status + "\n1：立即同步 / 重试保存\n2：下载当前完整档案 JSON\n3：重新读取 NAS（放弃未保存修改）");
    if (choice === "1") { if (conflict) alert("请先导出当前档案，再选择重新读取"); else if (pending) persist(); else if (!ready) location.reload(); else poll(true); }
    if (choice === "2") download(pending || raw);
    if (choice === "3" && confirm("重新读取 NAS？未保存修改将丢失。")) { pending = null; location.reload(); }
  }
  window.addEventListener("beforeunload", e => { if (pending) { e.preventDefault(); e.returnValue = ""; } });
  window.NASStorage = {init, get: () => raw, save, watch, open};
})();
