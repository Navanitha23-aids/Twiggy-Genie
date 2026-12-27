export const HERO_FOOD_IMAGE = '/images/hero-feast.jpg';

const PLACEHOLDER_MAP: Record<string, string> = {
  'south indian': '/images/placeholders/south-indian.svg',
  'north indian': '/images/placeholders/north-indian.svg',
  biryani: '/images/placeholders/biryani.svg',
  chinese: '/images/placeholders/chinese.svg',
  'street food': '/images/placeholders/street-food.svg',
  seafood: '/images/placeholders/seafood.svg',
  healthy: '/images/placeholders/healthy.svg',
  desserts: '/images/placeholders/desserts.svg',
};

// STRICT exact dish image mapping: NEVER map unrelated dishes to Idli, Dosa, or another dish's photo!
const EXACT_DISH_IMAGES: Array<{ pattern: RegExp; file: string; placeholder: string }> = [
  { pattern: /^masala\s*dosa\b|^mysore\s*masala\s*dosa\b/i, file: '/images/dishes/masala-dosa.jpg', placeholder: '/images/placeholders/south-indian.svg' },
  { pattern: /^idli\s*sambar\b/i, file: '/images/dishes/idli-sambar-exact.jpg', placeholder: '/images/placeholders/south-indian.svg' },
  { pattern: /^medu\s*vada\b/i, file: '/images/dishes/medu-vada.jpg', placeholder: '/images/placeholders/south-indian.svg' },
  { pattern: /^butter\s*chicken\b/i, file: '/images/dishes/butter-chicken.jpg', placeholder: '/images/placeholders/north-indian.svg' },
  { pattern: /^chicken\s*kathi\s*roll\b/i, file: '/images/dishes/chicken-kathi-roll.jpg', placeholder: '/images/placeholders/street-food.svg' },
  { pattern: /^paneer\s*butter\s*masala\b/i, file: '/images/dishes/paneer-butter-masala.jpg', placeholder: '/images/placeholders/north-indian.svg' },
  { pattern: /^hyderabadi\s*chicken\s*biryani\b/i, file: '/images/dishes/hyderabadi-chicken-biryani.jpg', placeholder: '/images/placeholders/biryani.svg' },
  { pattern: /^veg\s*hakka\s*noodles\b/i, file: '/images/dishes/veg-hakka-noodles.jpg', placeholder: '/images/placeholders/chinese.svg' },
  { pattern: /^chilli\s*paneer\b/i, file: '/images/dishes/chilli-paneer.jpg', placeholder: '/images/placeholders/chinese.svg' },
  { pattern: /^fish\s*fry\b/i, file: '/images/dishes/fish-fry.jpg', placeholder: '/images/placeholders/seafood.svg' },
  { pattern: /^prawn\s*curry\b/i, file: '/images/dishes/prawn-curry.jpg', placeholder: '/images/placeholders/seafood.svg' },
  { pattern: /^quinoa\s*salad\b/i, file: '/images/dishes/quinoa-salad.jpg', placeholder: '/images/placeholders/healthy.svg' },
  { pattern: /^paneer\s*tikka\s*salad\b/i, file: '/images/dishes/paneer-tikka-salad.jpg', placeholder: '/images/placeholders/healthy.svg' },
  { pattern: /^vada\s*pav\b/i, file: '/images/dishes/vada-pav.jpg', placeholder: '/images/placeholders/street-food.svg' },
  { pattern: /^gulab\s*jamun\b/i, file: '/images/dishes/gulab-jamun.jpg', placeholder: '/images/placeholders/desserts.svg' },
];

// Bespoke dish-specific SVG cards (no misleading substitute photos!)
const DISH_SPECIFIC_SVGS: Array<{ pattern: RegExp; file: string }> = [
  { pattern: /^lemon\s*rice\b/i, file: '/images/placeholders/dishes/lemon-rice.svg' },
  { pattern: /^rava\s*upma\b/i, file: '/images/placeholders/dishes/rava-upma.svg' },
  { pattern: /^chettinad\s*chicken\b/i, file: '/images/placeholders/dishes/chettinad-chicken.svg' },
  { pattern: /^aloo\s*paratha\b/i, file: '/images/placeholders/dishes/aloo-paratha.svg' },
  { pattern: /^chole\s*bhature\b/i, file: '/images/placeholders/dishes/chole-bhature.svg' },
  { pattern: /^dal\s*makhani\b/i, file: '/images/placeholders/dishes/dal-makhani.svg' },
  { pattern: /^kadai\s*paneer\b/i, file: '/images/placeholders/dishes/kadai-paneer.svg' },
  { pattern: /^jeera\s*rice\b/i, file: '/images/placeholders/dishes/jeera-rice.svg' },
  { pattern: /^rogan\s*josh\b/i, file: '/images/placeholders/dishes/rogan-josh.svg' },
  { pattern: /^egg\s*biryani\b/i, file: '/images/placeholders/dishes/egg-biryani.svg' },
  { pattern: /^mutton\s*biryani\b/i, file: '/images/placeholders/dishes/mutton-biryani.svg' },
  { pattern: /^paneer\s*biryani\b/i, file: '/images/placeholders/dishes/paneer-biryani.svg' },
  { pattern: /^veg\s*dum\s*biryani\b/i, file: '/images/placeholders/dishes/veg-dum-biryani.svg' },
  { pattern: /^egg\s*fried\s*rice\b/i, file: '/images/placeholders/dishes/egg-fried-rice.svg' },
  { pattern: /^schezwan\s*fried\s*rice\b/i, file: '/images/placeholders/dishes/schezwan-fried-rice.svg' },
  { pattern: /^kung\s*pao\s*chicken\b/i, file: '/images/placeholders/dishes/kung-pao-chicken.svg' },
  { pattern: /^veg\s*manchurian\b/i, file: '/images/placeholders/dishes/veg-manchurian.svg' },
  { pattern: /^crab\s*masala\b/i, file: '/images/placeholders/dishes/crab-masala.svg' },
  { pattern: /^veg\s*thali\s*\(coastal\)/i, file: '/images/placeholders/dishes/veg-thali-coastal.svg' },
  { pattern: /^grilled\s*chicken\s*bowl\b/i, file: '/images/placeholders/dishes/grilled-chicken-bowl.svg' },
  { pattern: /^millet\s*khichdi\b/i, file: '/images/placeholders/dishes/millet-khichdi.svg' },
  { pattern: /^sprouts\s*chaat\b/i, file: '/images/placeholders/dishes/sprouts-chaat.svg' },
  { pattern: /^bhel\s*puri\b/i, file: '/images/placeholders/dishes/bhel-puri.svg' },
  { pattern: /^pani\s*puri\b/i, file: '/images/placeholders/dishes/pani-puri.svg' },
  { pattern: /^pav\s*bhaji\b/i, file: '/images/placeholders/dishes/pav-bhaji.svg' },
  { pattern: /^dabeli\b/i, file: '/images/placeholders/dishes/dabeli.svg' },
  { pattern: /^rasmalai\b/i, file: '/images/placeholders/dishes/rasmalai.svg' },
  { pattern: /^chocolate\s*brownie\b/i, file: '/images/placeholders/dishes/chocolate-brownie.svg' },
  { pattern: /^fruit\s*custard\b/i, file: '/images/placeholders/dishes/fruit-custard.svg' },
  { pattern: /^peanut\s*chikki\b/i, file: '/images/placeholders/dishes/peanut-chikki.svg' },
];

export function getCategoryPlaceholder(cuisine?: string | null, name?: string | null): string {
  const cleanName = (name || '').trim();
  if (cleanName) {
    for (const entry of DISH_SPECIFIC_SVGS) {
      if (entry.pattern.test(cleanName)) return entry.file;
    }
    for (const entry of EXACT_DISH_IMAGES) {
      if (entry.pattern.test(cleanName)) return entry.placeholder;
    }
  }
  const c = (cuisine || '').trim().toLowerCase();
  if (PLACEHOLDER_MAP[c]) return PLACEHOLDER_MAP[c];
  for (const [k, v] of Object.entries(PLACEHOLDER_MAP)) {
    if (c.includes(k)) return v;
  }
  return '/images/placeholders/default.svg';
}

export function getRestaurantImage(
  imageUrl?: string | null,
  cuisines?: string[] | null,
  name?: string,
  restaurantId?: string | null
): string {
  if (imageUrl && imageUrl.trim()) return imageUrl;
  if (restaurantId && restaurantId.trim()) {
    return `/images/restaurants/${encodeURIComponent(restaurantId.trim())}.jpg`;
  }
  const primary = cuisines && cuisines.length > 0 ? cuisines[0] : null;
  return getCategoryPlaceholder(primary, name);
}

export function getDishImage(
  imageUrl?: string | null,
  name?: string | null,
  cuisine?: string | null,
  _category?: string | null
): string {
  if (imageUrl && imageUrl.trim()) return imageUrl;

  const cleanName = (name || '').trim();
  if (cleanName) {
    for (const entry of EXACT_DISH_IMAGES) {
      if (entry.pattern.test(cleanName)) return entry.file;
    }
    for (const entry of DISH_SPECIFIC_SVGS) {
      if (entry.pattern.test(cleanName)) return entry.file;
    }
  }

  return getCategoryPlaceholder(cuisine, cleanName);
}
