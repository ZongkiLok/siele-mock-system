# SIELE B2 严格套题结构与作文学习中心修复报告

## 1. 本次问题

上一版虽然扩展到 15 套，但 set_03 到 set_15 只是“完整模块”，并没有和原始优质套题保持完全一致的考试结构。部分套题阅读只有 16 题，听力只有 15 题，不符合完整模拟考试要求。

本次修复目标是把 15 套全部统一为：

```text
阅读 38 题
听力 32 题
写作 2 题
口语 5 题
```

## 2. 标准蓝本

从现有优质套题中提取并固定蓝本。

阅读：

```text
Tarea 1：5 题，single_choice
Tarea 2：5 题，single_choice
Tarea 3：8 题，matching
Tarea 4：8 题，sentence_insertion
Tarea 5：12 题，cloze
合计：38 题
```

听力：

```text
Tarea 1：5 题，matching_cloze
Tarea 2：5 题，single_choice
Tarea 3：8 题，matching
Tarea 4：7 题，single_choice
Tarea 5：6 题，single_choice
Tarea 6：1 题，multiple_choice
合计：32 题
```

写作：2 题。  
口语：5 题。

## 3. 修改文件

- `scripts/build_15_sets.py`：固定 38/32/2/5 蓝本，新增 TTS 数据结构校验。
- `data/exam_sets.json`：15 套全部改为统一结构。
- `data/reading.json`：75 个阅读 Tarea，570 题。
- `data/listening.json`：90 个听力 Tarea，480 题，支持 `audioMode=file/tts`。
- `data/writing.json`：30 个写作任务。
- `data/speaking.json`：75 个口语任务。
- `data/audio_sources.json`：记录真实音频和机器朗读来源。
- `data/data-quality-report.md`：逐套输出 38/32/2/5 PASS。
- `js/audio-player.js`：新增 Web Speech API 机器朗读播放器。
- `js/exam-engine.js`：按 `audioMode` 调用真实音频或 TTS，套题卡片显示固定题量和音频模式。
- `css/style.css`：新增 TTS 播放控制区样式。
- `README.md`：更新严格结构和机器朗读说明。

## 4. 当前结果

- 套题数量：15
- 阅读：570 题，即 15 × 38
- 听力：480 题，即 15 × 32
- 写作：30 题，即 15 × 2
- 口语：75 题，即 15 × 5
- 数据质量错误：0
- 15 套逐套状态：全部 PASS

## 5. 听力处理

听力现在支持两种模式：

```json
"audioMode": "file"
```

用于真实本地音频，必须有 `audioPath`，并标记：

```json
"audioSourceType": "local_audio_file"
```

```json
"audioMode": "tts"
```

用于机器朗读，必须有 `ttsText`，并标记：

```json
"audioSourceType": "tts_generated_from_text"
```

set_01 和 set_02 使用真实本地音频；set_03 到 set_15 使用浏览器 `speechSynthesis` 机器朗读，默认语言 `es-ES`。

## 6. 前端变化

首页套题卡片现在显示：

```text
阅读题：38
听力题：32
写作题：2
口语题：5
音频：真实音频 / 机器朗读 / 混合
状态：完整
```

完整流程保持：

```text
阅读 -> 听力 -> 写作 -> 口语 -> 结果页 -> 复盘页
```

单项训练、写作自动保存、口语录音、结果页和复盘页保留。

## 7. 机器朗读播放器

`js/audio-player.js` 现在会自动判断：

```javascript
if (audioMode === "file") {
  // HTMLAudioElement
}

if (audioMode === "tts") {
  // speechSynthesis + SpeechSynthesisUtterance
}
```

TTS 控制区支持：

- 播放朗读
- 暂停朗读
- 继续朗读
- 停止朗读
- 重新播放
- 播放次数限制
- 显示朗读语言

## 8. 质量校验

`data/data-quality-report.md` 已逐套输出：

```text
Set
Reading: 38/38
Listening: 32/32
Writing: 2/2
Speaking: 5/5
Listening audio mode: file / tts / mixed
Status: PASS
```

正式套题不允许：

- 阅读不是 38 题
- 听力不是 32 题
- 写作不是 2 题
- 口语不是 5 题
- 听力无真实音频且无 TTS 文本
- `audioMode=file` 但 `audioPath` 不存在
- `audioMode=tts` 但 `ttsText` 为空
- 低置信度题进入正式套题

## 9. 备份

本次修改前已备份：

```text
<project-root>.before_strict_38_32_20260609_181652
data/backup_before_strict_38_32/
```

之前 15 套版本备份仍保留：

```text
<project-root>.before_15_sets.20260609_171713
data/backup_before_15_sets/
```

## 10. 如何运行

```bash
cd <project-root>
node server.js
```

打开：

```text
http://127.0.0.1:4173
```

## 11. 作文学习中心新增内容

本次继续在现有项目上新增“作文学习中心 / Writing Study Center”，没有重做项目，也没有改变 15 套模拟题的 38/32/2/5 结构。

新增数据：

- `data/writing_models.json`：30 篇高分参考范文。
- `data/writing_lessons.json`：10 类写作题型学习。
- `data/writing_phrase_bank.json`：60 条高频表达、搭配、连接词和主题表达。
- `data/writing_templates.json`：10 个可替换模板。
- `data/writing_themes.json`：18 个主题素材。
- `data/writing_sentence_analysis.json`：30 篇范文逐句精析。
- `data/writing_practice.json`：仿写训练和作文练习题。
- `data/writing_quality_report.md`：作文学习中心质量报告。

新增前端：

- `js/writing-study.js`：作文学习中心页面和交互。
- `js/data-loader.js`：加载作文学习数据。
- `js/storage.js`：保存表达收藏、仿写草稿和作文练习提交。
- `js/exam-engine.js`：首页新增作文学习中心入口；提交后的复盘页显示写作参考范文和逐句分析入口。
- `index.html`：加载 `js/writing-study.js`。
- `css/style.css`：新增作文学习中心布局和卡片样式。

## 12. 作文资料识别与边界

扫描目录为：

```text
<local-source-materials>
```

本次只把明确和写作相关的文件纳入作文学习源扫描，例如写作真题、Tarea 1/Tarea 2、投诉信、议论文、书信模板、官方写作打分实例、连接词和写作常用表达。明显口语 Tarea 3/4/5 模板不进入作文范文库。

PDF 写作资料保留来源路径并进入人工复核清单；当前环境没有稳定 PDF 文本抽取依赖，因此没有把 PDF 正文强行识别为原始范文。set_01 和 set_02 的写作题来自已有套题线索，参考范文为 AI 生成，标记为 `original_prompt_ai_model`；set_03 到 set_15 的写作题和范文标记为 `ai_generated_full`。所有 AI 范文均标明为“高分参考范文”，不声称官方满分。

## 13. 作文学习质量校验

`data/writing_quality_report.md` 当前结果：

- 写作资料源文件：20
- 高分参考范文：30
- 逐句分析：30
- 表达库条目：60
- 模板：10
- 主题：18
- 30/30 个写作任务已关联参考范文和逐句分析
- 作文学习中心所有检查项 PASS

考试模式边界：

- 写作考试页面只显示题目、说明、字数统计和输入框。
- 考试过程中不显示范文、逐句分析或参考表达。
- 提交后进入复盘页，才显示高分参考范文、结构、可借鉴表达和作文学习中心入口。

## 14. 记忆练习区交互优化

在作文学习中心继续新增 `记忆练习区 / Copy & Memory Practice`，把原来偏“阅读内容”的页面改成可以直接抄写、默写、仿写和记背的学习工作台。

新增文件：

- `js/practice-box.js`：通用练习框组件，负责渲染、模式切换、自动保存、统计、隐藏原文、对照原文和历史快照。

更新文件：

- `index.html`：加载 `js/practice-box.js`。
- `js/writing-study.js`：在高分范文库、范文逐句精析、高频表达与搭配、写作模板库、主题素材库、仿写训练、我的作文练习中接入练习框。
- `js/storage.js`：新增 `memoryPracticeRecords` 和 `memoryPracticeHistory` 的 localStorage 读写接口。
- `css/style.css`：新增练习框、左右分栏、隐藏原文、对照 diff 和移动端布局样式。
- `README.md`：补充记忆练习区使用说明。

现在支持的练习模式：

- 看着抄写
- 隐藏原文默写
- 逐句仿写
- 表达造句
- 模板套写
- 主题段落练习

每个学习对象都有独立记录：

- 每篇范文独立保存抄写/默写记录。
- 每个逐句分析句子独立保存仿写记录。
- 每条表达独立保存造句记录。
- 每个模板独立保存套写记录。
- 每个主题独立保存段落练习记录。

自动保存记录字段包括：

```json
{
  "practiceId": "module:sourceItemId:mode",
  "module": "writing_models / sentence_analysis / phrase_bank / templates / themes",
  "sourceItemId": "对应学习对象 ID",
  "mode": "copy / memory / imitation / sentence_making / template_rewrite / theme_paragraph",
  "userInput": "我的输入内容",
  "wordCount": 120,
  "charCount": 640,
  "createdAt": "时间",
  "updatedAt": "时间"
}
```

对照原文使用基础词序匹配，高亮：

- 绿色：顺序匹配
- 黄色：原文中缺失
- 蓝色：多写或可能需要检查的部分

## 15. 口语学习中心新增内容

本次继续在现有项目基础上新增“口语学习中心 / Speaking Study Center”，没有重做项目，也没有改变 15 套模拟题的 38/32/2/5 结构。

资料来源：

```text
<local-obsidian-note>