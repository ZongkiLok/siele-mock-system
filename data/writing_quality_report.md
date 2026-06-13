# 作文学习中心数据质量报告

- 生成时间：2026-06-12T09:37:04
- 写作资料源文件：20
- 高分参考范文：30
- 逐句分析：30
- 表达库条目：60
- 模板：10
- 主题：18

## 检查结果

- PASS：成功识别原始作文相关资料。识别到 20 个写作相关文件。
- PASS：区分原始题目和 AI 范文。所有范文都有 source。
- PASS：每篇范文有题目。30 篇范文均有 prompt。
- PASS：每篇范文有主题标签。themes 完整。
- PASS：每篇范文有任务类型。taskType 完整。
- PASS：每篇范文有逐句分析。analysis 覆盖全部 model。
- PASS：逐句分析包含中文解释。中文解释完整。
- PASS：逐句分析包含表达、搭配、模板。句子拆解字段完整。
- PASS：表达库覆盖主要分类。表达分类 20 个。
- PASS：模板库覆盖主要题型。模板 10 个。
- PASS：主题库覆盖常见主题。主题 18 个。
- PASS：15 套写作任务均有关联范文。已关联 30/30 个写作任务。
- PASS：考试模式隐藏范文。范文只在作文学习中心和提交后的复盘页显示。
- PASS：复盘模式显示范文和分析。复盘页会读取 modelEssayId。

## 原始写作资料扫描

| 文件 | 状态 | 用途 |
| --- | --- | --- |
| SIELE 口语写作模版/SIELE写作真题.pdf | pdf_detected_manual_review | writing_prompt_or_model |
| SIELE 口语写作模版/SIELE写作（详细版真题）.pdf | pdf_detected_manual_review | writing_prompt_or_model |
| SIELE写作/【锦鲤西语】SIELE写作Tarea1和Tarea2 opción2模板总结(书信邮件).pdf | pdf_detected_manual_review | writing_prompt_or_model |
| SIELE写作/官方写作打分实例.pdf | pdf_detected_manual_review | writing_prompt_or_model |
| SIELE写作/【锦鲤西语】微信soyjinli 24.1.15更新 SIELE写作真题.pdf | pdf_detected_manual_review | writing_prompt_or_model |
| SIELE写作/T2/写作 Tarea2真题.pdf | pdf_detected_manual_review | writing_prompt_or_model |
| SIELE写作/T2/投诉信/写作 Tarea2 投诉信模板.pdf | pdf_detected_manual_review | writing_prompt_or_model |
| SIELE写作/T2/投诉信/T2投诉信 集合版.docx | docx_text_extracted | writing_prompt_or_model |
| SIELE写作/T2/议论文/【锦鲤西语】SIELE写作Tarea2 opción1模板总结(评论性文章).pdf | pdf_detected_manual_review | writing_prompt_or_model |
| SIELE写作/T2/议论文/T2议论文万能套话.pdf | pdf_detected_manual_review | writing_prompt_or_model |
| SIELE写作/T2/议论文/议论文高频集合.pdf | pdf_detected_manual_review | writing_prompt_or_model |
| SIELE写作/完整版【锦鲤西语】SIELE备考资料包/[锦鲤西语]西语逻辑连接词+口语写作常用表达多样化.pdf | pdf_detected_manual_review | writing_prompt_or_model |
| SIELE写作/完整版【锦鲤西语】SIELE备考资料包/送【微信SOYJINLI】官方考试简介+模拟题/考试指南中文版.pdf | pdf_detected_manual_review | writing_prompt_or_model |
| SIELE写作/完整版【锦鲤西语】SIELE备考资料包/送【微信SOYJINLI】官方考试简介+模拟题/SIELE真题含答案+听力原文.pdf | pdf_detected_manual_review | writing_prompt_or_model |
| SIELE写作/完整版【锦鲤西语】SIELE备考资料包/送【微信SOYJINLI】官方考试简介+模拟题/Guia de examen SIELE考试指南西语原版.pdf | pdf_detected_manual_review | writing_prompt_or_model |
| SIELE写作/完整版【锦鲤西语】SIELE备考资料包/【锦鲤西语】SIELE写作部分 已包含2017以来所有题/【锦鲤西语】SIELE写作Tarea2 opción1模板总结(评论性文章).pdf | pdf_detected_manual_review | writing_prompt_or_model |
| SIELE写作/完整版【锦鲤西语】SIELE备考资料包/【锦鲤西语】SIELE写作部分 已包含2017以来所有题/【锦鲤西语】SIELE写作Tarea1和Tarea2 opción2模板总结(书信邮件).pdf | pdf_detected_manual_review | writing_prompt_or_model |
| SIELE写作/完整版【锦鲤西语】SIELE备考资料包/【锦鲤西语】SIELE写作部分 已包含2017以来所有题/【锦鲤西语】微信soyjinliSIELE写作真题.pdf | pdf_detected_manual_review | writing_prompt_or_model |
| SIELE写作/T1/写作 Tarea1.pdf | pdf_detected_manual_review | writing_prompt_or_model |
| SIELE写作/T1/作文 tarea1.doc | doc_text_extracted | writing_prompt_or_model |

## 来源说明

- PDF 写作资料已识别并保留来源路径；当前环境缺少 `pypdf/pdftotext`，因此 PDF 正文未强行抽取为范文。
- set_01 与 set_02 的写作任务标记为 `original_prompt_ai_model`：题目来自已有套题或本地题库线索，范文为高分参考生成。
- set_03 到 set_15 的写作任务标记为 `ai_generated_full`。
- AI 范文均为高分参考范文，不声称为官方满分答案。
