#!/usr/bin/env python3
"""Extract article text and exercise groups from a local DOCX."""
import hashlib
import json
import re
import sys
import unicodedata
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
MAX_XML = 8 * 1024 * 1024
PROMPT = re.compile(r"^(?:¿|di\s+si\b|explica\b|relaciona\b|reflexiona\b|indica\b|selecciona\b|completa\b|responde\b|comenta\b|resume\b|justifica\b|escribe\b|señala\b|ordena\b)", re.I)
EXERCISES = re.compile(r"^(?:ejercicios|actividades|preguntas|comprensi[oó]n)", re.I)

def integer(el, tag, default=0):
    child = el.find(W + tag) if el is not None else None
    try:
        return int(child.get(W + "val")) if child is not None else default
    except (TypeError, ValueError):
        return default

def letter(n, upper=False):
    result = ""
    while n > 0:
        n, rem = divmod(n - 1, 26)
        result = chr((65 if upper else 97) + rem) + result
    return result or "a"

def roman(n):
    out = ""
    for value, symbol in ((1000,"M"),(900,"CM"),(500,"D"),(400,"CD"),(100,"C"),(90,"XC"),(50,"L"),(40,"XL"),(10,"X"),(9,"IX"),(5,"V"),(4,"IV"),(1,"I")):
        while n >= value:
            out += symbol
            n -= value
    return out or "i"

def read_docx(path):
    with zipfile.ZipFile(path) as archive:
        names = set(archive.namelist())
        if "word/document.xml" not in names:
            raise ValueError("未找到 Word 正文")
        payload = {}
        for name in ("word/document.xml", "word/numbering.xml", "word/styles.xml"):
            if name not in names:
                continue
            item = archive.getinfo(name)
            if item.file_size > MAX_XML or (item.compress_size and item.file_size / item.compress_size > 400):
                raise ValueError("Word 内部 XML 过大，已停止解析")
            raw = archive.read(name)
            if b"<!DOCTYPE" in raw.upper() or b"<!ENTITY" in raw.upper():
                raise ValueError("不支持含 XML 实体声明的文档")
            payload[name] = ET.fromstring(raw)

    numbering = payload.get("word/numbering.xml")
    abstract = {}
    nums = {}
    if numbering is not None:
        for an in numbering.findall(W + "abstractNum"):
            levels = {}
            for lv in an.findall(W + "lvl"):
                idx = int(lv.get(W + "ilvl", "0"))
                fmt = lv.find(W + "numFmt")
                pat = lv.find(W + "lvlText")
                levels[idx] = {
                    "fmt": fmt.get(W + "val", "decimal") if fmt is not None else "decimal",
                    "pat": pat.get(W + "val", f"%{idx+1}.") if pat is not None else f"%{idx+1}.",
                    "start": integer(lv, "start", 1),
                }
            abstract[an.get(W + "abstractNumId")] = levels
        for num in numbering.findall(W + "num"):
            num_id = num.get(W + "numId")
            aid = num.find(W + "abstractNumId")
            levels = dict(abstract.get(aid.get(W + "val") if aid is not None else "", {}))
            for override in num.findall(W + "lvlOverride"):
                idx = int(override.get(W + "ilvl", "0"))
                lv = override.find(W + "lvl")
                if lv is not None:
                    fmt, pat = lv.find(W + "numFmt"), lv.find(W + "lvlText")
                    levels[idx] = {
                        "fmt": fmt.get(W + "val", "decimal") if fmt is not None else "decimal",
                        "pat": pat.get(W + "val", f"%{idx+1}.") if pat is not None else f"%{idx+1}.",
                        "start": integer(lv, "start", 1),
                    }
                start = override.find(W + "startOverride")
                if start is not None:
                    levels.setdefault(idx, {"fmt":"decimal","pat":f"%{idx+1}.","start":1})["start"] = int(start.get(W + "val", "1"))
            nums[num_id] = levels

    style_num = {}
    styles = payload.get("word/styles.xml")
    if styles is not None:
        for style in styles.findall(W + "style"):
            ppr = style.find(W + "pPr")
            np = ppr.find(W + "numPr") if ppr is not None else None
            if np is not None:
                style_num[style.get(W + "styleId")] = (str(integer(np, "numId", -1)), integer(np, "ilvl"))

    counters = {}
    rows = []
    doc = payload["word/document.xml"]
    body = doc.find(".//" + W + "body")
    for p in body.iter(W + "p") if body is not None else ():
        chunks = []
        for el in p.iter():
            if el.tag == W + "t":
                chunks.append(el.text or "")
            elif el.tag == W + "tab":
                chunks.append("\t")
            elif el.tag == W + "br":
                chunks.append("\n")
        text = "".join(chunks).strip()
        if not text:
            continue
        ppr = p.find(W + "pPr")
        sty = ppr.find(W + "pStyle") if ppr is not None else None
        style_id = sty.get(W + "val") if sty is not None else ""
        np = ppr.find(W + "numPr") if ppr is not None else None
        if np is not None and np.find(W + "numId") is not None:
            num_id = np.find(W + "numId").get(W + "val")
            level = integer(np, "ilvl")
        else:
            inherited = style_num.get(style_id)
            num_id, level = inherited if inherited else (None, 0)
        label = ""
        if num_id and num_id in nums:
            levels = nums[num_id]
            info = levels.get(level)
            if info:
                values = counters.setdefault(num_id, {})
                values[level] = values.get(level, info["start"] - 1) + 1
                for deeper in list(values):
                    if deeper > level:
                        values.pop(deeper, None)
                def replace(match):
                    idx = int(match.group(1)) - 1
                    val = values.get(idx, levels.get(idx, {}).get("start", 1))
                    if not 0 <= val <= 100000: raise ValueError("编号超出范围")
                    fmt = levels.get(idx, {}).get("fmt", "decimal")
                    return {
                        "decimal": str(val), "lowerLetter": letter(val), "upperLetter": letter(val, True),
                        "lowerRoman": roman(val).lower(), "upperRoman": roman(val),
                    }.get(fmt, "•")
                label = re.sub(r"%([1-9])", replace, info["pat"])
                if info["fmt"] == "bullet":
                    label = info["pat"] if info["pat"] not in ("-", "") else "•"
        rows.append({"text": text, "label": label, "list": num_id, "level": level, "style": style_id, "outline":integer(ppr,"outlineLvl",-1), "size":p.find(".//"+W+"sz") is not None})

    paragraphs = [x for x in rows if x["text"]]
    split = next((i for i, x in enumerate(paragraphs) if i>1 and len(x["text"])<100 and EXERCISES.match(x["text"])), None)
    if split is None:
        article_rows, exercise_rows, exercise_title = paragraphs, [], "练习"
    else:
        article_rows, exercise_rows, exercise_title = paragraphs[:split], paragraphs[split+1:], paragraphs[split]["text"]
    if not article_rows:
        raise ValueError("没有识别到文章正文")
    title = article_rows[0]["text"]
    has_subtitle = len(article_rows)>2 and (article_rows[1]["style"].lower() in ("subtitle","subttulo","副标题") or
        (article_rows[0]["outline"]==0 and not article_rows[1]["size"] and article_rows[2]["size"] and len(article_rows[1]["text"])<300))
    subtitle = article_rows[1]["text"] if has_subtitle else ""
    body = article_rows[2:] if has_subtitle else article_rows[1:]
    body_text = "\n\n".join((x["label"] + " " if x["label"] else "") + x["text"] for x in body).strip()
    if not body_text:
        raise ValueError("识别到的文章正文过短，请检查 Word 文档结构")

    def main_prompt(row):
        return bool(PROMPT.match(row["text"]) or re.match(r"^\d+[.)]", row["text"]))

    questions = []
    i = 0
    while i < len(exercise_rows):
        row = exercise_rows[i]
        if not row["text"]:
            i += 1
            continue
        label = row["label"].strip()
        shown = f"{label} {row['text']}".strip()
        following = []
        j = i + 1
        while j < len(exercise_rows) and not main_prompt(exercise_rows[j]):
            following.append(exercise_rows[j])
            j += 1
        if following and re.search(r"\bverdaderas?\s+o\s+falsas?\b|\bverdadero\s+o\s+falso\b", row["text"], re.I):
            items = [x["text"] for x in following if x["text"]]
            questions.append({"type": "tf", "label": label, "title": row["text"], "items": items})
        elif re.search(r"\b(significado|relaciona|empareja|asocia)\b", row["text"], re.I):
            groups = []
            for x in following:
                if not x["text"]:
                    continue
                if not groups or groups[-1]["list"] != x["list"]:
                    groups.append({"list": x["list"], "items": []})
                groups[-1]["items"].append(x["text"])
            if len(groups) == 2:
                questions.append({"type": "match", "label": label, "title": row["text"],
                                  "items": groups[0]["items"], "options": groups[1]["items"]})
            else:
                questions.append({"type": "text", "label": label, "title": row["text"]})
        else:
            questions.append({"type": "text", "label": label, "title": row["text"]})
        i = i + 1 if questions[-1]["type"] == "text" else j

    title = unicodedata.normalize("NFC", title)[:300]
    subtitle = unicodedata.normalize("NFC", subtitle)[:600]
    body_text = unicodedata.normalize("NFC", body_text)
    digest = hashlib.sha256((title + "\n" + body_text).encode("utf-8")).hexdigest()[:18]
    words = len(re.findall(r"\b[\wáéíóúüñÁÉÍÓÚÜÑ]+(?:[-’'][\wáéíóúüñÁÉÍÓÚÜÑ]+)*\b", body_text))
    return {
        "id": "doc-" + digest, "level": "Word 导入", "theme": f"本地文档 · {len(questions)} 题",
        "title": title, "subtitle": subtitle, "text": body_text, "words": words,
        "sourceName": Path(sys.argv[1]).name, "exerciseTitle": exercise_title,
        "exercises": {"questions": questions} if questions else None,
    }

try:
    print(json.dumps(read_docx(sys.argv[1]), ensure_ascii=False))
except Exception as exc:
    print(json.dumps({"error": str(exc)}, ensure_ascii=False))
    sys.exit(1)
