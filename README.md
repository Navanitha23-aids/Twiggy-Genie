# Twiggy Genie Dataset Directory

> **Status:** No dataset files were present when this project was scaffolded.
> No fabricated restaurant names, dishes, ratings, or prices have been placed here.

Place your provided restaurant, dish, and sample intents files inside this folder (`dataset/`).
Original dataset files are never modified by Twiggy Genie.

## Supported Formats

- **JSON** (`.json`) — array of restaurant/dish objects, object with `restaurants`/`dishes`/`items`/`menu` keys, or nested restaurant objects containing `menu`/`dishes`/`items`.
- **JSONL** (`.jsonl`) — one JSON record per line.
- **CSV** (`.csv`) — header-based CSV files for restaurants and/or dishes.

## Preserved Fields & Safe Mapping

The importer (`backend/app/utils/dataset_importer.py`) preserves:
- Original restaurant IDs (`id`, `restaurant_id`, `rest_id`, `store_id`)
- Original dish IDs (`id`, `dish_id`, `item_id`, `menu_item_id`)

Missing values are handled safely:
- Missing allergen lists are stored as `NULL` (`allergens_declared = false`) and treated as **unknown (not safe)** by the recommendation engine.
- Missing ratings, prep times, or delivery times remain `NULL` and are never invented.
- Duplicate IDs are skipped safely to prevent duplicate imports.
- Schema mismatches are logged to `DatasetImportLog` and printed in the import report.

## Sample Intents for Evaluation

Place any supplied intents file here with `intent` in the filename (e.g., `sample_intents.json` or `intents.csv`). The evaluation script (`evaluation/run_evaluation.py`) will automatically detect and load it.

## How to Import After Adding Files

```bash
cd backend
python import_dataset.py
```

Or restart the backend with `AUTO_IMPORT_DATASET=true` (the default), or trigger `POST /api/admin/import-dataset` while authenticated.
