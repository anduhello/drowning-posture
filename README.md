# 溺水请注意 · Drowning Posture

把坐姿提醒变成一艘小船的航行游戏。React + MediaPipe + Three.js 实现本地视觉追踪和水族箱，Electron 提供可置顶、可恢复的桌面小窗口。

## 本地启动

安装 Node.js 22.12 或更新版本，以及 pnpm。在仓库根目录运行：

```powershell
cd posture-monitor
pnpm install --frozen-lockfile
pnpm build
node src/postureMath.test.mjs
cd ../desktop-posture
pnpm install --frozen-lockfile
pnpm start
```

构建生成根目录的 `posture-monitor-dist`。安装依赖并构建后，Windows 用户也可以双击根目录的 `启动体态监视器网站.vbs` 打开完整窗口，或 `启动体态桌宠.vbs` 打开桌面小窗。

只开发网页时，在 `posture-monitor` 中运行 `pnpm dev`，访问终端给出的 localhost 地址。不要直接双击 HTML 文件；摄像头需要安全上下文。网页版本的置顶能力受浏览器限制，桌面模式请使用 Electron。

## 玩法

1. 选择摄像头，保证眼睛、鼻尖和双肩可见，不需要拍到手腕。
2. 保持舒适端正坐姿，点击校准。眼距归一化的颈部、肩部比例作为个人基线。
3. 小船跟随鼻尖移动；持续偏离基线时下沉，恢复后浮起。
4. 良好坐姿累计奖励宝箱，布置海底生态，解锁三种船舶皮肤。
5. 使用固定到角落与恢复完整窗口功能，或暂停监测。

## 隐私与限制

摄像头帧和关键点在本机处理，代码不上传摄像头画面。校准和游戏进度使用本地存储。此仓库不包含温室网站的私人日记、财务数据、账号密钥或用户照片。

这是坐姿提醒与交互作品，不是医疗诊断工具。单个 RGB 摄像头不能精确测量头部到电脑的厘米距离，也不能保证准确判断真实脊柱弯曲；光照、遮挡、机位和转头会影响结果。比例归一化降低远近变化影响，但不意味着完全没有误判。

## 文件

- `posture-monitor/`：网页源码、MediaPipe 模型与 WASM、GLB 船模。
- `desktop-posture/`：Electron 置顶窗口和本地 HTTP 服务。
- `boat-sources/`：三艘船的 Blender 源文件。
- `assets/projects/`：游戏奖励插图。
- `posture-monitor/public/paper-tide/`：Paper Tide 水下背景与 512px 透明精灵。六种生态奖励现在直接使用这些手绘纸艺素材，而不是代码几何体；素材包附带的 `README.txt` 保留在目录中。

公开源码不等于已经上线网页，也不等于提供打包好的桌面安装包。第三方库、模型和素材仍遵循各自许可；公开展示不自动授予素材再分发许可。发布者应确认上传素材的来源和使用权。
