(() => {
  let raw = null, revision = null, pending = null, conflict = false, ready = false;
  const key = "hangulnote_v3_data";
  let status = "连接 NAS…";
  function label(text, failed = false) {
    status = text;
    const el = document.getElementById("sync-status-text");
    if (el) el.textContent = text;
    const acc = document.getElementById("account-btn-label");
    if (acc) acc.textContent = failed ? "⚠ NAS 保存异常" : "NAS 档案";
    const dot = document.getElementById("sync-dot");
    if (dot) dot.style.background = failed ? "#b42332" : "#6B9080";
    let warning = document.getElementById("nas-warning");
    if (failed && !warning) {
      warning = document.createElement("button");
      warning.id = "nas-warning";
      warning.style.cssText = "position:fixed;bottom:12px;left:12px;right:12px;z-index:9999;padding:14px;background:#fff0f0;color:#9b2020;border:1px solid #9b2020;border-radius:8px";
      warning.onclick = open;
      document.body.append(warning);
    }
    if (warning) { warning.hidden = !failed; warning.textContent = text + "（点击处理）"; }
  }
  function request(method, body) {
    // 同步请求确保学习操作返回前已获得 NAS 写入确认。
    const req = new XMLHttpRequest();
    req.open(method, "/api/profile", false);
    if (method === "POST") {
      req.setRequestHeader("Content-Type", "application/json");
      req.setRequestHeader("If-Match", revision);
    }
    req.send(body || null);
    return req;
  }
  function oldData() {
    try { return localStorage.getItem(key) || localStorage.getItem("hangulnote_v2_data"); }
    catch (_) { return null; }
  }
  function download(data, name) {
    if (!data) { alert("没有可导出的档案"); return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], {type:"application/json"}));
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function init() {
    try {
      const r = request("GET");
      if (r.status !== 200 && r.status !== 404) throw Error("读取 NAS 失败：" + r.status);
      revision = r.getResponseHeader("ETag");
      if (!revision) throw Error("NAS 未返回档案版本");
      if (r.status === 200) {
        const data = JSON.parse(r.responseText);
        if (!Array.isArray(data.words)) throw Error("NAS 档案损坏，请检查 data 目录");
        raw = r.responseText;
      } else {
        const old = oldData();
        if (old && confirm("NAS 暂无档案。是否迁移当前浏览器的原有学习记录？")) {
          const data = JSON.parse(old);
          if (!Array.isArray(data.words)) throw Error("旧档案格式无效");
          raw = old;
          pending = old;
        }
      }
      ready = true;
      if (pending && !persist()) { ready = false; return false; }
      label("NAS 本地存储");
      return true;
    } catch (e) {
      label("启动失败：" + e.message + "；未覆盖任何档案", true);
      return false;
    }
  }
  function persist() {
    if (!pending || conflict) return false;
    try {
      const r = request("POST", pending);
      if (r.status === 409) {
        conflict = true;
        label("其他设备已更新档案，请导出未保存数据后刷新", true);
        return false;
      }
      if (r.status !== 200) throw Error("HTTP " + r.status);
      const next = r.getResponseHeader("ETag");
      if (!next) throw Error("未收到保存确认");
      revision = next; raw = pending; pending = null;
      label("已保存到 NAS");
      return true;
    } catch (e) { label("NAS 保存失败：" + e.message + "；请勿关闭网页", true); return false; }
  }
  function save(data) {
    pending = JSON.stringify(data);
    if (!ready || conflict) { label("未保存到 NAS，请导出当前档案并刷新", true); return false; }
    return persist();
  }
  function open() {
    const choice = prompt(status + "\n1：重新尝试保存\n2：下载当前档案 JSON\n3：下载升级前浏览器旧档案 JSON\n4：刷新并读取 NAS 档案（可能丢弃未保存修改）");
    if (choice === "1") { if (conflict) alert("其他设备已修改，请先导出当前档案再刷新"); else if (pending) persist(); else if (!ready) location.reload(); else alert(status); }
    if (choice === "2") download(pending || raw, "hangul-note-profile.json");
    if (choice === "3") download(oldData(), "hangul-note-legacy.json");
    if (choice === "4" && confirm("确定重新加载 NAS 档案？")) location.reload();
  }
  window.addEventListener("beforeunload", e => { if (pending) { e.preventDefault(); e.returnValue = ""; } });
  window.NASStorage = {init, get: () => raw, save, open};
})();
