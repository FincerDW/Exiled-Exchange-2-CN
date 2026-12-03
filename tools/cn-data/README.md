# 国服简体数据更新工具 (`cmn-Hans`)

大赛季更新（新增传奇、底材或词缀）时，在本机更新完《流放之路：降临》国服客户端后执行一次即可刷新 `renderer/public/data/cmn-Hans/`：

```powershell
cd tools/cn-data
npm install
# 可通过环境变量 POE2_CN_DIR 指定客户端安装目录
$env:POE2_CN_DIR = "C:\Game\WeGameApps\rail_apps\流放之路：降临(2002052)"
npm run sync
```

脚本只读访问客户端 `Bundles2` 静态表和 `.csd` 词缀文件，并拉取 `poe.game.qq.com/api/trade2/data/*` 公开数据，生成：
- `renderer/public/data/cmn-Hans/client_strings.js`
- `renderer/public/data/cmn-Hans/items.ndjson`
- `renderer/public/data/cmn-Hans/stats.ndjson`
- 以及对应的 `*.index.bin` 二进制索引文件
