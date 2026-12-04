# 素材来源与授权

[返回文档目录](README.md)

## 素材

游戏 © 2021 Mark Tuck，中文汉化标注为楚洋。`public/assets/` 包含原 PDF 的本地副本、裁切正背面和规则预览；背面按 PDF 的“双面长边”列镜像关系匹配。`public/assets/grove/` 的松鼠和小推车从用户提供的 `grove_tokens.pdf` 第一行前两格提取，保留原图案并去除草地底纹。背面使用同一轮廓显示空白木色。

原游戏美术及规则的权利属于其作者，不随项目代码转移。

操作音效使用 Kenney 的 [Casino Audio](https://kenney.nl/assets/casino-audio) 与 [Impact Sounds](https://kenney.nl/assets/impact-sounds)，均为 **CC0 1.0**，可免费商用，无强制署名要求。当前使用 32 段录音约 285 KB，随项目本地提供；落牌使用 70–80 ms 的单次纸牌落点，拿骰使用更清楚的 80 ms 单次触碰。完整来源、片段处理、材质映射和原始授权见 [`public/assets/audio/README.md`](../public/assets/audio/README.md)。保留原有「操作音效」开关，关闭会立即停止播放。单颗与多颗投骰各播放一次对应录音，避免按骰数叠加。

## 公共组件

新增图像来自 Kenney Boardgame Pack v2，采用 CC0，可免费商用、修改与再分发。来源与原始授权见[公共素材说明](../public/assets/shared/README.md)。固定牌位为工坊组件。

各游戏的素材提取与规则来源另见[游戏文档](README.md#游戏文档)。

## 王国兴亡录

卡牌、贴纸和中文规则的来源是用户提供的本地《【繁中图包】传承类solo游戏 王国兴亡录》；牌图位于包内 `Mods/Images`，正背面的配对依据包内 `Mods/Workshop/WGXWL.json`（Tabletop Simulator 存档 v13.3）。繁中规则书署名为中文翻译 KK、排版冰山、校对猴仔／賈晨。繁中扫描与[官方英文规则第二版](https://fryxgames.se/wp-content/uploads/2023/12/FK-Rules-2nd-edition.pdf)并非同一版规则；另见 [FryxGames 发行页](https://fryxgames.se/product/kingdom-legacy-feudal-kingdom/)。

提取范围包括 #00–#139 的双面组件（#00 引导牌、#139 无印刷编号的尾挡）、两页规则图（`rules-01.webp` 和 `rules-02.webp`）、贴纸 1–8、10、11、13K、16，以及 X1、X2 辅助标记。#136–#138 为盒内可选扩展；扩展流程不自动执行。#69 以 TTS 存档中替代状态 1 对应的牌面为正面，不沿用默认翻面状态。未提取盒绘、盒面计分图及 TTS 教程截图。卡牌批注用于记录贴纸使用，不会修改原图。

如已有可在本地使用的源包，可从项目根目录运行[提取脚本](../scripts/extract-kingdom-legacy.py)（需要 Python 3.10+ 和 Pillow 9.1+）。参数可填源包根目录、`Mods` 或 `Mods/Images`。脚本只读本地源包，不下载图片；图片生成到 `public/assets/kingdom-legacy/`，并写出[卡牌素材清单](../src/games/kingdom-legacy-assets.js)。

```powershell
python scripts/extract-kingdom-legacy.py '<源包根目录>'
```

原游戏、美术、规则及翻译的权利归各权利人。繁中图包及其提取图片的公开分发授权未核实，不属于公共组件的 CC0 授权范围。获得权利人许可前，不要将繁中图包、从中提取的卡牌与规则图、贴纸或含这些图片的预览一并公开分发。游玩范围见[王国兴亡录游戏文档](games/kingdom-legacy.md)。

## 迷你地下城

中文素材来自用户提供的本地包《迷你地下城基础+扩展 个人汉化by无痕》。牌图位于包内 `Mods/Images`，牌面及组件关系依据包内 `Mods/Workshop/674962747.json`。对应的 Tabletop Simulator [创意工坊条目](https://steamcommunity.com/sharedfiles/filedetails/?id=674962747)由 Thels 发布；[变更日志](https://steamcommunity.com/sharedfiles/filedetails/changelog/674962747)记录了 2017-05-24 更新至 v1.5、2018-05-12 重传图片。这是 TTS 条目的更新记录，不是再分发许可，也不代表本地包内的每个文件都是同一版本。

游戏由 Chris Cieslik 设计，Asmadi Games 发行。游玩模块使用基础版与《暗影森林》的桌面组件，以及推广英雄卡莲娜（Caliana）和推广地城凤凰之巢（Phoenix's Den），不收录《深渊》或四人流程。规则出处及游玩范围见[迷你地下城游戏文档](games/one-deck-dungeon.md)。

伤害、药剂、中毒、时间和首领伤害标记取自同一 TTS 存档中各标记袋的贴图，保留透明轮廓。用于手动遮盖的地城牌复用素材包的第三层牌面和首领背面，回合参考牌沿用包内原图。

如已有可在本地使用的源包，可从项目根目录运行[提取脚本](../scripts/extract-one-deck-dungeon.py)，指定源包根目录或包内的 `Mods` 目录。加 `--check` 可核对已生成的文件。

```powershell
python -B scripts/extract-one-deck-dungeon.py '<源包根目录>'
```

原游戏美术、规则、中文翻译及其他素材权利归各权利人，不在公共组件的 CC0 授权范围内。公开分发授权未核实；获得许可前，不要公开分发汉化源包、提取的图片或含这些图像的封面、缩略图、桌面预览和构建产物。

## 阿勒农场

基础版中文板图与地块来自用户提供的本地《阿勒农场大盒版 - 中文》TTS 图包。可用[素材提取脚本](../scripts/extract-fields-of-arle.py)从该包的 `Mods/Images` 重建 WebP 和游戏素材清单（需 Pillow）。若相邻的本地 `Workshop` 存档及缩略图存在，脚本会核对组件对应关系并使用缩略图里的封面；脚本不联网。

```powershell
python -B scripts/extract-fields-of-arle.py '<本地图包的 Mods/Images 目录>'
python scripts/generate-previews.py
```

原版美术和汉化素材的公开分发授权未核实；取得权利人许可前，不要公开分发源图、提取图、含这些图片的预览或构建产物。玩法和规则来源见[阿勒农场游戏文档](games/fields-of-arle.md)。

## 魔法骑士

本地中文牌面来自用户提供的《魔法骑士中文版（SOS喵星人汉化勘误版V1.2）》。[导入脚本](../scripts/import-mage-knight-assets.py)根据同包内的 Tabletop Simulator 工作坊存档与牌面图集，拆分英雄、行动、法术、神器、部队、技能、战术、地图、敌人和遗迹等图像；导入过程不联网。[游戏文档](games/mage-knight.md#导入本地汉化牌图)列有命令。

原版作者 Vlaada Chvátil，发行商 WizKids。原游戏美术和汉化素材的再分发授权未核实。导入图片和清单仅保存在被 Git 忽略的本地素材目录，不进入默认静态构建和存档。公开广场使用[工坊自绘封面](../public/assets/mage-knight/cover.webp)及其[缩略图](../public/assets/previews/mage-knight/cover.webp)，未使用原版或汉化图像。

## 图片加载

作品广场使用 `public/assets/previews/` 下的独立 WebP 缩略图，宽度最多 256 像素；首批封面优先加载，其余延迟加载。游戏桌面与导出存档仍使用原始高清素材。卡牌先加载当前可见的一面，首次翻面时再加载另一面；已加载的图片继续复用浏览器缓存。

缩略图和轻量游戏目录可用 `python scripts/generate-previews.py` 重新生成（需要 Pillow）。

体积超过 250 KiB、长边超过 1600 像素的内置版图同时生成最长边 1600 像素的普通版本，放在 `public/assets/previews/boards/`。桌面根据版图实际显示尺寸、缩放和屏幕像素密度选择版本；放大后加载高清原图，解码成功再替换，避免显示空白。预览文件读取失败会回退原图。素材面板使用普通版本，查看大图仍使用原图。

普通版图只用于显示，项目资料、草稿、导入导出及规则坐标均保留原始素材路径与尺寸。自定义图片直接使用原文件。
