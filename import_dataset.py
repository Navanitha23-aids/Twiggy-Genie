"""CLI script to import real restaurant and dish datasets from dataset/ into Twiggy Genie DB."""

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from app.database.session import SessionLocal, init_db
from app.utils.dataset_importer import import_dataset_directory


def main() -> None:
    parser = argparse.ArgumentParser(description="Import Twiggy Genie dataset (JSON/JSONL/CSV).")
    parser.add_argument("--dir", dest="dataset_dir", default=None, help="Optional custom dataset directory.")
    parser.add_argument("--update", action="store_true", help="Update existing rows matching original IDs.")
    args = parser.parse_args()

    init_db()
    db = SessionLocal()
    try:
        report = import_dataset_directory(db, dataset_dir=args.dataset_dir, update_existing=args.update)
        print(json.dumps(report, indent=2))
    finally:
        db.close()


if __name__ == "__main__":
    main()
