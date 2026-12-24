# Coco & Fuzzy · 2026 Film Rolls

[首页](https://cocos-film-roll.vercel.app/) 默认打开 [Coco](https://cocos-film-roll.vercel.app/coco)。点击标题可以切换到 [Fuzzy](https://cocos-film-roll.vercel.app/fuzzy)，地址栏同步更新。

使用 Node.js 22 和 pnpm 10。

```sh
pnpm install --frozen-lockfile
pnpm dev --host 127.0.0.1
pnpm build
pnpm preview
```

首次运行需要联网。选片清单在 `src/film.json` 和 `src/fuzzy.json`。仓库不保存个人照片和视频。构建时，`build-rolls.mjs` 从已发布的 Fuzzy 站点下载清单内的媒体、字体和胶卷图，校验 SHA-256 后缓存在 `.media/`。更换媒体时请同步更新资源地址和校验值。

Vercel 从 main 分支运行 `pnpm run build`。Vite 使用 `vite.rolls.ts` 编译源码，`routes.mjs` 生成两个入口并仅复制清单内的资源和音乐说明页。发布目录为 `dist/`。原有的 `vite.config.ts` 供 Figma 工作流使用。

## 播放与验收

浏览器允许时，打开任一入口会自动播放背景音乐。Coco 从 1:04 开始，Fuzzy 使用已剪辑的高光片段。如果浏览器拦截有声播放，首次触碰胶卷会重试。手动暂停后拉动胶卷应只触发机械音效。发布后请同时检查竖屏和横屏的齿孔方向，以及切换后刷新是否仍显示所选胶卷。
