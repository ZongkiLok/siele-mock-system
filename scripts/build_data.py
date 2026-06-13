#!/usr/bin/env python3
"""Compatibility wrapper for the full SIELE B2 data builders."""

from build_15_sets import main as build_exam_sets
from build_speaking_study import main as build_speaking_study
from build_writing_study import main as build_writing_study


def main() -> int:
    code = build_exam_sets()
    if code:
        return code
    code = build_writing_study()
    if code:
        return code
    return build_speaking_study()


if __name__ == "__main__":
    raise SystemExit(main())
