# Hyperbolic Bugma

《バグと魔法使い》（Bug 与魔法使）的双曲几何规则推广。本项目将正方形棋盘改为双曲平面上的正则铺砌 `{4,5}`，保留推心、心列与战斗机制，利用曲率产生传动、换向、断心与远程夺心等新的谜题。

<p align="center"><img src="assets/readme-gameplay.png" alt="交错心门实机画面" width="680"></p>

## 游玩

下载 [index.html](index.html) 并在浏览器中打开即可离线游玩，无需安装依赖或启动服务器。

内置 36 张正式关卡及 5 个规则试验，支持触屏、撤销与重做、内置解法演示、最少步数记录及 JSON 存档的导入与导出。

| 操作 | 键位 |
| --- | --- |
| 移动 | 方向键、WASD 或点击相邻格 |
| 撤销／重做／重开 | Z／Y／R |
| 提示 | H |
| 切换镜头跟随／暂停 | M／Esc |
| 旋转镜头／归位 | Q、E／空格 |
| 自由观察 | 鼠标拖拽、滚轮缩放 |
| 单步回放 | N（启用单步模式后） |

移动方向始终相对于角色。设置中的游玩辅助可查看关卡解法。

## 战斗演示

<p align="center"><img src="assets/readme-battle.webp" alt="断命换血前四步战斗演示" width="460"></p>

## 演示视频

- [内置关卡演示](https://www.bilibili.com/video/BV1fUkCz2ERV)

## 构建

修改源码、关卡或素材后，使用 Python 3.10+ 运行 `python build.py`，即可重新生成独立的 `index.html`。构建仅依赖 Python 标准库。

## 计算复杂度

[复杂度证明](https://github.com/4454aa/hyperbolic-bugma-complexity)

## 原作与致谢

- 原作及美术：[フシギ](https://x.com/futhigi)
- 原作：[バグと魔法使い](https://www.dlsite.com/maniax/work/=/product_id/RJ01195085.html)
- 参考：[4454aa/Bugma](https://github.com/4454aa/Bugma) 非官方 HTML5 移植版

本项目是非官方规则推广，仅用于学习与研究。原作素材权利归原作者所有。
