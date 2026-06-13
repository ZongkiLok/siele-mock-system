#!/usr/bin/env python3
"""Sanitize project data files for public release.
Replaces personal paths with generic placeholders in JSON/JS/MD files.
"""
import json
import re
import os
import glob

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Personal path patterns to replace
REPLACEMENTS = [
    (r'<local-source-materials>', '<local-source-materials>'),
    (r'<project-root>', '<project-root>'),
    (r'<local-path>"]*', '<local-obsidian-note>'),
    (r'<local-path>"]*', '<local-path>'),
]

def sanitize_text(content):
    for pattern, replacement in REPLACEMENTS:
        content = re.sub(pattern, replacement, content)
    return content

def process_json_file(filepath):
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
        new_content = sanitize_text(content)
        if new_content != content:
            with open(filepath, 'w', encoding='utf-8') as f:
                f.write(new_content)
            print(f"  SANITIZED: {filepath}")
            return True
    except Exception as e:
        print(f"  ERROR ({filepath}): {e}")
    return False

def process_js_file(filepath):
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
        new_content = sanitize_text(content)
        if new_content != content:
            with open(filepath, 'w', encoding='utf-8') as f:
                f.write(new_content)
            print(f"  SANITIZED: {filepath}")
            return True
    except Exception as e:
        print(f"  ERROR ({filepath}): {e}")
    return False

def process_md_file(filepath):
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
        new_content = sanitize_text(content)
        if new_content != content:
            with open(filepath, 'w', encoding='utf-8') as f:
                f.write(new_content)
            print(f"  SANITIZED: {filepath}")
            return True
    except Exception as e:
        print(f"  ERROR ({filepath}): {e}")
    return False

def main():
    print("Sanitizing project files for public release...")
    print(f"Project root: {PROJECT_ROOT}")

    count = 0

    # Process data/ JSON files
    for filepath in glob.glob(os.path.join(PROJECT_ROOT, 'data', '*.json')):
        if process_json_file(filepath):
            count += 1

    # Process js/ files
    for filepath in glob.glob(os.path.join(PROJECT_ROOT, 'js', '*.js')):
        if process_js_file(filepath):
            count += 1

    # Process md files (but skip backups)
    for filepath in glob.glob(os.path.join(PROJECT_ROOT, '*.md')):
        if 'backup' not in filepath.lower():
            if process_md_file(filepath):
                count += 1

    # Process data/ markdown reports
    for filepath in glob.glob(os.path.join(PROJECT_ROOT, 'data', '*.md')):
        if 'backup' not in filepath.lower():
            if process_md_file(filepath):
                count += 1

    # Process scripts/ Python files
    for filepath in glob.glob(os.path.join(PROJECT_ROOT, 'scripts', '*.py')):
        if process_js_file(filepath):
            count += 1

    print(f"\nTotal files sanitized: {count}")

if __name__ == '__main__':
    main()
