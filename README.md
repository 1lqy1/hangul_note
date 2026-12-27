# HangulNote V3.0.0 · NAS 本地版

原始应用的 Firebase 登录、注册、云同步 UI 与代码已经从当前 index.html 删除（历史提交保留）。Docker 直接提供新版页面。所有原应用持久化档案写入 NAS /data/profile.json，上一份为 profile.previous.json。浏览器不再持久化学习档案。电脑、手机使用同一个 NAS 地址，页面启动读取 NAS，前台每 2 秒检查更新，切回窗口也检查；打开编辑弹窗时暂缓刷新。收到其他设备变更会更新词库、收藏、复习进度、统计和闪卡队列；正在进行的临时测验可能重新开始。并发冲突拒绝覆盖，点击 NAS 状态按钮导出未保存档案、重新读取。右上角显示版本号。

## 部署
沿用 compose.yaml，端口 18087，挂载 ./data:/data。升级前备份旧数据目录。旧 NAS profile.json 兼容；旧浏览器或 Firebase 档案不会自动迁移，需先在旧版本导出并核对。更新：
```sh
docker compose pull
docker compose up -d
```
确认右上角 V3.0.0。GitHub Actions 执行语法、HTTP、重启持久化和双浏览器同步测试，通过后构建 AMD64/ARM64 镜像。

## 注意
单用户共享档案，无认证，仅限可信局域网；不要直接暴露公网。在线 TTS、Tailwind、SheetJS 和字体仍可能依赖外网。原静态网站现在也使用 NAS API，不能独立静态部署；原网站可通过历史提交恢复。NAS 文件与 korean-vocab 不兼容，不要共享目录。
