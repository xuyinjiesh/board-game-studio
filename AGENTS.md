# 桌游工坊开发指南

## 本地开发与验证

- 使用 Node.js 20.11+。项目使用浏览器原生 JavaScript（ES modules）、HTML 和 CSS，无需安装第三方运行时依赖。GitHub Actions 使用 Node.js 22。
- `npm run dev` 启动本地服务，默认地址为 `http://127.0.0.1:5173`。端口冲突时通过 `PORT` 指定其他端口。
- `npm test` 运行 Node.js 内置测试。可先用 `node --test tests/<模块>.test.js` 验证相关行为。修改界面或交互时，在浏览器走一遍受影响的流程。
- `npm run build` 生成静态站点 `dist/`。修改部署或资源路径时，验证默认根路径和 GitHub Pages 子路径（`BASE_PATH=/board-game-studio/`，保留末尾斜杠）。`dist/`、`tmp/` 和 `output/` 是本地产物目录，无需提交。

## 模块与状态

- `src/main.js` 是首页入口，`src/plaza.js` 管理作品广场，`src/app.js` 管理工作台。进入游玩或编辑时才加载工作台，通过 `src/game-registry.js` 按需加载游戏。`src/projects.js` 会一次加载所有游戏，供离线生成和测试使用，避免在浏览器入口导入它。
- `src/model.js` 管理通用物件、牌堆、开局与导入校验。专用规则及开局逻辑放在 `src/games/`，通过游戏模块接口接入。开局随机化沿用现有 `random` 参数，便于用固定种子复现测试。
- `src/project-session.js` 管理开局、复制、导入与旧存档迁移，`src/project-store.js` 将草稿与游玩进度分开存入 IndexedDB。修改数据结构时兼顾旧存档、已有开局方案及 JSON 导入导出，保留已有物件和素材 ID 的含义。
- 修改牌堆、拖放或游戏操作时，沿用现有模型与历史记录入口，并检查牌序、正反面和撤销／重做是否符合预期。

## 内置游戏与素材

1. 在 `src/games/` 实现游戏模块及 `create()`，在 `src/game-registry.js` 注册动态加载入口，并将游戏加入 `src/projects.js` 的 `examples`。在 `src/game-catalog.js` 补齐广场分类与难度信息。各处使用同一个稳定的游戏 ID。
2. 将公开素材放在 `public/assets/`，记录来源和授权。存档中的内置路径保留 `/assets/`，在运行时通过 `src/asset-url.js` 的 `assetUrl()` 或 `assetHTML()` 适配站点目录。
3. 接入游戏，或修改标题、简介、封面、首批展示卡牌或版图后，运行 `python scripts/generate-previews.py`（需要 Pillow）。一并更新脚本生成的 `src/example-catalog.js`、`src/board-previews.js` 和 `public/assets/previews/` 中受影响的文件。
4. 随用户可见的功能变化更新相关中文文档。新增内置游戏时，在 `README.md` 和 `docs/README.md` 补充入口，并在 `docs/games/<游戏 ID>.md` 说明玩法辅助、手动结算范围和素材来源。

更多细节见[架构与扩展](docs/architecture.md)、[素材来源与授权](docs/assets.md)和[部署说明](docs/deployment.md)。
