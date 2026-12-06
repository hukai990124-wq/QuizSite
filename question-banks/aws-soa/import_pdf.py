"""Read the authorized SOA-C03 question and answer PDF crops in source order."""
import argparse
import json
import re
from pathlib import Path

import pymupdf

HEADER = re.compile(r"(?m)^\s*Question\s*#\s*:\s*(\d+)\s*-\s*\[([^\]]+)\]")
CHOICE = re.compile(r"(?m)^[ \t]*([A-F])\.[ \t]+(?=\S)")
ANSWER = re.compile(r"(?m)^[ \t]*Answer\s*:\s*([A-F](?:[ ,]+[A-F])*)[ \t]*$")


def pdf_text(path):
    pages = []
    with pymupdf.open(path) as pdf:
        for page in pdf:
            # Keep printed horizontal text inside the crop, excluding overlay marks.
            lines = []
            for block in page.get_text("dict", sort=True)["blocks"]:
                for line in block.get("lines", []):
                    if abs(line["dir"][1]) > .01:
                        continue
                    spans = [span["text"] for span in line["spans"]
                             if not re.search(r"店铺|认证考试服务", span["text"])]
                    value = "".join(spans).rstrip()
                    if value.strip() and value.strip() != "Amazon Web Services - SOA-C03":
                        lines.append((line["bbox"][1], line["bbox"][0], value))
            rows = []
            for y, x, value in sorted(lines):
                if not rows or y - rows[-1][0] > 1:
                    rows.append((y, []))
                rows[-1][1].append((x, value))
            pages.append("\n".join(" ".join(value for _, value in sorted(cells))
                                   for _, cells in rows))
    return "\n".join(pages)


def records(text, pattern):
    marks = list(pattern.finditer(text))
    return [(m, text[m.end():marks[i + 1].start() if i + 1 < len(marks) else len(text)].strip())
            for i, m in enumerate(marks)]


def clean(text, paragraphs=False):
    text = re.sub(r"店铺[：:]?(?:IT认证考试服务)?|\x00", "", text)
    values = [" ".join(part.split()) for part in re.split(r"\n\s*\n", text)]
    return ("\n\n" if paragraphs else " ").join(filter(None, values))


def load(folder):
    output = []
    for start in range(1, 220, 50):
        stop = min(start + 49, 219)
        suffix = f"{start:03d}-{stop:03d}.pdf"
        questions = records(pdf_text(folder / f"AWS_SOA-C03_题目_{suffix}"), HEADER)
        answers = records(pdf_text(folder / f"AWS_SOA-C03_答案解析_{suffix}"), ANSWER)
        if [int(mark[1]) for mark, _ in questions] != list(range(start, stop + 1)) or len(answers) != len(questions):
            raise ValueError(f"Unexpected record boundaries in {suffix}: {len(questions)} questions, {len(answers)} keys")
        for (mark, body), (key, detail) in zip(questions, answers, strict=True):
            number = int(mark[1])
            choices = records(body, CHOICE)
            letters = "".join(m[1] for m, _ in choices)
            answer = re.findall(r"[A-F]", key[1])
            stem = clean(body[:choices[0][0].start()]) if choices else ""
            explanation = clean(re.sub(r"^Explanation\b\s*", "", detail), paragraphs=True)
            if (letters not in {"ABCD", "ABCDE", "ABCDEF"} or not set(answer) <= set(letters)
                    or not stem or not explanation or any(not clean(t) for _, t in choices)):
                raise ValueError(f"Incomplete Q{number}: options={letters}, key={answer}")
            output.append({
                "number": number, "category": mark[2], "answer": answer,
                "question": {"en": stem},
                "options": [{"letter": m[1], "en": clean(t)} for m, t in choices],
                "explanation": {"en": explanation},
            })
    return output


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("pdf_directory", type=Path)
    args.add_argument("--output", type=Path, required=True)
    params = args.parse_args()
    rows = load(params.pdf_directory)
    params.output.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Imported {len(rows)} questions from the source PDF crops.")
