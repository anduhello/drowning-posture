<p align="center">
  <img src="docs/readme/banner.svg" width="100%" alt="溺水请注意 Drowning Posture：一只会提醒你抬头的桌面小鱼">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-0e7c86?style=flat-square&logo=react&logoColor=white" alt="React">
  <img src="https://img.shields.io/badge/MediaPipe-本地追踪-07303e?style=flat-square" alt="MediaPipe">
  <img src="https://img.shields.io/badge/Three.js-水族箱-07303e?style=flat-square&logo=threedotjs&logoColor=white" alt="Three.js">
  <img src="https://img.shields.io/badge/Electron-桌面小窗-07303e?style=flat-square&logo=electron&logoColor=white" alt="Electron">
  <img src="https://img.shields.io/badge/隐私-画面不上传-2a9d6e?style=flat-square" alt="画面不上传">
</p>

<h3 align="center">写代码、画图或看文档时，把「小潮」放在屏幕角落——<br>你一低头，它就开始溺水。</h3>

<p align="center">
摄像头在本机追踪头部和双肩。持续低头时，金鱼变红、下沉，并告诉你该怎么调整；<br>
坐回校准时的位置，它会重新浮回水面。提醒被做成了一场小小的航行，而不是一条弹窗。
</p>

<p align="center">
  <a href="#把小潮放到桌面上"><b>体验桌宠</b></a> ·
  <a href="#给小潮换装">更换形象</a> ·
  <a href="#布置自己的海底">收集奖励</a> ·
  <a href="#技术栈">技术栈</a> ·
  <a href="#本地启动">安装运行</a>
</p>

<p align="center"><img src="docs/readme/demo-flow.svg" width="100%" alt="坐姿状态演示：平稳航行、低头下沉、坐直浮起"></p>

<p align="center">
  <img src="docs/demo/pet.gif" width="504" alt="小潮平稳游动，低头后变成红鱼并提示轻轻抬头，坐直后回到水面">
</p>
<p align="center"><b>平稳航行　→　轻轻抬头，看向前方　→　回到水面啦！</b></p>

> 动图使用模拟坐姿数据驱动实际桌宠界面。截图使用示例存档，摄像头处于关闭状态。

<p align="center"><img src="docs/readme/features.svg" width="100%" alt="功能卡片：本地视觉追踪、桌面小窗、换装与模型、海底养成"></p>

## 把小潮放到桌面上

[安装并构建](#本地启动)后，Windows 用户双击 `启动体态桌宠.vbs` 即可打开置顶小窗。拖动标题栏就能把它放到工作区旁边。点「展开」可以看小船、实时分析和水底背包。

![完整窗口中左侧为摄像头预览，中间是航行画面，右侧显示颈肩比例、肩线和估算距离](docs/demo/overview.jpg)

<table>
<tr>
<td width="36%" align="center"><img src="docs/demo/camera.jpg" width="252" alt="选择默认摄像头并启用"></td>
<td>

1. 选择摄像头，点击「启用摄像头」，让脸和双肩完整入镜。
2. 坐到舒适、端正的位置，点「校准体态」。小窗里点「校准」。
3. 点击「固定到桌面右下角」继续工作。点「暂停」可释放摄像头。

</td>
</tr>
</table>

小船会跟着鼻尖左右移动。持续偏离校准时的坐姿，小船就会下沉。坐回原来的位置，它会重新浮起。小窗和完整窗口共用摄像头与计时，暂时离开画面也能保留进度。

## 给小潮换装

点小窗的「换装」或完整窗口的「更换桌宠」，分别为「平时」和「提醒时」选择形象。下图是默认的一对小鱼。

| 平时 · 金鱼 | 提醒时 · 红鱼 |
| :---: | :---: |
| ![平时形象预览与图片、模型导入按钮](docs/demo/normal.jpg) | ![提醒时的红鱼预览](docs/demo/alert.jpg) |

可拖入 PNG、JPG、WebP、GIF 或内嵌贴图的 GLB 模型，预览后点「应用桌宠」。只设置平时的形象，提醒时它也会下沉。每个文件最多 20 MB，保存在当前设备。

## 布置自己的海底

每累计 **5 分钟**良好坐姿，就能开一个金鱼宝箱。眨眼也有机会得到生态物品。累计航行 15 分钟解锁白色日光艇，30 分钟解锁折纸小船。

![宝箱进度、三种船舶皮肤、水底背包与眨眼次数](docs/demo/dock.jpg)

<table>
<tr>
<td width="32%"><img src="docs/demo/reward.jpg" alt="开箱获得琉金鱼"></td>
<td width="68%"><img src="docs/demo/bag.jpg" alt="背包里的鱼、水母、珊瑚、海草、礁石和探照灯"></td>
</tr>
<tr>
<td>打开宝箱，点「收下礼物」。</td>
<td>打开水底背包，选中物品后点击海底放置。再次选中可以换位置。</td>
</tr>
</table>

## 护眼提醒

护眼倒计时结束后，小潮会提醒你望向远处 20 秒。休息后点击「我已经休息好了」继续航行。

<p align="center"><img src="docs/demo/rest.jpg" width="530" alt="护眼时间到，眨眨眼，看看窗外最远的一处"></p>

## 技术栈

<p align="center"><img src="docs/readme/architecture.svg" width="100%" alt="工作原理：摄像头、MediaPipe、React 与 Three.js、Electron"></p>

| 层 | 技术 | 负责什么 |
| --- | --- | --- |
| 视觉追踪 | MediaPipe Tasks Vision | 在本机追踪头部与双肩关键点，与校准坐姿比较 |
| 网页界面 | React + Vite | 小窗与完整窗口、实时分析、背包与奖励状态 |
| 水族箱场景 | Three.js | 小船水位、GLB 船模与水下生态布置 |
| 桌面端 | Electron | 置顶小窗与本地 HTTP 服务（48761 端口） |
| 素材 | Blender 源文件 · Paper Tide 纸艺精灵 | 三艘船模型与六种生态奖励插图 |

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

只开发网页时，在 `posture-monitor` 中运行 `pnpm dev`，访问终端给出的 localhost 地址。不要直接双击 HTML 文件；摄像头需要安全上下文。网页小窗依赖浏览器的文档画中画支持，普通弹窗不能保证置顶。桌面版使用本机 48761 端口，和浏览器开发版的存档分开。

网页端使用 React、MediaPipe 和 Three.js 实现本地视觉追踪与水族箱，桌面端使用 Electron 管理置顶小窗。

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
