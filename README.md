# 西班牙语高阶训练中心

[下载 Mac 和 Windows 版](https://github.com/ZongkiLok/siele-mock-system/releases/tag/v1.1.0)

这是独立制作的西班牙语练习工具，与 SIELE 官方无隶属关系。此分支和对应安装包仅提供模拟练习，不包含真实题库、录音文件或个人学习记录。模拟题及参考答案可能有误，成绩仅供练习参考。

## 启动

- macOS 适用于 Apple 芯片和 Intel。打开 DMG，把 SIELE Classroom 拖到“应用程序”，从那里启动。
- Windows 10/11 x64 使用便携 EXE，双击启动，无需安装 Node.js。
- 启动后默认浏览器会打开 http://127.0.0.1:18786/ 。使用同一个浏览器和用户配置可保留进度。关闭全部学习标签后，本地服务约十分钟后退出。
- 两个平台均未进行商业代码签名。Mac 版仅有本地签名，未经 Apple 公证。系统可能提示未知开发者。可先核对 SHA256SUMS.txt，或下载本次 Release 的源码，解压后直接打开 site/index.html。直接打开网页时部分浏览器会限制麦克风权限，学习记录也与启动器分开。

## 怎么练习

从“资料/题库”进入完整模拟，沿用套题编号 03 至 15。13 套合计 494 道阅读题、416 道听力题、26 道写作任务、65 道口语任务。另有 8 篇原创长文、50 道专项写作任务、30 张复习卡及 6,150 条分级词汇。

启动时自动检测本地西语声音。没有可用声音或系统朗读失败时，自动启用随程序安装的离线合成器，无需联网、管理员权限或另外安装语音包。内置声音偏机械。口语录音由浏览器在本机处理，需要保留时点击下载。学习记录可在“资料/题库”导出。

## 源码与许可

使用 Go 1.23 或更新版本。macOS 安装 Xcode 命令行工具后运行 `./build.sh` 生成两个平台的文件。启动器仅提供内嵌网页和本机状态检查，没有上传接口。自有代码保留 MIT 许可。内置 [meSpeak 2.0.2](https://www.npmjs.com/package/mespeak/v/2.0.2)（Norbert Landsteiner、Mikola Lysenko，基于 speak.js 与 eSpeak）及其西语规则使用 GNU GPL，组合发行遵循 [GPL v3](site/vendor/COPYING.txt)。浏览器封装包含原包的 src/ESpeak.js、src/index.js、配置与西语规则。

词库中文释义来自[中文维基词典贡献者](https://zh.wiktionary.org/wiki/Category:西班牙語詞元)，经 [Kaikki.org](https://kaikki.org/zhwiktionary/) 提取、简繁转换、节选、调整词性和补写常用义。词库按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 分享。输入对应西语词头可查看原词条及页面历史。难度参考[塞万提斯学院课程计划](https://cvc.cervantes.es/ensenanza/biblioteca_ele/plan_curricular/indice.htm)、[wordfreq](https://github.com/rspeer/wordfreq) 和 [FrequencyWords](https://github.com/hermitdave/FrequencyWords) 估算，并非官方分级。
