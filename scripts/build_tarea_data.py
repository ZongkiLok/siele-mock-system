#!/usr/bin/env python3
"""Build strict Module -> Tarea data for the local SIELE B2 simulator.

The previous extractor favored recall and turned too many fragments into
standalone items. This builder favors precision: only complete Tarea-level
structures enter the formal exam data. Everything uncertain is kept for review.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import unicodedata
from collections import defaultdict
from datetime import datetime
from pathlib import Path

from docx import Document
try:
    from pypdf import PdfReader
except ModuleNotFoundError:  # PDF extraction is helpful, but not required to build the curated sets.
    PdfReader = None


PROJECT_ROOT = Path(__file__).resolve().parents[1]
SOURCE_ROOT = Path(os.environ.get("SIELE_SOURCE", "<local-source-materials>"))
DATA_DIR = PROJECT_ROOT / "data"
ASSETS_DIR = PROJECT_ROOT / "assets"

AUDIO_EXTS = {".mp3", ".m4a", ".wav", ".aac", ".ogg", ".wma"}
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
DOC_EXTS = {".pdf", ".docx", ".doc", ".txt", ".rtf", ".zip", ".rar", ".cfg", ""}

MODULE_META = {
    "reading": ("Comprensión de lectura", 60),
    "listening": ("Comprensión auditiva", 55),
    "writing": ("Expresión e interacción escritas", 50),
    "speaking": ("Expresión e interacción orales", 20),
}

READING_INSTRUCTIONS = {
    1: "Usted va a leer cinco textos breves. Elija la opción correcta para cada pregunta.",
    2: "Usted va a leer un correo o una carta. Elija la opción correcta para cada pregunta.",
    3: "Usted va a leer varios textos breves. Relacione cada pregunta con la persona o el texto correspondiente.",
    4: "Usted va a leer textos con fragmentos que faltan. Elija el fragmento correcto para cada hueco.",
    5: "Usted va a leer un texto en el que faltan palabras. Elija la opción correcta para cada hueco.",
}

LISTENING_INSTRUCTIONS = {
    1: "Va a escuchar una conversación dos veces. Complete cada frase con la opción correcta.",
    2: "Va a escuchar varios anuncios o noticias dos veces. Elija la opción correcta.",
    3: "Va a escuchar a varias personas dos veces. Relacione cada intervención con la frase correspondiente.",
    4: "Va a escuchar una entrevista dos veces. Elija la opción correcta.",
    5: "Va a escuchar fragmentos de una conferencia dos veces. Elija la opción correcta para cada fragmento.",
    6: "Va a escuchar una conferencia dos veces. Seleccione las frases correctas.",
}

READING_TYPES = {
    1: "single_choice",
    2: "single_choice",
    3: "matching",
    4: "sentence_insertion",
    5: "cloze",
}

LISTENING_TYPES = {
    1: "matching_cloze",
    2: "single_choice",
    3: "matching",
    4: "single_choice",
    5: "single_choice",
    6: "multiple_choice",
}


def ensure_dirs() -> None:
    for path in [
        DATA_DIR,
        DATA_DIR / "backup",
        ASSETS_DIR / "audio",
        ASSETS_DIR / "images",
        ASSETS_DIR / "documents",
        ASSETS_DIR / "documents" / "extracted_text",
        PROJECT_ROOT / "recordings",
    ]:
        path.mkdir(parents=True, exist_ok=True)


def rel_source(path: Path) -> str:
    return str(path.relative_to(SOURCE_ROOT))


def normalize(text: str) -> str:
    value = unicodedata.normalize("NFKD", str(text))
    value = "".join(ch for ch in value if not unicodedata.combining(ch))
    return re.sub(r"\s+", " ", value.lower()).strip()


def compact(text: str) -> str:
    return re.sub(r"[^a-z0-9ñ]+", "", normalize(text))


def slug(text: str, limit: int = 72) -> str:
    value = unicodedata.normalize("NFKD", str(text))
    value = "".join(ch for ch in value if not unicodedata.combining(ch))
    value = re.sub(r"[^A-Za-z0-9._-]+", "_", value).strip("._-")
    return (value or "asset")[:limit]


def short_hash(text: str) -> str:
    return hashlib.sha1(text.encode("utf-8", "ignore")).hexdigest()[:10]


def clean_text(text: str) -> str:
    text = text.replace("\xa0", " ").replace("\u3000", " ")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def asset_kind(path: Path) -> str:
    ext = path.suffix.lower()
    if ext in AUDIO_EXTS:
        return "audio"
    if ext in IMAGE_EXTS:
        return "images"
    return "documents"


def link_or_copy(src: Path, dest: Path) -> None:
    if dest.exists():
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    try:
        os.link(src, dest)
    except OSError:
        shutil.copy2(src, dest)


def make_asset(path: Path) -> str:
    rel = rel_source(path)
    ext = path.suffix.lower() or ".bin"
    dest = ASSETS_DIR / asset_kind(path) / f"{slug(path.stem)}_{short_hash(rel)}{ext}"
    link_or_copy(path, dest)
    return str(dest.relative_to(PROJECT_ROOT))


def docx_text(path: Path) -> str:
    doc = Document(str(path))
    parts: list[str] = []
    for para in doc.paragraphs:
        if para.text.strip():
            parts.append(para.text.strip())
    return clean_text("\n".join(parts))


def table_text(table) -> str:
    rows = []
    for row in table.rows:
        cells = [cell.text.strip().replace("\n", " / ") for cell in row.cells if cell.text.strip()]
        if cells:
            rows.append(" | ".join(cells))
    return clean_text("\n".join(rows))


def pdf_excerpt(path: Path) -> tuple[str, str]:
    if PdfReader is None:
        return "", "skipped: pypdf is not installed"
    try:
        reader = PdfReader(str(path), strict=False)
        parts = []
        for page in reader.pages[:5]:
            try:
                parts.append(page.extract_text() or "")
            except Exception:
                pass
        text = clean_text("\n".join(parts))
        return text[:3000], "ok" if text else "empty"
    except Exception as exc:
        return "", f"failed: {exc}"


def split_section(text: str, start_pattern: str, end_patterns: list[str]) -> str:
    start = re.search(start_pattern, text, re.I | re.M)
    if not start:
        return ""
    tail = text[start.end() :]
    ends = []
    for pattern in end_patterns:
        match = re.search(pattern, tail, re.I | re.M)
        if match:
            ends.append(match.start())
    return clean_text(tail[: min(ends)] if ends else tail)


def split_tareas(text: str) -> dict[int, str]:
    matches = list(re.finditer(r"(?im)^\s*Tarea\s*([1-6])\b", text))
    chunks: dict[int, str] = {}
    for idx, match in enumerate(matches):
        number = int(match.group(1))
        end = matches[idx + 1].start() if idx + 1 < len(matches) else len(text)
        chunks[number] = clean_text(text[match.end() : end])
    return chunks


def answer_map_from_table(table) -> dict[int, list[str]]:
    rows = [[cell.text.strip() for cell in row.cells] for row in table.rows]
    result: dict[int, list[str]] = defaultdict(list)
    for row_index in range(0, len(rows) - 1, 2):
        header = rows[row_index]
        answers = rows[row_index + 1]
        col = 0
        while col < min(len(header), len(answers)):
            task_match = re.match(r"(?i)^tarea\s*([1-6])$", header[col].strip())
            if not task_match:
                col += 1
                continue
            tarea = int(task_match.group(1))
            col += 1
            while col < min(len(header), len(answers)):
                if re.match(r"(?i)^tarea\s*[1-6]$", header[col].strip()):
                    break
                if re.match(r"^\d+$", header[col].strip()):
                    answer = answers[col].strip().upper()
                    if re.match(r"^[A-ZÑ]$", answer):
                        result[tarea].append(answer)
                col += 1
    return dict(result)


def labeled_options_from_lines(lines: list[str], allowed: str = "ABCDEFGHIJKLMNOPQRSTUVWXYZÑ") -> list[dict]:
    options: list[dict] = []
    seen = set()
    for line in lines:
        stripped = line.strip()
        match = re.match(rf"^([{allowed}a-zñ])[\).]\s+(.+)", stripped)
        if not match:
            continue
        label = match.group(1).upper()
        text = clean_text(match.group(2))
        if label in allowed and len(text) >= 1 and label not in seen:
            options.append({"label": label, "text": text})
            seen.add(label)
    return options


def inline_option_pool(text: str, allowed: str = "ABCDEFGHIJKLMNOPQRSTUVWXYZÑ") -> list[dict]:
    line_text = clean_text(text.replace("\n", " "))
    options = []
    seen = set()
    pattern = rf"\b([{allowed}])[\).]?\s+(.+?)(?=\s+[{allowed}][\).]?\s+|$)"
    for label, value in re.findall(pattern, line_text):
        value = clean_text(value)
        if 1 <= len(value) <= 120 and label not in seen:
            options.append({"label": label, "text": value})
            seen.add(label)
    return options


def first_question_index(lines: list[str]) -> int | None:
    for idx, line in enumerate(lines):
        if re.match(r"^\s*\d{1,2}[\).]\s+\S", line):
            return idx
        if re.match(r"^\s*(Persona|Fragmento)\s+\d+\s*[:_]", line, re.I):
            return idx
    return None


def material_before_questions(chunk: str) -> str:
    lines = [line.rstrip() for line in chunk.splitlines()]
    idx = first_question_index(lines)
    if idx is None:
        return clean_text(chunk)
    return clean_text("\n".join(lines[:idx]))


def parse_single_choice_questions(chunk: str, answers: list[str], prefix: str) -> list[dict]:
    lines = [line.rstrip() for line in chunk.splitlines() if line.strip()]
    starts = [i for i, line in enumerate(lines) if re.match(r"^\s*\d{1,2}[\).]\s+\S", line)]
    questions: list[dict] = []
    for pos, start in enumerate(starts):
        end = starts[pos + 1] if pos + 1 < len(starts) else len(lines)
        block = lines[start:end]
        q_lines = []
        option_lines = []
        for line in block:
            if re.match(r"^\s*[A-Ca-c][\).]\s+", line):
                option_lines.append(line)
            elif not option_lines:
                q_lines.append(line)
        options = labeled_options_from_lines(option_lines, "ABC")
        if len(options) < 2:
            continue
        question = clean_text("\n".join(q_lines))
        question = re.sub(r"^\s*\d{1,2}[\).]\s*", "", question).strip()
        answer = answers[len(questions)] if len(questions) < len(answers) else None
        questions.append(
            {
                "id": f"{prefix}_q{len(questions)+1:02d}",
                "type": "single_choice",
                "question": question,
                "options": options,
                "answer": answer,
                "sourceConfidence": "high" if answer else "medium",
                "generatedByAI": False,
            }
        )
    return questions


def parse_matching_from_pool(chunk: str, answers: list[str], prefix: str, label: str) -> tuple[list[dict], list[dict]]:
    lines = [line.rstrip() for line in chunk.splitlines() if line.strip()]
    idx = first_question_index(lines)
    pool_text = "\n".join(lines[:idx]) if idx is not None else chunk
    options = labeled_options_from_lines(pool_text.splitlines()) or inline_option_pool(pool_text)
    q_lines = lines[idx:] if idx is not None else []
    prompts = []
    for line in q_lines:
        if re.match(r"^\s*\d{1,2}[\).]\s+\S", line) or re.match(r"^\s*(Persona|Fragmento)\s+\d+", line, re.I):
            prompts.append(line)
    if not prompts and answers:
        prompts = [f"{label} {i+1}" for i in range(len(answers))]
    questions = []
    for i, answer in enumerate(answers):
        prompt = prompts[i] if i < len(prompts) else f"{label} {i+1}"
        prompt = re.sub(r"^\s*\d{1,2}[\).]\s*", "", prompt).strip()
        questions.append(
            {
                "id": f"{prefix}_q{i+1:02d}",
                "type": "matching",
                "question": prompt,
                "options": options,
                "answer": answer,
                "sourceConfidence": "high" if options and answer else "medium",
                "generatedByAI": False,
            }
        )
    return questions, options


def person_options_from_material(material: str) -> list[dict]:
    names = []
    for line in material.splitlines():
        stripped = line.strip()
        if re.match(r"^[A-ZÁÉÍÓÚÜÑ]{3,}(?:\s+[A-ZÁÉÍÓÚÜÑ]{3,})?$", stripped):
            if stripped not in names:
                names.append(stripped)
    return [{"label": chr(ord("A") + idx), "text": name.title()} for idx, name in enumerate(names[:8])]


def apply_options_to_questions(questions: list[dict], options: list[dict]) -> list[dict]:
    if not options:
        return questions
    for question in questions:
        question["options"] = options
        if question.get("answer"):
            question["sourceConfidence"] = "high"
    return questions


def parse_cloze_from_table(table, answers: list[str], prefix: str) -> list[dict]:
    questions = []
    for row in table.rows:
        cells = [cell.text.strip() for cell in row.cells]
        if not cells or not re.match(r"^\d+$", cells[0]):
            continue
        number = int(cells[0])
        options = []
        for cell in cells[1:]:
            match = re.match(r"^\s*([A-Ca-c])[\).]?\s*(.+)", cell)
            if match:
                options.append({"label": match.group(1).upper(), "text": clean_text(match.group(2))})
        if len(options) >= 2:
            questions.append(
                {
                    "id": f"{prefix}_q{number:02d}",
                    "type": "single_choice",
                    "question": f"Hueco {number}",
                    "options": options,
                    "answer": answers[number - 1] if number - 1 < len(answers) else None,
                    "sourceConfidence": "high" if number - 1 < len(answers) else "medium",
                    "generatedByAI": False,
                }
            )
    return questions


def parse_fragment_choice_questions(chunk: str, answers: list[str], prefix: str) -> list[dict]:
    lines = [line.rstrip() for line in chunk.splitlines() if line.strip()]
    starts = [i for i, line in enumerate(lines) if re.match(r"^\s*Fragmento\s+\d+", line, re.I)]
    questions = []
    for pos, start in enumerate(starts):
        end = starts[pos + 1] if pos + 1 < len(starts) else len(lines)
        block = lines[start:end]
        prompt = block[0].strip()
        option_lines = [line for line in block[1:] if re.match(r"^\s*[a-cA-C][\).]\s+", line)]
        options = labeled_options_from_lines(option_lines, "ABC")
        if len(options) < 2:
            continue
        answer = answers[len(questions)] if len(questions) < len(answers) else None
        questions.append(
            {
                "id": f"{prefix}_q{len(questions)+1:02d}",
                "type": "single_choice",
                "question": prompt,
                "options": options,
                "answer": answer,
                "sourceConfidence": "high" if answer else "medium",
                "generatedByAI": False,
            }
        )
    return questions


def parse_multiple_choice_statements(chunk: str, answers: list[str], prefix: str) -> list[dict]:
    lines = [line.rstrip() for line in chunk.splitlines() if line.strip()]
    options = labeled_options_from_lines(lines, "ABCDEFGHIJKL")
    if len(options) < 6:
        return []
    return [
        {
            "id": f"{prefix}_q01",
            "type": "multiple_choice",
            "question": "Seleccione las seis frases correctas.",
            "options": options,
            "answer": answers,
            "sourceConfidence": "high" if answers else "medium",
            "generatedByAI": False,
        }
    ]


def transcript_for(transcription_section: str, tarea: int) -> str:
    chunks = split_tareas(transcription_section)
    return chunks.get(tarea, "")


def audio_assets_for_exam(folder: Path, exam_number: int) -> dict[int, str]:
    result = {}
    for path in folder.iterdir():
        if path.suffix.lower() not in AUDIO_EXTS:
            continue
        raw = normalize(path.stem)
        key = compact(path.stem)
        for tarea in range(1, 7):
            markers = [
                f"听力{exam_number}.{tarea}",
                f"examen {exam_number} tarea {tarea}",
                f"examen {exam_number} t{tarea}",
            ]
            compact_markers = [
                f"examen{exam_number}tarea{tarea}",
                f"examen{exam_number}t{tarea}",
            ]
            if any(marker in raw for marker in markers) or any(marker in key for marker in compact_markers):
                result[tarea] = make_asset(path)
    return result


def make_task_id(module: str, exam_number: int, tarea: int) -> str:
    return f"{module}_exam_{exam_number}_tarea_{tarea}"


def build_reading_tasks(path: Path, exam_number: int, text: str, doc: Document) -> list[dict]:
    asset = make_asset(path)
    section = split_section(text, r"^\s*Lectura\s*$", [r"^\s*Auditiva\s*$", r"^\s*Escrita\s*$", r"^\s*Oral\s*$"])
    chunks = split_tareas(section)
    answers = answer_map_from_table(doc.tables[6]) if len(doc.tables) > 6 else {}
    tasks = []
    for tarea in range(1, 6):
        chunk = chunks.get(tarea, "")
        ans = answers.get(tarea, [])
        prefix = make_task_id("reading", exam_number, tarea)
        materials = []
        questions = []
        if tarea == 1:
            for idx, table in enumerate(doc.tables[:5], start=1):
                materials.append({"id": f"{prefix}_text_{idx}", "type": "text", "title": f"Texto {idx}", "content": table_text(table)})
            questions = parse_single_choice_questions(chunk, ans, prefix)
        elif tarea in {2, 3}:
            material_text = material_before_questions(chunk)
            materials.append({"id": f"{prefix}_text_1", "type": "text", "title": "Texto", "content": material_text})
            if tarea == 2:
                questions = parse_single_choice_questions(chunk, ans, prefix)
            else:
                questions, options = parse_matching_from_pool(chunk, ans, prefix, "Pregunta")
                if not options:
                    options = person_options_from_material(material_text)
                    questions = apply_options_to_questions(questions, options)
                if options:
                    materials.append({"id": f"{prefix}_options", "type": "options", "title": "Opciones", "content": options})
        elif tarea == 4:
            questions, options = parse_matching_from_pool(chunk, ans, prefix, "Hueco")
            materials.append({"id": f"{prefix}_text_1", "type": "text", "title": "Textos con huecos", "content": material_before_questions(chunk)})
            if options:
                materials.append({"id": f"{prefix}_fragments", "type": "options", "title": "Fragmentos", "content": options})
        elif tarea == 5:
            materials.append({"id": f"{prefix}_text_1", "type": "text", "title": "Texto con huecos", "content": material_before_questions(chunk)})
            questions = parse_cloze_from_table(doc.tables[5], ans, prefix) if len(doc.tables) > 5 else []
        if questions:
            tasks.append(
                {
                    "id": prefix,
                    "examId": f"examen_{exam_number}",
                    "title": f"Examen {exam_number} - Tarea {tarea}",
                    "taskNumber": tarea,
                    "taskType": READING_TYPES[tarea],
                    "level": "B2",
                    "instructions": READING_INSTRUCTIONS[tarea],
                    "materials": materials,
                    "questions": questions,
                    "sourceFiles": [rel_source(path)],
                    "sourceAssets": [asset],
                    "sourceConfidence": "high",
                    "generatedByAI": False,
                }
            )
    return tasks


def build_listening_tasks(path: Path, exam_number: int, text: str, doc: Document) -> tuple[list[dict], set[str]]:
    folder = path.parent
    asset = make_asset(path)
    section = split_section(text, r"^\s*Auditiva\s*$", [r"^\s*Escrita\s*$", r"^\s*Oral\s*$", r"^\s*Soluciones\s*$"])
    transcriptions = split_section(text, r"^\s*Transcripciones\s*$", [])
    chunks = split_tareas(section)
    answers = answer_map_from_table(doc.tables[7]) if len(doc.tables) > 7 else {}
    audios = audio_assets_for_exam(folder, exam_number)
    used_audio = set()
    tasks = []
    for tarea in range(1, 7):
        chunk = chunks.get(tarea, "")
        ans = answers.get(tarea, [])
        if not chunk and not audios.get(tarea):
            continue
        prefix = make_task_id("listening", exam_number, tarea)
        audio_path = audios.get(tarea)
        if audio_path:
            used_audio.add(audio_path)
        audio_item = {
            "id": f"{prefix}_audio_1",
            "title": f"Examen {exam_number} - Tarea {tarea}",
            "audioPath": audio_path,
            "transcript": transcript_for(transcriptions, tarea),
            "playLimit": 2,
            "sourceConfidence": "high" if audio_path else "low",
        }
        materials = [{"id": f"{prefix}_instructions", "type": "text", "title": "Instrucciones", "content": LISTENING_INSTRUCTIONS[tarea]}]
        questions = []
        if tarea == 1:
            questions, options = parse_matching_from_pool(chunk, ans, prefix, "Frase")
            if not questions:
                pool = inline_option_pool(material_before_questions(chunk))
                q_lines = [line for line in chunk.splitlines() if re.match(r"^\s*\d{1,2}[\).]\s+", line)]
                for idx, line in enumerate(q_lines):
                    answer = ans[idx] if idx < len(ans) else None
                    questions.append(
                        {
                            "id": f"{prefix}_q{idx+1:02d}",
                            "type": "matching",
                            "question": re.sub(r"^\s*\d{1,2}[\).]\s*", "", line).strip(),
                            "options": pool,
                            "answer": answer,
                            "linkedAudio": audio_item["id"],
                            "sourceConfidence": "high" if answer and pool else "medium",
                            "generatedByAI": False,
                        }
                    )
            else:
                for question in questions:
                    question["linkedAudio"] = audio_item["id"]
        elif tarea in {2, 4, 5}:
            questions = parse_fragment_choice_questions(chunk, ans, prefix) if tarea == 5 else parse_single_choice_questions(chunk, ans, prefix)
            for question in questions:
                question["linkedAudio"] = audio_item["id"]
        elif tarea == 3:
            questions, options = parse_matching_from_pool(chunk, ans, prefix, "Persona")
            for question in questions:
                question["linkedAudio"] = audio_item["id"]
        elif tarea == 6:
            questions = parse_multiple_choice_statements(chunk, ans, prefix)
            for question in questions:
                question["linkedAudio"] = audio_item["id"]
        if questions:
            tasks.append(
                {
                    "id": prefix,
                    "examId": f"examen_{exam_number}",
                    "title": f"Examen {exam_number} - Tarea {tarea}",
                    "taskNumber": tarea,
                    "taskType": LISTENING_TYPES[tarea],
                    "level": "B2",
                    "instructions": LISTENING_INSTRUCTIONS[tarea],
                    "materials": materials,
                    "audioItems": [audio_item],
                    "questions": questions,
                    "sourceFiles": [rel_source(path)],
                    "sourceAssets": [asset],
                    "sourceConfidence": "high" if audio_path else "medium",
                    "generatedByAI": False,
                }
            )
        else:
            tasks.append(
                {
                    "id": prefix,
                    "examId": f"examen_{exam_number}",
                    "title": f"Examen {exam_number} - Tarea {tarea}",
                    "taskNumber": tarea,
                    "taskType": LISTENING_TYPES[tarea],
                    "level": "B2",
                    "instructions": LISTENING_INSTRUCTIONS[tarea],
                    "materials": materials,
                    "audioItems": [audio_item],
                    "questions": [],
                    "sourceFiles": [rel_source(path)],
                    "sourceAssets": [asset],
                    "sourceConfidence": "low",
                    "needsReview": True,
                    "generatedByAI": False,
                }
            )
    return tasks, used_audio


def generated_writing_tasks(exam_number: int, source_file: str) -> list[dict]:
    prompts = {
        1: [
            (
                1,
                "Correo formal",
                "Usted ha participado en un curso intensivo de español en una academia. Escriba un correo al coordinador para agradecer la experiencia, explicar qué aspectos le resultaron más útiles y proponer una mejora para futuras ediciones.",
                100,
                150,
                25,
            ),
            (
                2,
                "Artículo de opinión",
                "Una revista digital ha abierto un debate sobre si las ciudades deberían limitar el uso del coche privado en el centro. Escriba un texto en el que exponga su opinión, presente argumentos y proponga medidas equilibradas.",
                250,
                300,
                30,
            ),
        ],
        2: [
            (
                1,
                "Mensaje formal",
                "Usted reservó una visita cultural organizada por su universidad, pero no podrá asistir. Escriba al responsable para explicar la situación, pedir información sobre un posible cambio de fecha y solicitar la devolución del importe si no fuera posible.",
                100,
                150,
                25,
            ),
            (
                2,
                "Texto argumentativo",
                "En un foro de estudiantes se debate si la inteligencia artificial mejora realmente el aprendizaje de idiomas. Escriba un texto argumentativo con ventajas, riesgos y una conclusión personal.",
                250,
                300,
                30,
            ),
        ],
    }
    tasks = []
    for tarea, title, prompt, min_words, max_words, minutes in prompts[exam_number]:
        tasks.append(
            {
                "id": make_task_id("writing", exam_number, tarea),
                "examId": f"examen_{exam_number}",
                "title": f"Examen {exam_number} - Tarea {tarea}: {title}",
                "taskNumber": tarea,
                "taskType": "written_response",
                "level": "B2",
                "instructions": "Redacte el texto siguiendo la situación comunicativa propuesta.",
                "materials": [{"id": f"writing_exam_{exam_number}_tarea_{tarea}_prompt", "type": "prompt", "title": title, "content": prompt}],
                "prompt": prompt,
                "timeLimitMinutes": minutes,
                "minWords": min_words,
                "maxWords": max_words,
                "sourceFiles": [source_file],
                "sourceAssets": [],
                "sourceConfidence": "medium",
                "generatedByAI": True,
            }
        )
    return tasks


def generated_speaking_tasks(exam_number: int, source_file: str) -> list[dict]:
    if exam_number == 1:
        tarea3 = "Usted se casa dentro de unos meses y quiere invitar a un primo que vive en otro país. Llámelo, salude, explique cómo conoció a su pareja e invítelo a la boda indicando cuándo y cómo será."
    else:
        tarea3 = "Usted quiere cambiar de clase en una academia de español. Hable con la directora, preséntese, explique por qué necesita otro horario y diga cuándo puede asistir."
    prompts = [
        (1, "Preguntas personales", "Responda a preguntas breves sobre su vida, sus estudios, su ciudad, sus planes y sus intereses.", 15, 30, True),
        (2, "Descripción de una fotografía", "Describa una fotografía: personas, lugar, acciones, objetos y posibles sentimientos de los protagonistas.", 120, 120, False),
        (3, "Situación de interacción", tarea3, 60, 90, False),
        (4, "Presentación breve", "Prepare una exposición sobre una medida útil para mejorar la convivencia en una ciudad grande. Presente el problema, explique causas y proponga soluciones.", 60, 120, True),
        (5, "Defensa de una opinión", "Defienda su opinión sobre si es mejor estudiar en línea o asistir a clases presenciales. Presente argumentos y responda a posibles objeciones.", 60, 120, True),
    ]
    tasks = []
    for tarea, title, prompt, prep, response, generated in prompts:
        tasks.append(
            {
                "id": make_task_id("speaking", exam_number, tarea),
                "examId": f"examen_{exam_number}",
                "title": f"Examen {exam_number} - Tarea {tarea}: {title}",
                "taskNumber": tarea,
                "taskType": "oral_response",
                "level": "B2",
                "instructions": "Prepare su respuesta y grábela dentro del tiempo indicado.",
                "materials": [{"id": f"speaking_exam_{exam_number}_tarea_{tarea}_prompt", "type": "prompt", "title": title, "content": prompt}],
                "prompt": prompt,
                "preparationSeconds": prep,
                "responseSeconds": response,
                "sourceFiles": [source_file],
                "sourceAssets": [],
                "sourceConfidence": "medium" if generated else "high",
                "generatedByAI": generated,
            }
        )
    return tasks


def classify_unmatched(path: Path) -> str:
    name = normalize(rel_source(path))
    if any(k in name for k in ["听力", "audio", "auditiva", "pista", "transcripcion", "transcripción"]):
        return "listening"
    if any(k in name for k in ["阅读", "lectura"]):
        return "reading"
    if any(k in name for k in ["写作", "escrita", "redaccion", "redacción"]):
        return "writing"
    if any(k in name for k in ["口语", "oral"]):
        return "speaking"
    return "unclassified"


def build_unmatched(used_source_files: set[str], used_audio_assets: set[str]) -> tuple[list[dict], list[dict], list[dict]]:
    unmatched_audio = []
    unmatched_items = []
    unclassified = []
    for path in sorted(p for p in SOURCE_ROOT.rglob("*") if p.is_file()):
        rel = rel_source(path)
        asset = make_asset(path)
        module = classify_unmatched(path)
        ext = path.suffix.lower()
        if ext in AUDIO_EXTS:
            if asset not in used_audio_assets:
                unmatched_audio.append(
                    {
                        "id": f"unmatched_audio_{short_hash(rel)}",
                        "title": path.stem,
                        "sourceFile": rel,
                        "audioPath": asset,
                        "reason": "未能与高置信度 Tarea 题目组绑定，保留待人工审核。",
                        "suggestedModule": "listening" if module != "speaking" else "speaking",
                        "sourceConfidence": "low",
                    }
                )
            continue
        if rel in used_source_files:
            continue
        entry = {
            "id": f"unmatched_item_{short_hash(rel)}",
            "title": path.stem,
            "sourceFile": rel,
            "sourceAsset": asset,
            "suggestedModule": module,
            "reason": "未达到正式题库结构要求，未进入模拟考试。",
            "sourceConfidence": "low",
            "needsReview": True,
        }
        if ext == ".pdf":
            excerpt, status = pdf_excerpt(path)
            entry["extractionStatus"] = status
            entry["textExcerpt"] = excerpt
        unmatched_items.append(entry)
        if module == "unclassified":
            unclassified.append(entry)
    return unmatched_audio, unmatched_items, unclassified


def module_payload(module: str, tasks: list[dict]) -> dict:
    title, minutes = MODULE_META[module]
    return {
        "module": module,
        "title": title,
        "timeLimitMinutes": minutes,
        "generatedAt": datetime.now().isoformat(timespec="seconds"),
        "sourceRoot": str(SOURCE_ROOT),
        "schemaVersion": "2.0-tarea",
        "tasks": tasks,
    }


def count_questions(tasks: list[dict]) -> int:
    return sum(len(task.get("questions", [])) for task in tasks)


def validate(payloads: dict, unmatched_audio: list[dict], unmatched_items: list[dict]) -> tuple[str, list[dict]]:
    issues = []
    def add(kind: str, source: str, problem: str, suggestion: str, fixed: bool = False) -> None:
        issues.append({"type": kind, "source": source, "problem": problem, "suggestion": suggestion, "fixed": fixed})

    reading_q = count_questions(payloads["reading"]["tasks"])
    listening_q = count_questions(payloads["listening"]["tasks"])
    if listening_q > 120:
        add("abnormal_count", "data/listening.json", f"听力有效题数 {listening_q} 偏高。", "检查是否误把音频/转写拆成正式题。")
    if reading_q > 120:
        add("abnormal_count", "data/reading.json", f"阅读有效题数 {reading_q} 偏高。", "检查阅读切分规则。")
    for module in ["reading", "listening", "writing", "speaking"]:
        for task in payloads[module]["tasks"]:
            src = ",".join(task.get("sourceFiles", [])) or task["id"]
            if not task.get("instructions"):
                add("missing_instructions", src, f"{task['id']} 缺少 instructions。", "补充官方风格说明。")
            if not task.get("taskType"):
                add("missing_task_type", src, f"{task['id']} 缺少 taskType。", "补充题型。")
            if module in {"reading", "listening"} and not task.get("materials"):
                add("missing_material", src, f"{task['id']} 缺少材料。", "补充文章、说明或音频材料。")
            if module == "listening":
                if not task.get("audioItems"):
                    add("missing_audio", src, f"{task['id']} 缺少音频。", "绑定音频或移入待审核。")
                for question in task.get("questions", []):
                    if not question.get("linkedAudio"):
                        add("question_without_audio", src, f"{question['id']} 未绑定音频。", "设置 linkedAudio。")
            if module == "writing" and not task.get("prompt"):
                add("missing_prompt", src, f"{task['id']} 缺少写作 prompt。", "补充 prompt。")
            if module == "speaking":
                if not task.get("prompt"):
                    add("missing_prompt", src, f"{task['id']} 缺少口语 prompt。", "补充 prompt。")
                if not task.get("preparationSeconds") or not task.get("responseSeconds"):
                    add("missing_timing", src, f"{task['id']} 缺少准备/作答时间。", "补充计时。")
            for question in task.get("questions", []):
                qsrc = f"{src} -> {question.get('id')}"
                if not question.get("question"):
                    add("missing_question", qsrc, "题目缺少题干。", "移入待审核或补全题干。")
                if question.get("type") in {"single_choice", "matching", "multiple_choice"}:
                    if len(question.get("options", [])) < 2:
                        add("missing_options", qsrc, "选择/匹配题选项少于 2 个。", "补充选项或移入待审核。")
                    if question.get("answer") in [None, "", []]:
                        add("missing_answer", qsrc, "选择/匹配题缺少答案。", "补充答案或标记未评分。")
                if question.get("sourceConfidence") == "low":
                    add("low_confidence", qsrc, "低置信度题目不应进入正式模拟。", "移入 unmatched_items。")
                if len(str(question.get("question", ""))) > 500:
                    add("body_as_question", qsrc, "题干异常过长，疑似正文被误判。", "人工检查切分规则。")
    if len([i for i in unmatched_items if i.get("needsReview")]) > 0:
        add("needs_review", "data/unmatched_items.json", f"{len(unmatched_items)} 个材料未进入正式题库。", "在待审核题库中人工筛选后再结构化。", True)
    if unmatched_audio:
        add("unmatched_audio", "data/unmatched_audio.json", f"{len(unmatched_audio)} 个音频未绑定正式 Tarea。", "根据题目文件名和目录人工绑定。", True)

    lines = [
        "# 数据质量报告",
        "",
        f"生成时间：{datetime.now().isoformat(timespec='seconds')}",
        "",
        "## 总览",
        "",
        f"- 阅读 Tarea：{len(payloads['reading']['tasks'])}，有效题：{reading_q}",
        f"- 听力 Tarea：{len(payloads['listening']['tasks'])}，有效题：{listening_q}",
        f"- 写作 Tarea：{len(payloads['writing']['tasks'])}",
        f"- 口语 Tarea：{len(payloads['speaking']['tasks'])}",
        f"- 未匹配音频：{len(unmatched_audio)}",
        f"- 待审核材料：{len(unmatched_items)}",
        "",
        "## 异常清单",
        "",
    ]
    if not issues:
        lines.append("未发现阻塞性异常。")
    else:
        for idx, issue in enumerate(issues, start=1):
            lines.extend(
                [
                    f"### {idx}. {issue['type']}",
                    "",
                    f"- 文件来源：{issue['source']}",
                    f"- 具体问题：{issue['problem']}",
                    f"- 修复建议：{issue['suggestion']}",
                    f"- 是否已自动修复：{'是' if issue['fixed'] else '否'}",
                    "",
                ]
            )
    return "\n".join(lines), issues


def main() -> int:
    if not SOURCE_ROOT.exists():
        raise SystemExit(f"Source folder not found: {SOURCE_ROOT}")
    ensure_dirs()
    exam_paths = [
        SOURCE_ROOT / "新siele/siele套题X2/siele真题套题1/Examen 1.docx",
        SOURCE_ROOT / "新siele/siele套题X2/siele真题套题2/Examen 2.docx",
    ]
    reading_tasks: list[dict] = []
    listening_tasks: list[dict] = []
    writing_tasks: list[dict] = []
    speaking_tasks: list[dict] = []
    used_sources: set[str] = set()
    used_audio_assets: set[str] = set()
    for exam_number, path in enumerate(exam_paths, start=1):
        doc = Document(str(path))
        text = docx_text(path)
        source_file = rel_source(path)
        used_sources.add(source_file)
        reading_tasks.extend(build_reading_tasks(path, exam_number, text, doc))
        l_tasks, l_audio = build_listening_tasks(path, exam_number, text, doc)
        listening_tasks.extend([task for task in l_tasks if not task.get("needsReview")])
        used_audio_assets |= l_audio
        writing_tasks.extend(generated_writing_tasks(exam_number, source_file))
        speaking_tasks.extend(generated_speaking_tasks(exam_number, source_file))

    unmatched_audio, unmatched_items, unclassified = build_unmatched(used_sources, used_audio_assets)
    payloads = {
        "reading": module_payload("reading", reading_tasks),
        "listening": module_payload("listening", listening_tasks),
        "writing": module_payload("writing", writing_tasks),
        "speaking": module_payload("speaking", speaking_tasks),
    }
    quality_report, issues = validate(payloads, unmatched_audio, unmatched_items)
    manifest = {
        "generatedAt": datetime.now().isoformat(timespec="seconds"),
        "schemaVersion": "2.0-tarea",
        "sourceRoot": str(SOURCE_ROOT),
        "projectRoot": str(PROJECT_ROOT),
        "taskCounts": {module: len(payload["tasks"]) for module, payload in payloads.items()},
        "questionCounts": {module: count_questions(payload["tasks"]) for module, payload in payloads.items()},
        "originalQuestionCount": sum(
            1
            for module in ["reading", "listening"]
            for task in payloads[module]["tasks"]
            for question in task.get("questions", [])
            if not question.get("generatedByAI")
        ),
        "aiGeneratedTaskCount": sum(
            1
            for module in ["writing", "speaking"]
            for task in payloads[module]["tasks"]
            if task.get("generatedByAI")
        ),
        "unmatchedAudioCount": len(unmatched_audio),
        "unmatchedItemCount": len(unmatched_items),
        "qualityIssueCount": len(issues),
    }
    outputs = {
        "reading": payloads["reading"],
        "listening": payloads["listening"],
        "writing": payloads["writing"],
        "speaking": payloads["speaking"],
        "unclassified": {
            "module": "unclassified",
            "title": "Unclassified materials",
            "generatedAt": datetime.now().isoformat(timespec="seconds"),
            "items": unclassified,
        },
        "unmatched_audio": {
            "generatedAt": datetime.now().isoformat(timespec="seconds"),
            "items": unmatched_audio,
        },
        "unmatched_items": {
            "generatedAt": datetime.now().isoformat(timespec="seconds"),
            "items": unmatched_items,
        },
        "manifest": manifest,
    }
    for name, payload in outputs.items():
        (DATA_DIR / f"{name}.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    (DATA_DIR / "data-quality-report.md").write_text(quality_report, encoding="utf-8")
    bundle = "window.SIELE_DATA = " + json.dumps(outputs, ensure_ascii=False) + ";\n"
    (PROJECT_ROOT / "js" / "generated-data.js").write_text(bundle, encoding="utf-8")
    print(json.dumps(manifest, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
