# The Queen’s Mouse Patrol 卡牌素材

这 12 张正面和 1 张共用背面来自用户提供的本地 PNP 文件 `The_Queen's_Mouse_Patrol_(12_Patrols_Retheme).pdf`。原 PDF 未纳入项目，也未随素材附带许可或授权证明。公开发布、部署或再分发这些图像前，需取得权利人授权。

## 复现

在项目根目录运行（将路径替换为本地原件）：

```powershell
uv run --no-project scripts/extract-mouse-patrol.py "D:\Art\PNP\The_Queen's_Mouse_Patrol_(12_Patrols_Retheme).pdf"
```

追加 `--check` 可重新编码并逐字节核对现有输出，不写文件。源文件的 SHA-256 为 `5614ef02a4bef3ba6dad8df4d38b2c947000621f240d45a18bf440bfe449690e`。

正面按 PDF 第 1 页九格、第 3 页三格的印刷顺序（横向优先）提取；共用背面取第 2 页左上格，与第 4 页对应裁区的解码像素一致。原稿是约 300 dpi 的整页栅格，直接从嵌入图像裁切，不缩放；在原裁线内缩 4 像素避开印刷裁切标记。输出统一为 742 × 1031 像素。
