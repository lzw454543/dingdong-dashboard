# 食验室叮咚渠道销售与库存看板

静态网页看板，包含销售日/月趋势、库存阶段快照、商品/仓库/时间多选筛选。

## 本地预览

直接用浏览器打开 `index.html`，或在本目录运行：

```powershell
python -m http.server 8765
```

然后访问 <http://127.0.0.1:8765/>。

## 数据更新

数据由 `tools/build_data.py` 从每周 Excel 生成到 `assets/data.js`。
更新源文件路径后运行：

```powershell
python tools/build_data.py
```

本仓库仅包含看板页面和已清洗的内嵌数据。
