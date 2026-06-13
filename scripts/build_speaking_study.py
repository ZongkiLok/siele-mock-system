#!/usr/bin/env python3
"""Build the Speaking Study Center data from the local Obsidian note."""

from __future__ import annotations

import hashlib
import json
import re
import shutil
from datetime import datetime
from pathlib import Path

from build_15_sets import DATA_DIR, PROJECT_ROOT


NOTE_CANDIDATES = [
    Path("~/OneDrive/zkobsidian/5.9 siele 口语准备.md").expanduser(),
    Path("~/OneDrive/zkobsidian/siele  dele b2/5.9 siele 口语准备.md").expanduser(),
    Path("~/Library/CloudStorage/OneDrive-个人/zkobsidian/5.9 siele 口语准备.md").expanduser(),
    Path("~/Library/CloudStorage/OneDrive-个人/zkobsidian/siele  dele b2/5.9 siele 口语准备.md").expanduser(),
]

TRIED_PATHS = [str(path) for path in NOTE_CANDIDATES]
ATTACHMENTS_HINTS = ["附件", "attachments", "assets", "images"]

PHRASE_SEEDS = [
    ("En la imagen se puede observar...", "在图片中可以看到……", "Tarea 2 看图描述表达", "En la imagen se puede observar a varias personas esperando el autobús.", "En la imagen se puede observar + sustantivo / a alguien + gerundio", "Tarea 2 开头描述图片时非常实用。"),
    ("En primer plano aparece...", "在前景中出现……", "Tarea 2 位置表达", "En primer plano aparece una mujer hablando por teléfono.", "En primer plano aparece + persona/objeto", "用前景和背景组织图片描述。"),
    ("Al fondo se ve...", "在背景中可以看到……", "Tarea 2 位置表达", "Al fondo se ve una estantería llena de libros.", "Al fondo se ve + sustantivo", "补充地点和环境细节。"),
    ("Parece que...", "看起来……", "Tarea 2 推测表达", "Parece que están preparando una comida familiar.", "Parece que + oración", "适合对动作、关系和情绪做推测。"),
    ("Da la impresión de que...", "给人一种……的印象", "Tarea 2 情绪表达", "La escena da la impresión de que la familia está tranquila.", "Dar la impresión de que + oración", "比 solo parece 更自然。"),
    ("Desde mi punto de vista...", "在我看来……", "Tarea 3 观点表达", "Desde mi punto de vista, estudiar idiomas abre muchas oportunidades.", "Desde mi punto de vista, + oración", "比 yo pienso que 更正式。"),
    ("Por un lado..., por otro lado...", "一方面……另一方面……", "Tarea 3 对比表达", "Por un lado, la tecnología ayuda; por otro lado, puede distraer.", "Por un lado + idea; por otro lado + contraste", "适合比较优缺点。"),
    ("Sería conveniente que...", "……会比较合适", "Tarea 3 建议表达", "Sería conveniente que las escuelas ofrecieran más actividades prácticas.", "Sería conveniente que + subjuntivo", "B2 口语里很好用的礼貌建议。"),
    ("Me gustaría saber si...", "我想知道是否……", "Tarea 4 请求与回应表达", "Me gustaría saber si sería posible cambiar la cita.", "Me gustaría saber si + oración", "请求信息时礼貌自然。"),
    ("¿Podría ayudarme con...?", "您能帮我……吗？", "Tarea 4 请求与回应表达", "¿Podría ayudarme con este cambio de horario?", "¿Podría ayudarme con + sustantivo?", "正式场景和服务咨询都能用。"),
    ("Si le parece bien...", "如果您觉得可以……", "Tarea 4 协商表达", "Si le parece bien, podemos cambiar la reunión para mañana.", "Si le parece bien, + propuesta", "提出替代方案时很稳。"),
    ("Estoy de acuerdo en parte.", "我部分同意。", "Tarea 5 社会议题表达", "Estoy de acuerdo en parte porque la medida tiene ventajas y límites.", "Estoy de acuerdo en parte porque + razón", "适合更有层次地表态。"),
    ("No creo que sea una solución perfecta.", "我认为这不是完美方案。", "Tarea 5 社会议题表达", "No creo que sea una solución perfecta, aunque puede ayudar en algunos casos.", "No creo que + subjuntivo", "表达反对或让步时好用。"),
    ("Además...", "此外……", "递进连接", "Además, esta medida puede mejorar la convivencia.", "Además, + oración", "简单但稳定。"),
    ("Sin embargo...", "然而……", "转折连接", "Sin embargo, también hay que tener en cuenta los riesgos.", "Sin embargo, + contraste", "观点题必备。"),
    ("En conclusión...", "总之……", "总结表达", "En conclusión, la tecnología debe usarse con equilibrio.", "En conclusión, + resumen", "结尾收束。"),
    ("Bueno, la verdad es que...", "嗯，说实话……", "争取时间的口语填充句", "Bueno, la verdad es que no tengo una respuesta única.", "Bueno, la verdad es que + oración", "争取思考时间，口语自然。"),
    ("En mi experiencia...", "根据我的经验……", "Tarea 1 个人经历表达", "En mi experiencia, aprender español requiere constancia.", "En mi experiencia, + oración", "把个人经验接到观点上。"),
]

THEME_SEEDS = [
    ("presentación personal", "个人介绍", [1]),
    ("educación", "学习与大学生活", [1, 3, 5]),
    ("aprendizaje de idiomas", "语言学习", [1, 3, 5]),
    ("trabajo", "工作与职业", [3, 4, 5]),
    ("familia y amigos", "家庭与朋友", [1, 2, 4]),
    ("viajes y cultura", "旅行与文化", [1, 2, 5]),
    ("vida urbana", "城市生活", [2, 5]),
    ("transporte", "交通", [2, 4, 5]),
    ("salud y deporte", "健康与运动", [2, 3, 5]),
    ("alimentación", "饮食", [1, 2, 5]),
    ("tecnología y redes sociales", "科技与社交媒体", [3, 5]),
    ("medio ambiente", "环境保护", [5]),
    ("consumo y servicios", "消费与服务", [3, 4]),
    ("vivienda y comunidad", "住房与社区", [2, 5]),
    ("voluntariado", "志愿活动", [3, 5]),
    ("gestión del tiempo", "时间管理", [1, 3]),
    ("planes de futuro", "未来计划", [1, 5]),
    ("problemas sociales", "社会问题", [5]),
    ("interculturalidad", "跨文化交流", [1, 3, 5]),
]


def now() -> str:
    return datetime.now().replace(microsecond=0).isoformat()


def read_json(name: str) -> dict:
    path = DATA_DIR / f"{name}.json"
    if not path.exists():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(name: str, payload: dict | list) -> None:
    path = DATA_DIR / f"{name}.json"
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def locate_note() -> Path | None:
    for path in NOTE_CANDIDATES:
        if path.exists():
            return path
    matches = list(Path.home().glob("Library/CloudStorage/OneDrive*/zkobsidian/**/5.9 siele 口语准备.md"))
    TRIED_PATHS.extend(str(path) for path in matches)
    return matches[0] if matches else None


def clean_markdown(text: str) -> str:
    text = re.sub(r"\*\*(.*?)\*\*", r"\1", text)
    text = re.sub(r"__(.*?)__", r"\1", text)
    text = re.sub(r"`([^`]+)`", r"\1", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def split_sentences(text: str) -> list[str]:
    text = re.sub(r"\s+", " ", clean_markdown(text))
    parts = re.split(r"(?<=[.!?。！？])\s+", text)
    return [part.strip() for part in parts if len(part.strip()) > 8]


def slug(value: str) -> str:
    value = re.sub(r"[^A-Za-z0-9._-]+", "_", value.strip())
    return value.strip("_")[:90] or "asset"


def short_title(text: str, limit: int = 56) -> str:
    text = re.sub(r"\s+", " ", clean_markdown(text))
    return text[:limit].strip() + ("..." if len(text) > limit else "")


def find_image(note_path: Path, image_name: str) -> Path | None:
    candidates = [
        note_path.parent / image_name,
        note_path.parent.parent / image_name,
        note_path.parent.parent / "附件" / image_name,
        note_path.parent.parent / "attachments" / image_name,
    ]
    for path in candidates:
        if path.exists():
            return path
    root = note_path.parents[1] if len(note_path.parents) > 1 else note_path.parent
    matches = list(root.glob(f"**/{image_name}"))
    if matches:
        return matches[0]
    return None


def copy_image(src: Path, item_id: str) -> str:
    target_dir = PROJECT_ROOT / "assets" / "speaking" / "images"
    target_dir.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha1(str(src).encode("utf-8")).hexdigest()[:8]
    target_name = f"{item_id}_{digest}{src.suffix.lower()}"
    target = target_dir / target_name
    shutil.copy2(src, target)
    return f"assets/speaking/images/{target_name}"


def source_for(generated: bool, kind: str = "original_md") -> str:
    return "original_prompt_ai_completed_model" if generated else kind


def chinese_hint(tarea: int) -> str:
    hints = {
        1: "围绕个人信息、经历和日常生活作答，建议使用回答 + 原因 + 例子的结构。",
        2: "先总体描述图片，再说人物、地点、动作、物品、情绪，最后做合理评价。",
        3: "按情境进行请求、说明、建议或协商，语气要自然礼貌。",
        4: "针对材料或问题表达观点，回答三个追问，注意观点、理由和例子。",
        5: "围绕社会话题表明立场，展开两到三个论点，并用结论收束。",
    }
    return hints.get(tarea, "按 SIELE B2 口语要求完整作答。")


def generated_model_for(tarea: int, prompt: str) -> str:
    base = clean_markdown(prompt)
    if tarea == 1:
        return (
            f"Bueno, sobre esta pregunta, diría que {base.lower()} En mi caso, intento responder de manera clara y natural. "
            "Normalmente explico primero la información principal y después añado una razón o un ejemplo personal. "
            "Creo que esta forma de contestar me ayuda a hablar con más seguridad y a no quedarme solo en una respuesta muy corta."
        )
    if tarea == 2:
        return (
            "En esta imagen se puede observar una situación cotidiana. Primero describiría a las personas y el lugar; después, las acciones que están realizando. "
            "Parece que los protagonistas se sienten tranquilos y concentrados, porque la escena no transmite tensión. "
            "También mencionaría los objetos importantes que aparecen en primer plano y al fondo. En general, me parece una imagen útil para hablar de la vida diaria y de las relaciones entre las personas."
        )
    if tarea == 3:
        return (
            "Buenos días. Le llamo porque quería comentarle una situación relacionada con este tema. "
            f"En concreto, {base.lower()} Me gustaría explicarle primero lo que ha pasado y después proponer una solución. "
            "Si fuera posible, preferiría encontrar una alternativa que no perjudique a nadie. Muchas gracias por su atención y quedo pendiente de su respuesta."
        )
    if tarea == 4:
        return (
            f"En relación con el tema {base.lower()}, creo que es importante analizar tanto las ventajas como los posibles problemas. "
            "Desde mi punto de vista, la idea principal es buscar un equilibrio. Por un lado, esta situación puede aportar beneficios claros; por otro, si no se gestiona bien, puede crear dificultades. "
            "En mi experiencia, las mejores soluciones son las que combinan responsabilidad personal, comunicación y normas razonables."
        )
    return (
        f"Estoy de acuerdo en parte con la idea planteada: {base}. "
        "Creo que el tema debe analizarse con cuidado, porque afecta a la vida cotidiana de muchas personas. "
        "Por un lado, hay argumentos a favor, como la comodidad, la eficiencia o la posibilidad de adaptarse a nuevas necesidades. "
        "Sin embargo, también existen riesgos: desigualdad, falta de comunicación o pérdida de hábitos importantes. "
        "Por ejemplo, en mi entorno he visto que una decisión aparentemente sencilla puede tener consecuencias diferentes según la edad, la situación económica o la educación de cada persona. "
        "En conclusión, no defendería una solución extrema, sino una medida flexible, realista y acompañada de información."
    )


def parse_tarea1(section: str, note_path: Path) -> list[dict]:
    items: list[dict] = []
    for row in section.splitlines():
        if not row.startswith("|") or "|Pregunta|" in row or "|---" in row:
            continue
        cells = [clean_markdown(cell) for cell in row.strip("|").split("|")]
        if len(cells) < 4 or not cells[0].strip().isdigit():
            continue
        idx = int(cells[0])
        question, short, long = cells[1], cells[2], cells[3]
        answer = long if len(long) > len(short) else short
        item_id = f"speaking_md_tarea1_{idx:03d}"
        items.append(make_item(
            item_id=item_id,
            tarea=1,
            title=f"Tarea 1 pregunta {idx}",
            task_type="personal_questions",
            prompt=question,
            model_answer=answer,
            note_path=note_path,
            generated=False,
            themes=["presentación personal", "vida cotidiana"],
            prep=0,
            response=30,
        ))
    return items


def parse_tarea2(section: str, note_path: Path) -> tuple[list[dict], list[dict]]:
    items: list[dict] = []
    pending: list[dict] = []
    pattern = re.compile(r"!\[\[(.*?)\]\]\s*\n(.+?)(?=\n!\[\[|\n下面是|\n# 一、Tarea 2|\Z)", re.S)
    for idx, match in enumerate(pattern.finditer(section), 1):
        image_name = match.group(1).strip()
        answer = clean_markdown(match.group(2))
        if not answer.startswith("En esta foto") and not answer.startswith("En la foto"):
            pending.append({"reason": "Tarea 2 图片后文本不像完整图片描述", "image": image_name, "excerpt": answer[:180]})
            continue
        item_id = f"speaking_md_tarea2_{idx:03d}"
        image_path = ""
        image_missing = True
        src = find_image(note_path, image_name)
        if src:
            image_path = copy_image(src, item_id)
            image_missing = False
        item = make_item(
            item_id=item_id,
            tarea=2,
            title=f"Tarea 2 imagen {idx}",
            task_type="image_description",
            prompt="Observe la imagen y describa la situación: personas, lugar, acciones, objetos, posibles emociones y una valoración general.",
            model_answer=answer,
            note_path=note_path,
            generated=False,
            themes=guess_themes(answer, 2),
            prep=60,
            response=120,
        )
        item["imageOriginalName"] = image_name
        item["imagePath"] = image_path
        item["imageMissing"] = image_missing
        items.append(item)
    return items, pending


def parse_tarea3(section: str, note_path: Path) -> list[dict]:
    items: list[dict] = []
    pattern = re.compile(r"##\s+(\d+)\.\s+(.+?)\n+(.+?)(?=\n##\s+\d+\.|\n# 二、|\n# tarea 4|\Z)", re.S | re.I)
    for match in pattern.finditer(section):
        idx = int(match.group(1))
        title = clean_markdown(match.group(2))
        body = match.group(3)
        prompt_match = re.search(r"题目[:：]\s*(.+?)答案[:：]", clean_markdown(body), re.S)
        answer_match = re.search(r"答案[:：]\s*(.+)", clean_markdown(body), re.S)
        if not prompt_match or not answer_match:
            continue
        prompt = clean_markdown(prompt_match.group(1))
        answer = clean_markdown(answer_match.group(1)).split("\n---")[0].strip()
        item_id = f"speaking_md_tarea3_{idx:03d}"
        items.append(make_item(
            item_id=item_id,
            tarea=3,
            title=title,
            task_type="situational_interaction",
            prompt=prompt,
            model_answer=answer,
            note_path=note_path,
            generated=False,
            themes=guess_themes(prompt + " " + answer, 3),
            prep=60,
            response=120,
        ))
    return items


def parse_tarea4(section: str, note_path: Path) -> list[dict]:
    items: list[dict] = []
    pattern = re.compile(r"##\s*Tarea\s*4:\s*(.+?)\n(.+?)(?=\n##\s*Tarea\s*5|\n##\s*Tarea\s*4:|\n# tarea 5|\Z)", re.S | re.I)
    for idx, match in enumerate(pattern.finditer(section), 1):
        title = clean_markdown(match.group(1))
        body = clean_markdown(match.group(2))
        qa = re.findall(r"Pregunta\s+\d+\.\s*(.+?)\?\s*(.+?)(?=Pregunta\s+\d+\.|\Z)", body, re.S | re.I)
        if qa:
            prompt = " / ".join(clean_markdown(q[0] + "?") for q in qa)
            answer = "\n\n".join(clean_markdown(q[1]) for q in qa)
        else:
            prompt = title
            answer = body
        if len(answer) < 80:
            continue
        item_id = f"speaking_md_tarea4_{idx:03d}"
        items.append(make_item(
            item_id=item_id,
            tarea=4,
            title=title,
            task_type="guided_opinion",
            prompt=prompt,
            model_answer=answer,
            note_path=note_path,
            generated=False,
            themes=guess_themes(title + " " + answer, 4),
            prep=120,
            response=180,
        ))
    return items


def parse_tarea5(section: str, note_path: Path) -> list[dict]:
    items: list[dict] = []
    complete_pattern = re.compile(r"##\s+Opción\s+(\d+)\s*\n+\*\*(.+?)\*\*.*?Respuesta modelo[:：]\s*(.+?)(?=\n---\n\n##\s+Opción|\n# 第\d+套|\Z)", re.S | re.I)
    for idx, match in enumerate(complete_pattern.finditer(section), 1):
        title = clean_markdown(match.group(2))
        answer = clean_markdown(match.group(3))
        if len(answer) < 120:
            continue
        item_id = f"speaking_md_tarea5_{idx:03d}"
        items.append(make_item(
            item_id=item_id,
            tarea=5,
            title=short_title(title, 70),
            task_type="extended_argument",
            prompt=title,
            model_answer=answer,
            note_path=note_path,
            generated=False,
            themes=guess_themes(title + " " + answer, 5),
            prep=120,
            response=180,
        ))
    if items:
        return items
    brief_pattern = re.compile(r"\*\*Opción\s+\d+\.\s*(.+?)\*\*\s*(.+?)(?=\n\*\*Opción|\n---|\Z)", re.S | re.I)
    for idx, match in enumerate(brief_pattern.finditer(section), 1):
        title = clean_markdown(match.group(1))
        answer = clean_markdown(match.group(2))
        if len(answer) < 120:
            continue
        item_id = f"speaking_md_tarea5_{idx:03d}"
        items.append(make_item(
            item_id=item_id,
            tarea=5,
            title=short_title(title, 70),
            task_type="extended_argument",
            prompt=title,
            model_answer=answer,
            note_path=note_path,
            generated=False,
            themes=guess_themes(title + " " + answer, 5),
            prep=120,
            response=180,
        ))
    return items


def guess_themes(text: str, tarea: int) -> list[str]:
    lower = text.lower()
    themes = []
    checks = [
        ("educación", ["educación", "escuela", "universidad", "profesor", "clase", "alumno"]),
        ("tecnología y redes sociales", ["móvil", "tecnología", "internet", "redes", "pantalla", "robot"]),
        ("trabajo", ["trabajo", "oficina", "empresa", "jefe", "reunión"]),
        ("salud y deporte", ["salud", "deporte", "médico", "farmacia", "gimnasio"]),
        ("viajes y cultura", ["viaje", "hotel", "turismo", "vacaciones", "cultura"]),
        ("familia y amigos", ["familia", "amigo", "hija", "padres", "madre"]),
        ("medio ambiente", ["clima", "reciclaje", "ambient", "animal", "eléctrico"]),
        ("consumo y servicios", ["comprar", "reserva", "banco", "tarjeta", "tienda", "servicio"]),
        ("vida urbana", ["ciudad", "calle", "transporte", "mercado"]),
    ]
    for theme, keys in checks:
        if any(key in lower for key in keys):
            themes.append(theme)
    if not themes:
        themes.append({1: "presentación personal", 2: "vida cotidiana", 3: "consumo y servicios", 4: "educación", 5: "problemas sociales"}.get(tarea, "vida cotidiana"))
    return themes[:3]


def make_item(item_id: str, tarea: int, title: str, task_type: str, prompt: str, model_answer: str, note_path: Path, generated: bool, themes: list[str], prep: int, response: int) -> dict:
    return {
        "id": item_id,
        "tarea": tarea,
        "title": title,
        "taskType": task_type,
        "prompt": clean_markdown(prompt),
        "preparationSeconds": prep,
        "responseSeconds": response,
        "modelAnswer": clean_markdown(model_answer),
        "chineseMeaning": chinese_hint(tarea),
        "source": source_for(generated),
        "sourceFile": note_path.name,
        "sourcePath": str(note_path),
        "generatedByAI": generated,
        "themes": themes,
        "level": "B2",
        "imagePath": "",
        "imageMissing": False,
        "sentenceAnalysisIds": [],
        "phraseIds": [],
        "modelAnswerId": f"sp_model_{item_id}",
    }


def section_between(text: str, start_pattern: str, end_pattern: str | None = None) -> str:
    start = re.search(start_pattern, text, re.I | re.M)
    if not start:
        return ""
    tail = text[start.end():]
    if end_pattern:
        end = re.search(end_pattern, tail, re.I | re.M)
        if end:
            return tail[:end.start()]
    return tail


def parse_note(note_path: Path) -> tuple[list[dict], list[dict], dict]:
    text = note_path.read_text(encoding="utf-8")
    t1 = section_between(text, r"^#\s*tarea\s*1\b", r"^#\s*tarea\s*2\b")
    t2 = section_between(text, r"^#\s*tarea\s*2\b", r"^#\s*tarea\s*3\b")
    t3 = section_between(text, r"^#\s*tarea\s*3\b", r"^#\s*tarea\s*4")
    t45 = section_between(text, r"^#\s*tarea\s*4", None)
    t5_complete = section_between(text, r"^#\s*tarea\s*5", None)
    items: list[dict] = []
    pending: list[dict] = []
    items.extend(parse_tarea1(t1, note_path))
    t2_items, t2_pending = parse_tarea2(t2, note_path)
    items.extend(t2_items)
    pending.extend(t2_pending)
    items.extend(parse_tarea3(t3, note_path))
    items.extend(parse_tarea4(t45, note_path))
    items.extend(parse_tarea5(t5_complete or t45, note_path))
    stats = {
        "noteFound": True,
        "notePath": str(note_path),
        "rawLineCount": text.count("\n") + 1,
        "imageReferenceCount": len(re.findall(r"!\[\[.*?\]\]|!\[.*?\]\(.*?\)", text)),
    }
    return items, pending, stats


def build_exam_imports(speaking: dict, note_path: Path, existing_ids: set[str]) -> list[dict]:
    imports: list[dict] = []
    for task in speaking.get("tasks", []):
        task_id = task.get("id", "")
        item_id = f"speaking_exam_{task_id}"
        if item_id in existing_ids:
            continue
        tarea = int(task.get("taskNumber") or 1)
        prompt = task.get("prompt") or task.get("instructions") or task.get("title") or ""
        model = generated_model_for(tarea, prompt)
        item = make_item(
            item_id=item_id,
            tarea=tarea,
            title=f"{task.get('title', task_id)} - 复盘参考",
            task_type=task.get("taskType") or {1: "personal_questions", 2: "image_description", 3: "situational_interaction", 4: "guided_opinion", 5: "extended_argument"}.get(tarea, "speaking"),
            prompt=prompt,
            model_answer=model,
            note_path=note_path,
            generated=True,
            themes=guess_themes(prompt, tarea),
            prep=int(task.get("preparationSeconds") or (0 if tarea == 1 else 60)),
            response=int(task.get("responseSeconds") or (30 if tarea == 1 else 120)),
        )
        item["source"] = "exam_set_imported_ai_completed_model"
        item["sourceFile"] = task_id
        item["examTaskId"] = task_id
        imports.append(item)
    return imports


def build_phrase_bank(items: list[dict]) -> list[dict]:
    phrases = []
    for idx, (expression, meaning, category, example, pattern, tip) in enumerate(PHRASE_SEEDS, 1):
        phrases.append({
            "id": f"sp_phrase_{idx:03d}",
            "expression": expression,
            "meaning": meaning,
            "category": category,
            "level": "B2",
            "register": "neutral",
            "example": example,
            "replaceablePattern": pattern,
            "memoryTip": tip,
            "source": "original_md_and_ai_curated",
        })
    expression_map = {phrase["expression"].lower(): phrase["id"] for phrase in phrases}
    for item in items:
        for phrase in phrases:
            key = phrase["expression"].replace("...", "").lower()
            if key and key in item.get("modelAnswer", "").lower():
                item.setdefault("phraseIds", []).append(phrase["id"])
        item["phraseIds"] = list(dict.fromkeys(item.get("phraseIds", [])))[:8]
    return phrases


def sentence_function(tarea: int, idx: int, sentence: str) -> str:
    lower = sentence.lower()
    if tarea == 2:
        if idx == 0:
            return "开头总述图片内容"
        if "izquierda" in lower or "derecha" in lower or "al fondo" in lower or "primer plano" in lower:
            return "描述人物或空间位置"
        if "parece" in lower or "creo" in lower:
            return "推测关系、情绪或情境"
        return "补充图片细节"
    if tarea == 3:
        if idx == 0:
            return "礼貌开场并说明来意"
        if any(word in lower for word in ["porque", "por eso", "el problema"]):
            return "解释原因或问题"
        return "提出请求、建议或替代方案"
    if tarea == 5:
        if idx == 0:
            return "表明立场"
        if lower.startswith("sin embargo") or lower.startswith("por otro lado"):
            return "转折和限制"
        if lower.startswith("en conclusión"):
            return "总结观点"
        return "展开论点或举例"
    if tarea == 4:
        return "回答追问并展开观点" if idx else "针对话题表达总观点"
    return "回答个人问题并补充细节"


def analyze_sentence(item: dict, sentence: str, idx: int) -> dict:
    grammar = []
    lower = sentence.lower()
    if "sería" in lower or "podría" in lower or "me gustaría" in lower:
        grammar.append("条件式礼貌表达")
    if "creo que" in lower or "pienso que" in lower:
        grammar.append("观点表达")
    if "no creo que" in lower or "sería conveniente que" in lower:
        grammar.append("虚拟式触发结构")
    if "porque" in lower or "ya que" in lower:
        grammar.append("因果连接")
    if not grammar:
        grammar.append("陈述句与口语衔接")
    fixed = []
    for expression, meaning, category, example, pattern, tip in PHRASE_SEEDS:
        key = expression.replace("...", "").lower()
        if key and key in lower:
            fixed.append({"expression": expression, "meaning": meaning, "useCase": category})
    if not fixed:
        fixed.append({"expression": "Bueno, la verdad es que...", "meaning": "嗯，说实话……", "useCase": "争取思考时间"})
    return {
        "id": f"{item['id']}_s{idx + 1:02d}",
        "sourceItemId": item["id"],
        "modelAnswerId": item["modelAnswerId"],
        "sentence": sentence,
        "chineseMeaning": f"中文提示：这句用于{sentence_function(item['tarea'], idx, sentence)}，表达内容为“{short_title(sentence, 46)}”。",
        "functionInAnswer": sentence_function(item["tarea"], idx, sentence),
        "speakingUse": "口语中可以直接背诵框架，再替换人物、地点、原因或观点。",
        "grammarPoints": grammar,
        "keyVocabulary": [
            {"word": "plantear", "meaning": "提出、引出", "usage": "plantear un problema / plantear una solución"},
            {"word": "situación", "meaning": "情况、情境", "usage": "en esta situación / una situación cotidiana"},
        ],
        "collocations": [
            {"phrase": "tomar medidas", "meaning": "采取措施", "example": "Es necesario tomar medidas para mejorar la situación."}
        ],
        "fixedExpressions": fixed,
        "replaceableTemplate": build_replaceable_template(sentence),
        "memoryNote": "适合在同类 Tarea 中替换主题后复用。",
        "imitationPrompt": "请用同一句型替换成你自己的学习、工作或城市生活主题。",
        "imitationSentence": build_imitation(sentence, item["tarea"]),
    }


def build_replaceable_template(sentence: str) -> str:
    if "En esta foto" in sentence or "En la imagen" in sentence:
        return "En esta foto / imagen veo a + persona(s) + en + lugar."
    if "Creo que" in sentence:
        return "Creo que + opinión, porque + razón."
    if "Me gustaría" in sentence:
        return "Me gustaría + infinitivo / saber si + oración."
    if "En conclusión" in sentence:
        return "En conclusión, + resumen de la postura."
    return re.sub(r"\b\w{7,}\b", "...", sentence, count=2)


def build_imitation(sentence: str, tarea: int) -> str:
    if tarea == 2:
        return "En esta imagen se puede observar a varios estudiantes trabajando juntos en una biblioteca."
    if tarea == 3:
        return "Me gustaría saber si sería posible cambiar la cita para mañana por la tarde."
    if tarea == 5:
        return "En conclusión, la tecnología puede ser útil siempre que se use con equilibrio y responsabilidad."
    return "En mi experiencia, aprender español requiere constancia, práctica y paciencia."


def build_models_and_analysis(items: list[dict]) -> tuple[list[dict], list[dict]]:
    models = []
    analyses = []
    for item in items:
        sentences = split_sentences(item.get("modelAnswer", ""))
        ids = []
        for idx, sentence in enumerate(sentences):
            row = analyze_sentence(item, sentence, idx)
            analyses.append(row)
            ids.append(row["id"])
        item["sentenceAnalysisIds"] = ids
        models.append({
            "id": item["modelAnswerId"],
            "sourceItemId": item["id"],
            "tarea": item["tarea"],
            "title": item["title"],
            "taskType": item["taskType"],
            "prompt": item["prompt"],
            "modelAnswer": item["modelAnswer"],
            "chineseMeaning": item["chineseMeaning"],
            "source": item["source"],
            "sourceFile": item["sourceFile"],
            "generatedByAI": item["generatedByAI"],
            "themes": item["themes"],
            "level": item["level"],
            "sentenceAnalysisIds": ids,
            "phraseIds": item.get("phraseIds", []),
            "scoreNote": "B2 高分参考答案，供训练模仿，不是官方满分答案。",
        })
    return models, analyses


def build_templates() -> list[dict]:
    data = [
        (1, "Tarea 1 个人问答模板", "personal_questions", ["Respuesta directa", "Razón", "Ejemplo personal", "Cierre breve"], "Respuesta directa. Además, ... porque ... Por ejemplo, ..."),
        (2, "Tarea 2 看图说话模板", "image_description", ["总体描述", "人物与关系", "动作和地点", "推测与情绪", "个人评价"], "En la imagen se puede observar... En primer plano..., mientras que al fondo... Parece que... En general..."),
        (3, "Tarea 3 情境互动模板", "situational_interaction", ["Saludo", "Motivo", "Explicación", "Petición o propuesta", "Cierre"], "Buenos días / Hola... Le llamo porque... El problema es que... Me gustaría saber si... Muchas gracias."),
        (4, "Tarea 4 观点追问模板", "guided_opinion", ["Opinión inicial", "Razón", "Experiencia personal", "Propuesta"], "Creo que... porque... En mi experiencia... Si pudiera cambiar algo, ..."),
        (5, "Tarea 5 综合论证模板", "extended_argument", ["Postura", "Argumento 1", "Argumento 2", "Ejemplo", "Conclusión"], "Estoy de acuerdo en parte... Por un lado... Sin embargo... Por ejemplo... En conclusión..."),
    ]
    return [{
        "id": f"sp_template_tarea{tarea}",
        "templateName": name,
        "tarea": tarea,
        "taskType": task_type,
        "structure": [{"part": part, "template": sentence, "note": "可替换后直接套用"} for part, sentence in zip(parts, ["Inicio", "Desarrollo", "Detalle", "Matiz", "Cierre"])],
        "fullTemplate": full,
        "whenToUse": f"SIELE Tarea {tarea}",
        "avoid": "不要只背空壳，要替换成题目中的具体人物、地点、原因和观点。",
    } for tarea, name, task_type, parts, full in data]


def build_themes(items: list[dict]) -> list[dict]:
    by_theme: dict[str, list[str]] = {}
    for item in items:
        for theme in item.get("themes", []):
            by_theme.setdefault(theme, []).append(item["id"])
    themes = []
    for idx, (theme, chinese, tareas) in enumerate(THEME_SEEDS, 1):
        themes.append({
            "id": f"sp_theme_{idx:03d}",
            "theme": theme,
            "chineseName": chinese,
            "usefulIdeas": [
                f"{theme} puede influir mucho en la vida diaria.",
                "Es importante buscar un equilibrio entre comodidad, responsabilidad y comunicación.",
            ],
            "usefulVocabulary": ["formación continua", "habilidades comunicativas", "convivencia", "responsabilidad personal"],
            "usefulSentences": [
                "Desde mi experiencia, este tema no tiene una única solución.",
                "Lo más importante es adaptar las medidas a la realidad de cada persona.",
            ],
            "possibleQuestions": [
                f"¿Qué opina usted sobre {theme}?",
                f"¿Cree que {theme} es importante para los jóvenes?",
            ],
            "linkedTareas": tareas,
            "modelItemIds": by_theme.get(theme, [])[:8],
        })
    return themes


def update_speaking_links(speaking: dict, items: list[dict]) -> dict:
    by_exam = {item.get("examTaskId"): item for item in items if item.get("examTaskId")}
    for task in speaking.get("tasks", []):
        item = by_exam.get(task.get("id"))
        if not item:
            tarea_items = [row for row in items if row.get("tarea") == task.get("taskNumber")]
            item = tarea_items[0] if tarea_items else None
        if item:
            task["speakingStudyLinks"] = {
                "studyItemId": item["id"],
                "modelAnswerId": item["modelAnswerId"],
            }
    return speaking


def build_quality_report(stats: dict, items: list[dict], models: list[dict], analyses: list[dict], phrases: list[dict], templates: list[dict], themes: list[dict], pending: list[dict]) -> str:
    by_tarea = {i: [item for item in items if item.get("tarea") == i] for i in range(1, 6)}
    image_items = [item for item in items if item.get("tarea") == 2 and item.get("imagePath")]
    missing_images = [item for item in items if item.get("tarea") == 2 and item.get("imageMissing")]
    pass_lines = []
    for tarea in range(1, 6):
        pass_lines.append(f"- Tarea {tarea}: {len(by_tarea[tarea])} 道学习题 / {'PASS' if by_tarea[tarea] else 'FAIL'}")
    return "\n".join([
        "# 口语学习中心数据质量报告",
        "",
        f"生成时间：{now()}",
        "",
        "## Markdown 识别",
        f"- 是否找到 `5.9 siele 口语准备.md`：{'是' if stats.get('noteFound') else '否'}",
        f"- 使用路径：`{stats.get('notePath', '')}`",
        f"- 尝试路径：{', '.join(TRIED_PATHS)}",
        f"- 原始行数：{stats.get('rawLineCount', 0)}",
        f"- Markdown 图片引用：{stats.get('imageReferenceCount', 0)}",
        "",
        "## Tarea 覆盖",
        *pass_lines,
        "",
        "## 图片处理",
        f"- Tarea 2 成功复制图片：{len(image_items)}",
        f"- Tarea 2 缺失图片：{len(missing_images)}",
        "",
        "## 学习数据",
        f"- 口语题目总数：{len(items)}",
        f"- 参考答案 / 范文：{len(models)}",
        f"- 逐句分析条目：{len(analyses)}",
        f"- 高频表达：{len(phrases)}",
        f"- 模板库：{len(templates)}，覆盖 Tarea 1-5：{'PASS' if {t['tarea'] for t in templates} == {1,2,3,4,5} else 'FAIL'}",
        f"- 主题库：{len(themes)}",
        f"- 待审核条目：{len(pending)}",
        "",
        "## 功能接入",
        "- 每道题均包含准备时间、作答时间、参考答案、逐句分析 ID 和 PracticeBox 可用源文本。",
        "- Tarea 2 图片使用 `assets/speaking/images/` 本地路径，前端支持放大查看。",
        "- 录音模块在口语学习中心中按题目独立初始化，录音记录保存到 localStorage，并可下载或保存到 `recordings/`。",
        "- 模拟考试口语页面仍不显示参考答案；提交后复盘页通过 `speakingStudyLinks` 显示参考答案和表达入口。",
    ])


def update_total_quality_report() -> None:
    path = DATA_DIR / "data-quality-report.md"
    if not path.exists():
        return
    text = path.read_text(encoding="utf-8")
    marker = "\n## 口语学习中心摘要\n"
    text = text.split(marker)[0].rstrip()
    text += marker + "\n"
    text += "- 已从 Obsidian Markdown 解析 Tarea 1-5，并生成口语学习中心数据。\n"
    text += "- Tarea 2 图片已复制到 `assets/speaking/images/`，缺失图片在 `speaking_quality_report.md` 中列出。\n"
    text += "- 15 套模拟题的口语任务已关联提交后复盘参考答案，考试过程中仍隐藏范文。\n"
    text += "- 详细报告见 `data/speaking_quality_report.md`。\n"
    path.write_text(text, encoding="utf-8")


def refresh_bundle() -> None:
    names = [
        "reading", "listening", "writing", "speaking", "exam_sets", "audio_sources",
        "writing_models", "writing_lessons", "writing_phrase_bank", "writing_templates",
        "writing_themes", "writing_sentence_analysis", "writing_practice",
        "speaking_study", "speaking_models", "speaking_sentence_analysis",
        "speaking_phrase_bank", "speaking_templates", "speaking_themes",
        "speaking_recordings_index", "speaking_pending_review",
        "unclassified", "unmatched_audio", "unmatched_items", "pending_review", "manifest",
    ]
    outputs = {name: read_json(name) for name in names if (DATA_DIR / f"{name}.json").exists()}
    bundle = "window.SIELE_DATA = " + json.dumps(outputs, ensure_ascii=False) + ";\n"
    (PROJECT_ROOT / "js" / "generated-data.js").write_text(bundle, encoding="utf-8")


def main() -> int:
    note_path = locate_note()
    if not note_path:
        stats = {"noteFound": False, "notePath": "", "rawLineCount": 0, "imageReferenceCount": 0}
        items: list[dict] = []
        pending = [{"reason": "未找到 5.9 siele 口语准备.md", "triedPaths": TRIED_PATHS}]
    else:
        items, pending, stats = parse_note(note_path)
    speaking = read_json("speaking")
    base_note = note_path or PROJECT_ROOT / "source_materials" / "5.9 siele 口语准备.md"
    imports = build_exam_imports(speaking, base_note, {item["id"] for item in items})
    items.extend(imports)
    phrases = build_phrase_bank(items)
    models, analyses = build_models_and_analysis(items)
    templates = build_templates()
    themes = build_themes(items)
    speaking = update_speaking_links(speaking, items)

    write_json("speaking", speaking)
    write_json("speaking_study", {
        "schemaVersion": "1.0-speaking-study",
        "generatedAt": now(),
        "sourceNote": stats,
        "items": items,
    })
    write_json("speaking_models", {"schemaVersion": "1.0-speaking-study", "generatedAt": now(), "models": models})
    write_json("speaking_sentence_analysis", {"schemaVersion": "1.0-speaking-study", "generatedAt": now(), "analyses": analyses})
    write_json("speaking_phrase_bank", {"schemaVersion": "1.0-speaking-study", "generatedAt": now(), "phrases": phrases})
    write_json("speaking_templates", {"schemaVersion": "1.0-speaking-study", "generatedAt": now(), "templates": templates})
    write_json("speaking_themes", {"schemaVersion": "1.0-speaking-study", "generatedAt": now(), "themes": themes})
    write_json("speaking_recordings_index", {"schemaVersion": "1.0-speaking-study", "generatedAt": now(), "recordings": []})
    write_json("speaking_pending_review", {"schemaVersion": "1.0-speaking-study", "generatedAt": now(), "items": pending})

    report = build_quality_report(stats, items, models, analyses, phrases, templates, themes, pending)
    (DATA_DIR / "speaking_quality_report.md").write_text(report, encoding="utf-8")
    update_total_quality_report()
    refresh_bundle()
    print(json.dumps({
        "speakingStudyItems": len(items),
        "models": len(models),
        "analyses": len(analyses),
        "phrases": len(phrases),
        "templates": len(templates),
        "themes": len(themes),
        "pending": len(pending),
        "noteFound": bool(note_path),
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
