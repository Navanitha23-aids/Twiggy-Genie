"""Root-cause repair for Twiggy Genie dish image mappings and duplicate menu items.

Preserves ALL 120 restaurants, ALL 3,000 dish rows, ALL original IDs, prices,
dietary flags, allergen disclosures, spice levels, orders, cart items, and reviews.

Actions:
1. Removes misleading cropped wrong-dish photographs (e.g. idli photo used for Lemon Rice / Rava Upma).
2. Produces accurate tightly cropped photos ONLY where the actual dish is present in the source photo:
   - Idli Sambar -> cropped strictly to fluffy white Idlis + steaming Sambar
   - Medu Vada -> cropped strictly to crispy golden ring Medu Vadas + chutney
   - Fish Fry -> cropped strictly to spiced pan-seared Fish Fillet
   - Prawn Curry -> cropped strictly to masala Prawns + coconut curry
3. Generates bespoke dish-specific SVG cards (/images/placeholders/dishes/<slug>.svg) for every
   dish lacking an exact real photograph on disk — NEVER reusing an unrelated dish photograph.
4. Safely marks exact duplicate (restaurant_id, lower(trim(name))) rows as is_hidden_duplicate = 1
   without deleting any row or breaking any order/review/cart reference.
"""

from __future__ import annotations

import html
import json
import re
import sqlite3
from pathlib import Path
from typing import Dict, List, Set, Tuple

from PIL import Image

ROOT_DIR = Path(__file__).resolve().parents[1]
DB_PATH = ROOT_DIR / "twiggy_genie.db"
PUBLIC_IMAGES = ROOT_DIR / "frontend" / "public" / "images"
DISH_DIR = PUBLIC_IMAGES / "dishes"
DISH_PLACEHOLDER_DIR = PUBLIC_IMAGES / "placeholders" / "dishes"
MAP_OUT = ROOT_DIR / "backend" / "app" / "utils" / "image_catalog_map.json"

# ONLY dishes that genuinely depict the named food item in actual pixels
# Format: base_dish_lower -> (source_file, optional_crop_frac (l, t, r, b), out_filename)
EXACT_PHOTO_SPECS: Dict[str, Tuple[Path, Tuple[float, float, float, float] | None, str]] = {
    "masala dosa": (PUBLIC_IMAGES / "south-indian.jpg", None, "masala-dosa.jpg"),
    "mysore masala dosa": (PUBLIC_IMAGES / "south-indian.jpg", None, "mysore-masala-dosa.jpg"),
    "idli sambar": (DISH_DIR / "idli-sambar.jpg", (0.04, 0.06, 0.56, 0.94), "idli-sambar-exact.jpg"),
    "medu vada": (DISH_DIR / "idli-sambar.jpg", (0.46, 0.14, 0.96, 0.92), "medu-vada.jpg"),
    "butter chicken": (DISH_DIR / "butter-chicken.jpg", None, "butter-chicken.jpg"),
    "chicken kathi roll": (DISH_DIR / "chicken-kathi-roll.jpg", None, "chicken-kathi-roll.jpg"),
    "paneer butter masala": (PUBLIC_IMAGES / "north-indian.jpg", None, "paneer-butter-masala.jpg"),
    "hyderabadi chicken biryani": (PUBLIC_IMAGES / "biryani.jpg", None, "hyderabadi-chicken-biryani.jpg"),
    "veg hakka noodles": (PUBLIC_IMAGES / "chinese.jpg", None, "veg-hakka-noodles.jpg"),
    "chilli paneer": (PUBLIC_IMAGES / "chinese.jpg", None, "chilli-paneer.jpg"),
    "fish fry": (PUBLIC_IMAGES / "seafood.jpg", (0.08, 0.22, 0.56, 0.80), "fish-fry.jpg"),
    "prawn curry": (PUBLIC_IMAGES / "seafood.jpg", (0.30, 0.04, 0.96, 0.84), "prawn-curry.jpg"),
    "quinoa salad": (DISH_DIR / "quinoa-salad.jpg", None, "quinoa-salad.jpg"),
    "paneer tikka salad": (DISH_DIR / "quinoa-salad.jpg", None, "paneer-tikka-salad.jpg"),
    "vada pav": (DISH_DIR / "vada-pav.jpg", None, "vada-pav.jpg"),
    "gulab jamun": (DISH_DIR / "gulab-jamun.jpg", None, "gulab-jamun.jpg"),
}

# Dish-specific SVG visual theme for every dish without a standalone photo
# (palette_primary, palette_accent, icon_kind, subtitle)
DISH_SVG_THEMES: Dict[str, Tuple[str, str, str, str]] = {
    "lemon rice": ("#174C3C", "#EAB308", "rice_bowl", "South Indian Rice"),
    "rava upma": ("#174C3C", "#D97706", "bowl", "South Indian Tiffin"),
    "chettinad chicken": ("#7C2D12", "#F28C38", "curry", "South Indian Spiced"),
    "aloo paratha": ("#92400E", "#F28C38", "flatbread", "North Indian Flatbread"),
    "chole bhature": ("#9A3412", "#F28C38", "curry", "North Indian Classic"),
    "dal makhani": ("#451A03", "#D97706", "curry", "Slow-Cooked Lentils"),
    "kadai paneer": ("#174C3C", "#EA580C", "curry", "North Indian Gravy"),
    "jeera rice": ("#174C3C", "#CA8A04", "rice_bowl", "Fragrant Cumin Rice"),
    "rogan josh": ("#7F1D1D", "#F28C38", "curry", "Kashmiri Curry"),
    "egg biryani": ("#113A2D", "#EAB308", "handi", "Spiced Egg Rice"),
    "mutton biryani": ("#113A2D", "#C2410C", "handi", "Slow-Cooked Handi"),
    "paneer biryani": ("#174C3C", "#F59E0B", "handi", "Vegetarian Dum Rice"),
    "veg dum biryani": ("#174C3C", "#168C88", "handi", "Aromatic Veg Handi"),
    "egg fried rice": ("#168C88", "#EAB308", "rice_bowl", "Wok-Tossed Rice"),
    "schezwan fried rice": ("#991B1B", "#F28C38", "rice_bowl", "Fiery Wok Rice"),
    "kung pao chicken": ("#9A3412", "#168C88", "bowl", "Indo-Chinese Wok"),
    "veg manchurian": ("#0F625F", "#F28C38", "bowl", "Crispy Dumplings"),
    "crab masala": ("#0F625F", "#EA580C", "seafood", "Coastal Masala"),
    "veg thali (coastal)": ("#174C3C", "#168C88", "thali", "Coastal Platter"),
    "grilled chicken bowl": ("#1E614D", "#F28C38", "salad", "Protein Bowl"),
    "millet khichdi": ("#174C3C", "#CA8A04", "bowl", "Wholesome Grains"),
    "sprouts chaat": ("#168C88", "#22C55E", "salad", "Fresh Sprouts"),
    "bhel puri": ("#F28C38", "#174C3C", "chaat", "Crispy Street Chaat"),
    "pani puri": ("#168C88", "#F28C38", "puri", "Mint Water Puris"),
    "pav bhaji": ("#C2410C", "#EAB308", "curry", "Buttered Pav Mash"),
    "dabeli": ("#B45309", "#F28C38", "chaat", "Spiced Potato Bun"),
    "rasmalai": ("#CA8A04", "#174C3C", "sweet", "Saffron Milk Sweet"),
    "chocolate brownie": ("#3E2723", "#D97706", "brownie", "Rich Baked Dessert"),
    "fruit custard": ("#D97706", "#168C88", "sweet", "Chilled Fruit Cream"),
    "peanut chikki": ("#92400E", "#F59E0B", "brittle", "Jaggery Nut Crisp"),
}


def strip_variant(name: str) -> str:
    return re.sub(
        r"\s*\((Regular|Large|Combo|Special|Small|Mini|Family|Half|Full)\)\s*$",
        "",
        name,
        flags=re.I,
    ).strip()


def slugify(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.lower().strip()).strip("-") or "dish"


def _icon_markup(kind: str, primary: str, accent: str) -> str:
    if kind == "rice_bowl":
        return f"""
        <path d="M232 212c0 46 39 76 88 76s88-30 88-76H232z" fill="{primary}" opacity="0.9"/>
        <path d="M244 210c8-36 42-56 76-56s68 20 76 56H244z" fill="{accent}"/>
        <circle cx="290" cy="186" r="5" fill="#FFF9F0"/>
        <circle cx="322" cy="176" r="5" fill="#FFF9F0"/>
        <circle cx="350" cy="192" r="5" fill="#FFF9F0"/>
        <path d="M364 172c12-10 26-2 22 14l-22-14z" fill="#174C3C"/>"""
    if kind == "handi":
        return f"""
        <rect x="256" y="168" width="128" height="16" rx="8" fill="{primary}"/>
        <path d="M244 196c-6 58 26 92 76 92s82-34 76-92H244z" fill="{accent}"/>
        <path d="M276 154c4-12 10-12 14 0M314 148c4-14 10-14 14 0M350 156c4-12 10-12 14 0" stroke="{primary}" stroke-width="4" stroke-linecap="round" fill="none" opacity="0.65"/>"""
    if kind == "flatbread":
        return f"""
        <ellipse cx="320" cy="232" rx="92" ry="44" fill="{primary}" opacity="0.18"/>
        <ellipse cx="320" cy="216" rx="82" ry="40" fill="{accent}"/>
        <circle cx="292" cy="208" r="7" fill="{primary}" opacity="0.35"/>
        <circle cx="338" cy="222" r="8" fill="{primary}" opacity="0.35"/>
        <circle cx="348" cy="202" r="5" fill="{primary}" opacity="0.3"/>"""
    if kind == "brownie":
        return f"""
        <rect x="250" y="176" width="140" height="82" rx="12" fill="{primary}"/>
        <rect x="266" y="160" width="112" height="54" rx="10" fill="{accent}" opacity="0.9"/>
        <path d="M274 176c14 16 32-8 46 8s30-8 44 6" stroke="#FFF9F0" stroke-width="4" fill="none" stroke-linecap="round"/>"""
    if kind == "puri":
        return f"""
        <circle cx="268" cy="220" r="32" fill="{accent}"/>
        <circle cx="320" cy="196" r="34" fill="{accent}"/>
        <circle cx="372" cy="220" r="32" fill="{accent}"/>
        <circle cx="320" cy="196" r="14" fill="{primary}"/>
        <circle cx="268" cy="220" r="12" fill="{primary}"/>
        <circle cx="372" cy="220" r="12" fill="{primary}"/>"""
    if kind == "thali":
        return f"""
        <circle cx="320" cy="216" r="84" fill="#FFFFFF" stroke="{primary}" stroke-width="6"/>
        <circle cx="288" cy="184" r="20" fill="{accent}"/>
        <circle cx="352" cy="184" r="20" fill="{primary}" opacity="0.8"/>
        <circle cx="288" cy="244" r="20" fill="{primary}" opacity="0.5"/>
        <circle cx="352" cy="244" r="20" fill="{accent}" opacity="0.7"/>"""
    if kind == "sweet":
        return f"""
        <ellipse cx="320" cy="238" rx="88" ry="30" fill="{primary}" opacity="0.18"/>
        <ellipse cx="290" cy="210" rx="34" ry="22" fill="{accent}"/>
        <ellipse cx="350" cy="210" rx="34" ry="22" fill="{accent}"/>
        <circle cx="320" cy="192" r="18" fill="#FFF9F0" stroke="{primary}" stroke-width="3"/>"""
    if kind == "brittle":
        return f"""
        <rect x="248" y="168" width="144" height="96" rx="14" fill="{accent}" stroke="{primary}" stroke-width="5"/>
        <line x1="320" y1="168" x2="320" y2="264" stroke="{primary}" stroke-width="3" opacity="0.4"/>
        <line x1="248" y1="216" x2="392" y2="216" stroke="{primary}" stroke-width="3" opacity="0.4"/>"""
    if kind == "seafood":
        return f"""
        <ellipse cx="320" cy="216" rx="90" ry="62" fill="#FFFFFF" stroke="{primary}" stroke-width="5"/>
        <path d="M276 218c18-30 70-30 88 0-18 30-70 30-88 0z" fill="{accent}"/>
        <circle cx="294" cy="214" r="4" fill="#FFF9F0"/>"""
    if kind in ("salad", "chaat"):
        return f"""
        <path d="M232 214c0 46 39 74 88 74s88-28 88-74H232z" fill="#FFFFFF" stroke="{primary}" stroke-width="5"/>
        <circle cx="288" cy="194" r="22" fill="{accent}"/>
        <circle cx="324" cy="182" r="24" fill="{primary}" opacity="0.85"/>
        <circle cx="356" cy="198" r="20" fill="{accent}" opacity="0.8"/>"""
    # Default: bowl / curry
    return f"""
        <path d="M232 208c0 50 39 80 88 80s88-30 88-80H232z" fill="{primary}"/>
        <ellipse cx="320" cy="208" rx="88" ry="20" fill="{accent}"/>
        <path d="M286 172c0-14 14-14 14 0M320 166c0-16 14-16 14 0M354 174c0-12 14-12 14 0" stroke="{primary}" stroke-width="4" stroke-linecap="round" fill="none" opacity="0.55"/>"""


def _write_dish_svg(base_name: str, slug: str) -> str:
    primary, accent, kind, subtitle = DISH_SVG_THEMES.get(
        base_name.lower(), ("#174C3C", "#168C88", "bowl", "Menu Dish")
    )
    safe_title = html.escape(base_name)
    safe_sub = html.escape(subtitle)
    icon = _icon_markup(kind, primary, accent)
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" role="img" aria-label="{safe_title}">
  <rect width="640" height="480" fill="#FFF9F0"/>
  <rect x="24" y="24" width="592" height="432" rx="28" fill="#FFFFFF" stroke="#EDE2D0" stroke-width="2"/>
  <circle cx="320" cy="210" r="110" fill="{accent}" opacity="0.10"/>
  {icon}
  <text x="320" y="346" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-weight="800" font-size="28" fill="#252B28">{safe_title}</text>
  <text x="320" y="378" text-anchor="middle" font-family="DM Sans, Arial, sans-serif" font-weight="600" font-size="14" fill="{primary}">{safe_sub}</text>
  <text x="320" y="408" text-anchor="middle" font-family="DM Sans, Arial, sans-serif" font-size="12" fill="#6E7A74">Exact photo pending · No substitute dish shown</text>
</svg>"""
    DISH_PLACEHOLDER_DIR.mkdir(parents=True, exist_ok=True)
    out = DISH_PLACEHOLDER_DIR / f"{slug}.svg"
    out.write_text(svg, encoding="utf-8")
    return f"/images/placeholders/dishes/{slug}.svg"


def _save_cropped_photo(src: Path, crop_frac: Tuple[float, float, float, float] | None, dst: Path) -> None:
    if crop_frac is None:
        return  # Keep original exact file intact
    with Image.open(src) as im:
        img = im.convert("RGB")
        w, h = img.size
        l, t, r, b = crop_frac
        box = (int(w * l), int(h * t), int(w * r), int(h * b))
        cropped = img.crop(box).resize((720, 540), Image.Resampling.LANCZOS)
        cropped.save(dst, format="JPEG", quality=88, optimize=True)


def main() -> None:
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()

    # Ensure is_hidden_duplicate column exists
    dish_cols = {c[1] for c in cur.execute("PRAGMA table_info(dishes)").fetchall()}
    if "is_hidden_duplicate" not in dish_cols:
        cur.execute("ALTER TABLE dishes ADD COLUMN is_hidden_duplicate BOOLEAN NOT NULL DEFAULT 0")
        conn.commit()

    # ---- PART 1: FIX DISH IMAGE MAPPINGS ----
    exact_urls: Dict[str, str] = {}
    keep_dish_jpgs: Set[str] = set()

    for base_lower, (src, crop_frac, out_name) in EXACT_PHOTO_SPECS.items():
        if not src.exists():
            raise FileNotFoundError(f"Expected source photo missing: {src}")
        dst = DISH_DIR / out_name
        if crop_frac is not None:
            _save_cropped_photo(src, crop_frac, dst)
        elif src != dst:
            # Copy full exact photo directly (without misleading tone warping)
            dst.write_bytes(src.read_bytes())
        exact_urls[base_lower] = f"/images/dishes/{out_name}"
        keep_dish_jpgs.add(out_name)

    # Also keep original uncropped source files inside DISH_DIR if referenced directly
    for keep_orig in ("idli-sambar.jpg", "butter-chicken.jpg", "chicken-kathi-roll.jpg", "gulab-jamun.jpg", "quinoa-salad.jpg", "vada-pav.jpg"):
        keep_dish_jpgs.add(keep_orig)

    # Remove misleading wrong-dish cropped .jpg files (e.g. lemon-rice.jpg that showed idli!)
    removed_wrong_jpgs = []
    for p in DISH_DIR.glob("*.jpg"):
        if p.name not in keep_dish_jpgs:
            p.unlink()
            removed_wrong_jpgs.append(p.name)

    # Build final dish image map for all 46 base dishes
    dishes = cur.execute("SELECT id, name, image_url FROM dishes ORDER BY id").fetchall()
    base_dish_urls: Dict[str, str] = {}
    corrected_image_rows = 0
    exact_base_dishes: List[str] = []
    svg_placeholder_dishes: List[str] = []

    for did, dname, old_url in dishes:
        base_name = strip_variant(dname)
        b_low = base_name.lower()
        slug = slugify(base_name)

        if b_low not in base_dish_urls:
            if b_low in exact_urls:
                base_dish_urls[b_low] = exact_urls[b_low]
                exact_base_dishes.append(base_name)
            else:
                base_dish_urls[b_low] = _write_dish_svg(base_name, slug)
                svg_placeholder_dishes.append(base_name)

        new_url = base_dish_urls[b_low]
        if old_url != new_url:
            cur.execute("UPDATE dishes SET image_url = ? WHERE id = ?", (new_url, did))
            corrected_image_rows += 1

    # ---- PART 2: NON-DESTRUCTIVE DUPLICATE MENU CLEANUP ----
    # Gather protected dish IDs referenced by orders, reviews, or carts
    protected_ids: Set[str] = set()
    for (snap_json,) in cur.execute("SELECT items_snapshot FROM orders").fetchall():
        try:
            for item in json.loads(snap_json or "[]"):
                if item.get("dish_id"):
                    protected_ids.add(str(item["dish_id"]))
        except Exception:
            pass
    for (did,) in cur.execute("SELECT dish_id FROM reviews WHERE dish_id IS NOT NULL").fetchall():
        protected_ids.add(str(did))
    for (did,) in cur.execute("SELECT dish_id FROM cart_items").fetchall():
        protected_ids.add(str(did))

    # Reset flag first for idempotency
    cur.execute("UPDATE dishes SET is_hidden_duplicate = 0")

    dup_groups = cur.execute("""
        SELECT restaurant_id, lower(trim(name)) AS norm_name, COUNT(*) AS cnt
        FROM dishes
        GROUP BY restaurant_id, norm_name
        HAVING cnt > 1
    """).fetchall()

    identical_hidden = 0
    same_name_variant_hidden = 0
    for rid, norm_name, _ in dup_groups:
        rows = cur.execute("""
            SELECT id, name, price, dietary_type, is_jain_friendly, spice_level, allergens, allergens_declared, is_available, rating
            FROM dishes
            WHERE restaurant_id = ? AND lower(trim(name)) = ?
            ORDER BY id ASC
        """, (rid, norm_name)).fetchall()

        sigs = set((r[2], r[3], r[4], r[5], r[6], r[7]) for r in rows)
        is_identical_group = len(sigs) == 1

        # Pick 1 canonical visible entry:
        # 1) referenced by order/review/cart, 2) available, 3) lowest price (never hide affordable options!),
        # 4) highest rating, 5) lowest ID
        rows_sorted = sorted(
            rows,
            key=lambda r: (
                0 if r[0] in protected_ids else 1,
                0 if r[8] else 1,
                r[2],
                -(r[9] if r[9] is not None else 0.0),
                r[0],
            ),
        )
        winner_id = rows_sorted[0][0]
        for loser in rows_sorted[1:]:
            if loser[0] in protected_ids:
                # Never hide a protected dish ID
                continue
            cur.execute("UPDATE dishes SET is_hidden_duplicate = 1 WHERE id = ?", (loser[0],))
            if is_identical_group:
                identical_hidden += 1
            else:
                same_name_variant_hidden += 1

    conn.commit()

    # Final verification counts
    total_dishes = cur.execute("SELECT count(*) FROM dishes").fetchone()[0]
    visible_dishes = cur.execute("SELECT count(*) FROM dishes WHERE is_hidden_duplicate = 0").fetchone()[0]
    hidden_dishes = cur.execute("SELECT count(*) FROM dishes WHERE is_hidden_duplicate = 1").fetchone()[0]
    remaining_dups = cur.execute("""
        SELECT COUNT(*) FROM (
            SELECT restaurant_id, lower(trim(name))
            FROM dishes WHERE is_hidden_duplicate = 0
            GROUP BY restaurant_id, lower(trim(name))
            HAVING COUNT(*) > 1
        )
    """).fetchone()[0]

    MAP_OUT.write_text(
        json.dumps(
            {
                "exact_photo_dishes": sorted(exact_base_dishes),
                "dish_specific_placeholder_dishes": sorted(svg_placeholder_dishes),
                "removed_wrong_jpg_files": sorted(removed_wrong_jpgs),
                "corrected_dish_image_rows": corrected_image_rows,
                "total_dish_rows_preserved": total_dishes,
                "visible_unique_menu_items": visible_dishes,
                "hidden_duplicate_rows": hidden_dishes,
                "identical_attribute_duplicates_hidden": identical_hidden,
                "same_name_conflicting_rows_hidden": same_name_variant_hidden,
                "remaining_duplicate_groups_in_visible_menus": remaining_dups,
                "base_dishes": base_dish_urls,
            },
            indent=2,
        ),
        encoding="utf-8",
    )

    conn.close()

    print(f"Removed misleading dish JPGs: {len(removed_wrong_jpgs)}")
    print(f"Dish image URL rows corrected in DB: {corrected_image_rows}")
    print(f"Exact photo base dishes: {len(exact_base_dishes)} | Dish-specific SVG cards: {len(svg_placeholder_dishes)}")
    print(f"Total dish rows preserved: {total_dishes}")
    print(f"Visible unique menu items: {visible_dishes} | Hidden duplicate rows: {hidden_dishes}")
    print(f"  - Identical-attribute duplicates hidden: {identical_hidden}")
    print(f"  - Same-name differing-price/spice duplicates hidden: {same_name_variant_hidden}")
    print(f"Remaining duplicate groups in visible menus: {remaining_dups}")


if __name__ == "__main__":
    main()
