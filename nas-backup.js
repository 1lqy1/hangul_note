(() => {
  const key = "hangulnote_v3_data";
  const panel = document.createElement("div");
  panel.style.cssText = "position:fixed;bottom:12px;right:12px;z-index:1000;background:white;border:1px solid #EAE4DC;border-radius:12px;padding:8px;box-shadow:0 3px 12px #0002;font:14px system-ui;color:#2C3345";
  const toggle = document.createElement("button");
  toggle.textContent = "NAS 档案";
  const controls = document.createElement("div");
  controls.hidden = true;
  toggle.onclick = () => { controls.hidden = !controls.hidden; };
  panel.append(toggle, controls);
  const status = document.createElement("div");
  status.setAttribute("role", "status");
  const button = (title, action) => {
    const b = document.createElement("button");
    b.textContent = title;
    b.style.cssText = "display:block;padding:8px;text-decoration:underline";
    b.onclick = async () => {
      b.disabled = true;
      try { await action(); }
      catch (e) { status.textContent = e.message; }
      finally { b.disabled = false; }
    };
    controls.append(b);
  };
  button("备份当前学习档案", async () => {
    if (!confirm("将当前浏览器学习档案保存到 NAS？已有 NAS 备份将被替换。")) return;
    const raw = localStorage.getItem(key) || localStorage.getItem("hangulnote_v2_data");
    if (!raw) throw Error("当前浏览器没有可备份的学习档案");
    const data = JSON.parse(raw);
    if (!Array.isArray(data.words)) throw Error("学习档案格式无效");
    const r = await fetch("/api/profile", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(data)});
    if (!r.ok) throw Error("NAS 备份失败：" + r.status);
    status.textContent = "NAS 备份成功";
  });
  button("从 NAS 恢复档案", async () => {
    if (!confirm("恢复将覆盖当前浏览器档案。请先导出或保存本地资料；若 Firebase 已登录，请先退出云同步，避免覆盖云端数据。继续？")) return;
    if (window.CloudSync?.isLoggedIn()) throw Error("请先退出 Firebase 云同步");
    const r = await fetch("/api/profile", {cache:"no-store"});
    if (!r.ok) throw Error(r.status === 404 ? "NAS 尚无备份" : "读取失败：" + r.status);
    const data = await r.json();
    if (!Array.isArray(data.words)) throw Error("备份格式无效");
    const previous = localStorage.getItem(key);
    if (previous) localStorage.setItem("hangulnote_before_nas_restore", previous);
    localStorage.setItem(key, JSON.stringify(data));
    location.reload();
  });
  controls.append(status);
  document.body.append(panel);
})();
