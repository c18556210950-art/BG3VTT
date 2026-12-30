# BG3VTT

用于桌面跑团的虚拟桌面。这个仓库基于 V9，包含房间管理、3D 场景、回合裁决、角色与法术界面、浏览器玩家端以及 Windows WebView2 宿主。

## macOS 本地开发

安装 Git 和 Node.js 22.13 或更高版本。打开终端运行

```sh
git clone https://github.com/c18556210950-art/BG3VTT.git
cd BG3VTT
npm ci
npm run dev
```

浏览器打开 [房间管理](http://127.0.0.1:32109/desktop/index.html)。按 Ctrl+C 停止服务。开发服务只监听本机，包含主持人代码，请勿对外发布或转发这个端口。存档留在当前浏览器的本地存储，换电脑前请在房间管理页导出备份。

macOS 通过浏览器开发，未提供原生 Mac 应用。Windows EXE 的 WebView2 联机桥接和打包依赖 Windows。公开版移除了原部署的云转发配置。

## 本地资源

仓库不含商业游戏素材、规则书正文、用户存档或私有部署信息。首次启动会创建简化规则数据与占位模型。缺少素材会影响图标、贴图、规则说明和部分场景，尤其是涡石隧道。项目维护者可在首次启动前将自己有权使用的本地资源包从原电脑传到 Mac，放入下载目录，在仓库根目录执行

```sh
unzip -o ~/Downloads/BG3VTT-v9-local-assets.zip
npm run prepare-local
npm run check
```

原 Windows V9 项目可在根目录用 PowerShell 运行 `./tools/pack-local-assets.ps1`，生成上述 ZIP。脚本只收集规则数据、洞穴模型、界面和地图所需的本地文件。请核对警告，已有同名 ZIP 时不会覆盖。

解压会覆盖同名本地资源文件，请先备份自行编辑的版本。以上文件已加入 Git 忽略清单，请勿强制提交。开发脚本不会覆盖已经存在的规则数据和模型。需要自行生成 PHB 数据时，使用安装了 PyMuPDF 的 Python 环境执行 `python3 tools/phb9.py "/path/to/handbook.pdf"`。

## 源码入口

- [房间管理](desktop/app.js) 和 [房间裁决](engine.js)
- [场景目录](room-catalog.js)、[地图渲染](public/view.js) 和 [快捷栏](public/bar.js)
- [规则实现](phb.js)、[原有能力](rules.js) 和 [资源索引](RESOURCES.md)
- [玩家端](desktop/player/) 和 [Windows 宿主](desktop/Program.cs)

主持人在自由探索时选中角色按 F7 打开规则库。F10 管理房间。按 Q/E 旋转视角，R/F 调整高度。资源索引记录 V9 完整本地环境的实现情况，并非所有条目均能自动结算。

`npm run check` 静态检查模块语法、嵌套依赖和命名导出，不启动房间。修改规则前先查索引。恢复本地完整资源后再运行 `node tools/index-resources.mjs`。Windows 打包请先准备依赖，再从仓库根目录运行 `& .\desktop\build.ps1 -Output "$PWD\BG3VTT-Desktop-UI-v10-x64.exe"`，确保版本号和目标文件名未被使用。
