#!/usr/bin/env python3
"""Seed the 10 starter photos into D1 + KV. Reads local JPEGs, never prints secrets."""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SEED_DIR = ROOT.parent / "jacques-torregano-seed"
SEED = SEED_DIR / "seed.json"
ACCOUNT_ENV = os.environ.copy()
ACCOUNT_ENV.setdefault("WRANGLER_CACHE_DIR", "/tmp/wrangler-cache")
ACCOUNT_ENV.setdefault("XDG_CACHE_HOME", "/tmp")


def run(args: list[str]) -> None:
    subprocess.run(args, check=True, cwd=ROOT, env=ACCOUNT_ENV)


def sql_quote(value: str) -> str:
    return "'" + str(value).replace("'", "''") + "'"


def main() -> int:
    photos = json.loads(SEED.read_text())
    statements = [
        """CREATE TABLE IF NOT EXISTS photos (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL DEFAULT '',
        caption TEXT NOT NULL DEFAULT '',
        place TEXT NOT NULL DEFAULT '',
        country TEXT NOT NULL DEFAULT '',
        year TEXT NOT NULL DEFAULT '',
        series TEXT NOT NULL DEFAULT 'reportage',
        note TEXT NOT NULL DEFAULT '',
        source_file TEXT NOT NULL DEFAULT '',
        alt TEXT NOT NULL DEFAULT '',
        image TEXT NOT NULL,
        web TEXT NOT NULL DEFAULT '',
        preview TEXT NOT NULL,
        detail_ctype TEXT NOT NULL DEFAULT 'image/jpeg',
        preview_ctype TEXT NOT NULL DEFAULT 'image/jpeg',
        exposed INTEGER NOT NULL DEFAULT 0,
        carousel INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 1000,
        layout TEXT NOT NULL DEFAULT 'auto',
        keyword TEXT NOT NULL DEFAULT '',
        hero INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT ''
      );"""
    ]
    for photo in photos:
        pid = photo["id"]
        detail = SEED_DIR / photo["detail"]
        web = SEED_DIR / photo["web"]
        preview = SEED_DIR / photo["preview"]
        for path in (detail, web, preview):
            if not path.is_file():
                raise SystemExit(f"missing {path}")
        run(
            [
                "npx",
                "wrangler",
                "kv",
                "key",
                "put",
                f"detail:{pid}",
                "--path",
                str(detail),
                "--binding",
                "IMAGES",
                "--remote",
                "--preview",
                "false",
                "--metadata",
                json.dumps({"contentType": "image/jpeg", "kind": "original", "id": pid}),
            ]
        )
        run(
            [
                "npx",
                "wrangler",
                "kv",
                "key",
                "put",
                f"web:{pid}",
                "--path",
                str(web),
                "--binding",
                "IMAGES",
                "--remote",
                "--preview",
                "false",
                "--metadata",
                json.dumps({"contentType": "image/jpeg", "kind": "web", "id": pid}),
            ]
        )
        run(
            [
                "npx",
                "wrangler",
                "kv",
                "key",
                "put",
                f"preview:{pid}",
                "--path",
                str(preview),
                "--binding",
                "IMAGES",
                "--remote",
                "--preview",
                "false",
                "--metadata",
                json.dumps({"contentType": "image/jpeg", "kind": "preview", "id": pid}),
            ]
        )
        statements.append(
            "INSERT OR REPLACE INTO photos ("
            "id, title, caption, place, country, year, series, note, source_file, alt, "
            "image, web, preview, detail_ctype, preview_ctype, exposed, carousel, "
            "sort_order, layout, keyword, hero, created_at, updated_at) VALUES ("
            + ", ".join(
                [
                    sql_quote(pid),
                    sql_quote(photo["title"]),
                    sql_quote(photo["caption"]),
                    sql_quote(photo.get("place", "")),
                    sql_quote(photo.get("country", "")),
                    sql_quote(photo.get("year", "")),
                    sql_quote(photo["series"]),
                    sql_quote(photo.get("note", "")),
                    sql_quote(photo.get("source_file", "")),
                    sql_quote(photo.get("alt") or photo["title"]),
                    sql_quote(f"images/ajouts/{pid}.jpg"),
                    sql_quote(f"images/ajouts/web/{pid}.jpg"),
                    sql_quote(f"images/ajouts/preview/{pid}.jpg"),
                    sql_quote("image/jpeg"),
                    sql_quote("image/jpeg"),
                    "1",
                    "1" if photo.get("carousel", True) else "0",
                    str(int(photo["order"])),
                    sql_quote(photo.get("layout") or "auto"),
                    sql_quote(photo.get("keyword", "")),
                    "1" if photo.get("hero") else "0",
                    sql_quote("2026-12-26 12:00:00"),
                    sql_quote("2026-12-26 12:00:00"),
                ]
            )
            + ");"
        )
    sql_path = ROOT / "data" / "seed.sql"
    sql_path.parent.mkdir(parents=True, exist_ok=True)
    sql_path.write_text("\n".join(statements) + "\n")
    run(
        [
            "npx",
            "wrangler",
            "d1",
            "execute",
            "jacques-torregano-photos",
            "--remote",
            "--file",
            str(sql_path),
        ]
    )
    print(f"seeded {len(photos)} photos")
    return 0


if __name__ == "__main__":
    sys.exit(main())
