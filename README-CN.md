# 降临查价

《流放之路：降临》（腾讯国服）覆盖层查价工具，基于开源项目 [Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2)（MIT）二次开发。

## 和上游的区别

- **国服接入**：设置里选「腾讯国服」即可，查询走 `poe.game.qq.com`，物品与词缀数据为简体中文国服数据。
- **查价界面**：深色界面，词缀左侧为中文类型胶囊（支持切换查价作用域）、行内详情与等阶方框，右侧显示本地 Roll 评分，底部有「快速估价」和「宽松」容差开关。
- **挂单列表**：左侧小眼睛悬停即可预览装备，点击固定；支持「即刻购买」与「私聊」（国服实机验证中）；顶部显示参考估价。
- **独立发行**：自动更新指向独立 Fork（`FincerDW/Exiled-Exchange-2-CN`），配置保存在 `%APPDATA%\jianglin-chajia`，不会和上游版本互相覆盖。
- **自动同步上游**：GitHub Actions 每天自动检测上游更新；无冲突时自动跑测试并提同步 PR，有冲突时自动建 Issue 提醒。大赛季新增词缀时可在本机运行 [tools/cn-data](./tools/cn-data/README.md) 一键刷新简体数据。

## 使用

1. 运行 `JianglinChajia-<版本>.exe`。
2. 启动游戏，按 `Shift + Space` 打开覆盖层，点齿轮进入设置，在「常规」里选择「腾讯国服」。
3. 对装备按 `Ctrl + D`（自动隐藏模式）或 `Ctrl + Alt + D`（锁定模式）查价。
4. 首次提示未登录时，点「浏览器」登录腾讯官方市集，登录后点「重试」。

## 开发

构建与测试方式与上游相同，见 [DEVELOPING.md](./DEVELOPING.md)。国服简体数据更新方式见 [tools/cn-data/README.md](./tools/cn-data/README.md)。

本项目与上游作者及腾讯、Grinding Gear Games 无关，相关问题请不要反馈到上游仓库。
