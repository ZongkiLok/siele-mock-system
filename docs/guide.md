# 西班牙语高阶训练中心

**3.3.0 · Centro de Entrenamiento Avanzado de Español**

在首页选好今天的学习时间。系统根据到期生词、错题和近期练习安排任务。目标默认是「日常学习」，考试日期可以留空。

## 桌面版

从 [GitHub Releases](https://github.com/ZongkiLok/siele-mock-system/releases/latest) 选择对应文件。Mac 打开 DMG，把应用拖到「应用程序」。Windows x64 双击 EXE。程序会在默认浏览器打开 http://127.0.0.1:18786/ ，无需安装 Node.js。关闭页面约 10 分钟后服务会退出，重新打开应用即可恢复。升级前请先导出档案并关闭旧版页面，等旧服务退出。

Mac 包采用本机临时签名，未经过 Apple 公证。Windows 包未签名。首次运行可能出现安全提示，请先核对下载来源与 SHA256SUMS.txt。若系统不允许运行，可以使用源码版。

在「长篇阅读 → 我的导入」拖入 UTF-8 文本或 Markdown，单个文件限 1 MB。文章保存在当前浏览器的 IndexedDB 中，学习档案不含导入文章，请另存原文件。Word 解析、在线新闻与可选语法模型需要源码版。

## 源码版

- [下载 main 当前版本的 ZIP](https://github.com/ZongkiLok/siele-mock-system/archive/refs/heads/main.zip)，解压后双击 `index.html` 即可离线学习。浏览器可能限制本地文件的麦克风权限和存储。
- 在 Mac 上建议安装 [Node.js](https://nodejs.org/) 22 或更新版本，再双击 `启动学习.command`。默认浏览器将打开 http://127.0.0.1:18787/ 。关掉启动窗口会停止服务。没有 Node.js 时，启动器改用离线页面。
- 也可以在 Windows 或 Mac 的项目目录运行 `node server.js`，再打开上面的地址。核心功能无需下载 npm 依赖。

更换浏览器、端口或打开方式会切换存储空间，升级前请备份。

## 语法库

按级别、主题筛选，或输入中文、西语关键词。比如搜索 cuando，打开「时间从句的习惯和将来」，先对照 llega 和 llegue，再看结构与例句。点「只练新语境」会避开已经展示的四个例句。

「练习库」可以在本课、筛选范围、未练过、到期复习、未订正和原版语境题之间选择。选词和默写共用进度。默写核对指定形式，不能涵盖所有可接受的改写。组卷优先抽取错题、到期题和新题。每次答题后保存记录，开始另一组会替换当前未完成的题单。

分级参考塞万提斯学院的课程计划。这里的课序和级别为教学建议，例句为独立编写。生成器在本机组合有限的语境、词形和时态，语法库更新后会重新生成相应的题目。

## 练习与复盘

在「词汇库」按级别背诵，点西语词条收藏。到「复习」翻面并评价记忆情况。在「语法库」答错后，可以到「错题」订正。「动词变位」支持按人称、时态练习和变位反查。写作工作台会保存草稿，可查看历史版本。

在「SIELE」选择 Global、组合或单项，再选一组练习。限时模式按模块倒计时，听力每条最多播放两次。需要查看文字稿时请使用自由练习或听力工作台。提交后可查看答案和复盘。这里按答对项统计，听力的多选题会拆成多个计分项，不折算官方分数或 CEFR 等级。

### 听力与口语

78 个模拟听力任务使用 66 份不同的原稿和音轨。同稿复用，精听和模拟考试播放同一份文件。对话按角色换声，四人匹配题另有发言人编号提示。两种声音均为西班牙西语合成音，不能代表真实考场录音或多地口音。

在「听力」选模拟练习 03 的 Tarea 1 试听对话。默认 1 倍速，可逐句暂停、重听或调速。点「设 A 点」标记开头，听到结尾点「设 B 点」，再点「AB 循环」。展开文字稿不会中断播放。限时模拟固定为 1 倍速，最多播放两次。

口语练习首次录音需要允许浏览器访问麦克风。两次录音可以分别回放或下载，录音保存在浏览器 IndexedDB，服务器没有录音上传接口。

## 练习内容与限制

本项目独立制作，与 SIELE 官方没有隶属关系。模拟题由 AI 生成，适合熟悉答题流程。材料间有大量重复，尚未完成逐题语言审校。不能把 13 组练习当作 13 套独立、等值的考试。

| 模块 | 当前内容 |
| --- | --- |
| 模拟练习 | 编号 03 至 15，每组阅读 5、听力 6、写作 2、口语 5 个任务 |
| 阅读 | 共 494 条题目记录，按题干去重为 30 种，按题干和选项组合去重为 62 种 |
| 听力 | 共 416 条题目记录，按题干或题干与选项组合去重均为 32 种。每组 32 题，共 34 个计分项 |
| 写作 | 26 项套题任务，另有 50 项专项练习，其中 20 项附 B2、C1 两版范文 |
| 口语 | 65 项模拟任务，附 AI 参考回答 |
| 语言学习 | 8 篇原创精读、147 个语法点、1,094 道配套练习和 24 道原版语境题、6,150 条 A1 至 C1 词汇。等级为学习建议 |

## 源码版导入与联网功能

在本地服务中打开「长篇阅读 → 我的导入」，拖入 UTF-8 TXT、Markdown 或 DOCX。文本上限为 1 MB，Word 上限为 20 MB，Word 解析需要 Python 3。可以选词查义、划线、记笔记。相同文档不会重复保存，题目识别效果取决于排版。

- 内置精读和词典可以离线使用。若要在「新文章」更新新闻，在目录执行一次 `npm ci --ignore-scripts` 并重启服务。更新调用 curl 请求 [The Conversation 西语订阅源](https://theconversation.com/es/articles.atom)，取决于网络和来源可用性。默认关闭自动更新。
- 可选长句分析需要另行配置 Python 环境、spaCy 西语模型和本机翻译模型，详见 `reader-grammar.cjs` 和 `scripts/grammar.py`。未附带这些模型。缺少模型时仍可用词典，无法提供完整句法与整句翻译。

## 备份与隐私

「资料 → 保存学习档案到本机」导出包含录音和文字记录的 `.esbackup`。在目标浏览器通过「恢复档案」导入，确认后刷新。档案未加密，请自行保管。只需要文字记录时选「导出 JSON」。Node.js 版导入的文章另存于 `data/reading-imports-local.json`，更新程序前请单独备份。清除网站数据可能丢失学习记录。

当前发布文件不含真实题库、个人文章、用户录音或学习档案。请勿提交自用材料、缓存、备份或录音。

## 自行构建

在安装了 Xcode 命令行工具、Go 1.23 或更高版本和 Node.js 22+ 的 Mac 上，从干净的发布源码根目录运行 `bash desktop/build.sh`。桌面版文件生成在 `desktop/dist`。构建脚本运行资源检查，按入口引用复制网页文件，另附许可证和说明。请勿用个人版目录构建公开发行包。

## 来源和许可

听力由 [Piper](https://github.com/OHF-Voice/piper1-gpl) 的 [es_ES-sharvard-medium 双人模型](https://huggingface.co/rhasspy/piper-voices/tree/main/es/es_ES/sharvard/medium) 在本地合成。模型卡所列训练语料为 Vincent Aubanel、María Luisa García Lecumberri 和 Martin Cooke 的 [SHARVARD](https://datashare.ed.ac.uk/handle/10283/574)（[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)，[论文](https://doi.org/10.3109/14992027.2014.907507)）。本项目用自编模拟稿分角色合成，处理句间停顿、均衡音量后编码为 MP3。安装包仅包含成品音轨，不含模型、训练语料或用户录音。

自有程序代码沿用 [MIT](../LICENSE)。旧版源码保留的 [meSpeak](https://www.npmjs.com/package/mespeak/v/2.0.2) 遵循 [GPL v3](../vendor/COPYING.txt)，本版桌面安装包已移除该引擎。[conjugate-esp](../data/conjugate-esp-LICENSE.txt)、[fast-diff](../data/fast-diff-LICENSE.txt) 和 [Lucide](../data/lucide-license.txt) 的许可单独保留。阅读中的变位索引由 conjugate-esp 生成。

词汇及阅读词典中来自[中文维基词典贡献者](https://zh.wiktionary.org/wiki/Category:西班牙語詞元)的释义经 [Kaikki](https://kaikki.org/zhwiktionary/) 提取、简繁转换、筛选、补充和修订，词库按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 分享。可按西语词头查询原词条历史。分级参考[塞万提斯学院课程计划](https://cvc.cervantes.es/ensenanza/biblioteca_ele/plan_curricular/indice.htm)、[wordfreq](https://github.com/rspeer/wordfreq) 和 [FrequencyWords](https://github.com/hermitdave/FrequencyWords)。

©ZongkiLok
