# HangulNote Docker 版

保留原始 index.html 及 Firebase 功能。Docker 通过 Python 标准库提供网页及可选 NAS 档案备份/恢复，不改变原网站部署方式。

## 飞牛 NAS
使用 compose.yaml，在独立项目目录运行。默认访问 http://NAS局域网IP:18087。
镜像 ghcr.io/1lqy1/hangul_note:latest，支持 amd64/arm64。
首次构建完成后，若镜像为私有，需要配置 GHCR 认证。源代码公开不代表镜像自动公开。

```sh
docker compose pull
docker compose up -d
```

## 数据与迁移
原应用使用浏览器 localStorage，网站地址或端口改变后不会自动迁移。使用原网页自带导出/导入功能，或原 Firebase 同步（需要正确的 Firebase 配置及授权域名）。Docker 版右下角 NAS 档案可手动备份当前浏览器完整学习档案，并在其他设备恢复。恢复前退出 Firebase 登录、备份本地档案。不是实时自动跨设备同步。NAS 备份保存在 ./data/profile.json，上一份为 profile.previous.json。更新保留 data 目录。不要与 korean-vocab 共用数据目录，两种数据格式不兼容。

## 限制
单用户可信局域网使用，NAS 备份 API 无登录验证，任何能够访问端口的人都能读取或覆盖共享备份。不要直接暴露到公网。原网页依赖外部 Tailwind、SheetJS、Google Fonts、Firebase、在线 TTS；Docker 化并不意味着完全离线。浏览器语音、通知及 Firebase 登录受浏览器和 HTTPS/授权域名限制。

## 更新
main 提交触发 GitHub Actions，先执行基础 HTTP 和备份恢复测试，再发布多架构镜像。NAS 端手动拉取和重建容器。
