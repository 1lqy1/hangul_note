# HangulNote Docker 版 · NAS 本地持久化

Docker 页面使用 NAS 端 JSON 档案，不加载 Firebase Authentication / Firestore，不需要云登录。原始 index.html 保持不变，原网站不受影响。词库、学习记录、复习阶段、收藏、每日目标及原应用已持久化的偏好设置在每次 saveData 时通过 NAS API 写入 /data/profile.json。最近一份旧档案保存为 profile.previous.json。浏览器仅保留当前页面内存状态，不再将新档案写入 localStorage。临时测验界面状态原本就不属于持久化档案。

## 飞牛 NAS
沿用 compose.yaml、18087 端口和 ./data:/data 挂载路径。升级前备份整个 data 目录和旧版浏览器学习资料。
```sh
docker compose pull
docker compose up -d
```
首次发布或更新后需确认 GitHub Actions 成功，且 NAS 可以下载 GHCR 镜像。

## 旧数据迁移
若 NAS 已有 profile.json（包括上一版本手动备份），启动时以 NAS 档案为准。若 NAS 无档案而同源浏览器有旧版 localStorage 学习档案，会询问是否迁移；不同域名、端口或 Firebase 云端记录不会自动迁移。升级前可在旧版先同步/手动备份。升级后通过顶部 NAS 档案菜单下载旧浏览器 JSON 或当前档案。旧 localStorage 不自动删除。若已存在 NAS 档案而旧浏览器记录较新，请先分别保存并核对后再迁移，不自动覆盖。

## 多设备与故障
各设备打开或刷新页面读取同一 NAS 档案。并发写入采用 ETag 比对，过期页面无法覆盖其他设备的新档案。发生冲突时请导出未保存档案、刷新；不自动合并。保存失败会显示提示，可从 NAS 档案菜单重试或导出当前档案。正常保存采用同步 HTTP 请求，NAS 网络延迟会影响操作响应。

## 安全及限制
当前为单用户、共享档案、无身份验证，仅供可信局域网，禁止直接暴露公网。访问者可读写共享学习档案。仍使用原页面外部 CDN、字体及可选在线 TTS（在线朗读会向语音服务发送待朗读文本）；本地持久化不等于完全离线。浏览器语音和通知受设备与 HTTPS 环境限制。与 korean-vocab 使用独立数据目录。

## 自动构建
main 提交触发基础语法/HTTP/持久化/冲突测试，通过后发布 amd64/arm64 GHCR 镜像。
