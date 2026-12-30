# BG3VTT 源码

本仓库是 V9 公开开发版。先阅读 README.md 并运行 npm ci 和 npm run prepare-local。仅维护桌面 EXE 与浏览器玩家端。旧 main.js、module.json、Foundry 世界与旧发布包保留归档，不再维护 FVTT 版本。

- desktop/Program.cs 是 WebView2 宿主。desktop/app.js 管房间、存档和 GM，online.js、relay.cjs、player/ 管联机。复用同一个 public/ HUD。
- room-catalog.js、scene/runtime.js 和 scene/ 负责场景。engine.js 的 createRoom 裁决动作、时间、待处理选项与过滤后的 packet。rules.js、book.js、sight.js、public/game.js、public/tactics.js 负责规则。public/view.js 负责地图和动画。
- 不信任玩家提交的角色 ID、消耗豁免或伤害。只信宿主的连接身份。禁止向玩家发送全量快照。密钥不得打包，勿触碰 three/、studio/art/ 的内容。
- 仅在 Windows 发布时打包。保留旧版，运行 desktop/build.ps1 并明确给出新的 -Output 路径。用户负责试玩，未另行要求不启动游戏或跑游戏测试。

## Windows PC 的 SSH 连接与 BG3 素材库

- 后续缺少 BG3 素材时，直接通过 SSH 连接用户的 Windows PC，按需查找、打包并传回 Mac，无需用户手动打包。素材库入口为 `D:\bg3\AssetLibrary\index.html`，可用同目录的 `catalog.csv` 或 `catalog.js` 检索。
- 连接资料见 Mac 本机 `~/Library/Mobile Documents/com~apple~CloudDocs/0/0SSH连接说明与密钥.md`。从文末资料区将 `controller`、`known_hosts`、`ssh_config` 还原到仓库外的私有临时目录，目录权限 700，文件权限 600。配置使用相对路径，须在该目录执行 `ssh -F ./ssh_config -o BatchMode=yes pc-home hostname` 核实目标，再用 `sftp -F ./ssh_config pc-home` 传输。保留严格主机密钥校验，结束后清理临时凭据。不得打印私钥或将连接资料加入仓库、日志及交付包。
- 在 D 盘独立临时目录仅打包本次所需且有权使用的素材，保留相对路径，勿修改原素材库。传回后核对文件清单和校验值，再导入项目本地资源目录。

## 地图制作与渲染

- 新地图先做独立飞行参观地图，完成场景建模、材质、光影、自动巡游和自由飞行，生成可独立打开的预览，再接入 BG3VTT。保留独立入口，接入时复用同一套场景资源，另外配置战术网格、碰撞、视野、NPC 与互动。制作可参考工作区的《02-新地图流程模板.md》、Whorlstone 工程和 BaroviAstra 的光影与巡游方式。
- 需要 Blender 或离线渲染时，可以通过 SSH 使用用户的 Windows PC 和 RTX 4060，工作目录放在 D 盘。先核实连接、空闲显存、Blender 和 Cycles 设备，优先用 OptiX，其次 CUDA。当前 PC 的 Blender 可执行文件位于 `D:\Program Files\Blender Foundation\Blender 4.4\blender.exe`，可通过 SSH 以 `--background` 运行。记录实际渲染设备、采样、耗时和产物。SSH 凭据留在现有本机配置中，不写入仓库或交付包。

## 规则和素材复用
- 新增或修改规则前，先查 RESOURCES.md 与 resources.json，按中英文名、稳定 ID 和所属职业检查是否已有实现。旧版技能、反应和快捷栏占位名都要查。已有条目优先扩展，避免建立第二份同名结算。
- PHB 2024 数据由 tools/phb9.py 解析本机中文 PDF，生成 phb-data.js。分类、授权和通用效果在 phb.js，旧技能在 rules.js，回合、命中、路线与资源检查在 engine.js。界面使用 public/library.js 与原有 HUD。PDF 页码是此中文文件的物理页码。
- 修改法术、特性、角色、状态、装备或图标后，在仓库根目录恢复本地资源后运行 node tools/index-resources.mjs，同步 RESOURCES.md、resources.json 和 public/derived-icons.js。记录实现程度、文件、查找键和来源页码，不能把仅有说明或人工裁定写成全自动。
- 保留历史 ID，新增别名复用现有规则。已有角色不重复发放资源。不要把整份 PDF 或主持人数据放到浏览器公开目录。

