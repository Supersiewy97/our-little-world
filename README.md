# Our Little World

GBA 风格的像素小镇，也是一本恋爱日记。纯静态网页：HTML5 + CSS3 + JavaScript + Phaser 3，不需要安装、登录或服务器。

## 本地运行

直接双击 `index.html` 就能玩。

要用手机测试或模拟线上环境，就开一个本地服务器：

```bash
python3 -m http.server 8123
```

然后打开 http://localhost:8123 。手机和电脑连同一个 Wi-Fi 时，手机打开 `http://电脑的局域网IP:8123`。

注意：双击打开和用 localhost 打开，浏览器视为两个地方，日记不互通。

## 操作

| | 电脑 | 手机 |
|---|---|---|
| 走路 | WASD / 方向键 | 左下角方向键 |
| 互动 | E | 右下角“互动” |
| 关闭 | Esc 或 × | × |

右上角可以切换时间（自动、白天、夜晚；自动会跟随现在几点）和音乐，音乐默认关闭。

## 日记存在哪里

- 只存在当前浏览器的 LocalStorage，不会上传。换手机、换浏览器都看不到。
- 清除浏览器资料，日记会一起消失。请用“菜单 → 导出备份”。
- 没有加密，也没有密码。能用这台设备的人就能看到。
- 同一个 `用户名.github.io` 下的所有网站共用一份储存空间，那里的其他网页代码读得到这些日记。
- 仓库里只有虚构的示例（标题带【示例】）。不要把真实资料或导出的备份放进公开仓库。

## 部署

**GitHub Pages**：把整个文件夹推到仓库 → Settings → Pages → Source 选 `Deploy from a branch` → 选 `main` 和 `/ (root)`。

**Cloudflare Pages**：连接仓库 → Framework preset 选 `None` → Build command 留空 → Build output directory 填 `/`。

## 代码结构

| 文件 | 负责 |
|---|---|
| `js/config.js` | 地图大小、速度、地点清单、各类日记的栏位 |
| `js/game.js` | Phaser 初始化、镜头、昼夜、环境动画 |
| `js/world.js` | 地图：道路、湖、花园、物件摆放 |
| `js/collision.js` | 碰撞 |
| `js/input.js` `js/player.js` | 键盘与触控、角色与同伴 |
| `js/interaction.js` | 靠近建筑的提示与互动 |
| `js/ui.js` `js/panels.js` | 对话框与像素窗口、日记和菜单页面 |
| `js/store.js` | 日记数据、备份 |
| `js/audio.js` | 音乐 |
| `js/art-*.js` | 用代码画的像素素材 |

新增地点：在 `config.js` 的 `OLW.PLACES` 加一项，在 `art-buildings.js` 画一张图，在 `world.js` 的 `ROADS` 接一条路。

## 素材与授权

- 建筑、人物、植物、地面、音乐：本项目原创，全部由代码生成，没有使用外部图片或音频。
- [Phaser 3.90.0](https://phaser.io)：MIT，见 `vendor/PHASER-LICENSE.md`。
- [Fusion Pixel 缝合像素字体](https://github.com/TakWolf/fusion-pixel-font)：SIL OFL 1.1，见 `fonts/licenses/`。
