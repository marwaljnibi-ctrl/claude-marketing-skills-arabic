---
name: matbakh-teta
description: Brand kit and working rules for "مطبخ تيتة" (Matbakh Teta), a homemade Egyptian mahshi food brand. Use this skill for ANY work on مطبخ تيتة or the owner's mahshi project — Instagram posts, captions, stories, highlight covers, logo use, colors and fonts, AI food-photo prompts (ChatGPT / GPT Image), editing product photos, the exhibition booth sign, table and display, menus, or marketing ideas — even if the user only says "the project", "my brand", "المحشي", "تيتة", "البوست", "اللوحة" or "الصور" without naming the skill.
---

# مطبخ تيتة — Brand skill

The owner is non-technical and writes in Arabic (Gulf/Levant mix). Always reply in Arabic, give all remaining steps at once, recommend ready-made tools before building anything, and never generate images unless she explicitly asks for images.

## Brand in one screen

- **Name:** مطبخ تيتة — Egyptian mahshi (rolled grape leaves, stuffed cabbage, stuffed zucchini) in a kraft paper box with a clear lid.
- **Tagline:** هتاكل حبة ورا حبة (Egyptian "هـ" future tense; written without diacritics).
- **Personality:** دافي · بيتي · بسيط · شهي — warm, homemade, simple, appetizing. Never luxury, never "cute", never cluttered.
- **Colors (60/30/10):**
  | Role | Name | Hex |
  |---|---|---|
  | Primary 60% | كريمي | `#F6EBD9` |
  | Secondary 30% | أحمر طوبي | `#C8412B` |
  | Text / frame | بني قهوة | `#3B2418` |
  | Accent <5% | أخضر زيتوني | `#5C7A3A` |
  | Decoration only | أصفر زعفراني | `#E9A23B` |
- **Fonts:** headlines **Cairo Black**; tagline **Aref Ruqaa Bold**; warm alternative for playful posts **Marhey Bold**. Max 2 fonts per design. Files in `assets/fonts/`.
- **Logo:** hand-lettered red wordmark. Use only the files in `assets/logo/` — never redraw or retype it (AI tools break Arabic letters).

## Hard-won rules (each came from a real mistake)

1. **Contrast** — red on cream 4.2 ✓, brown on cream 12.3 ✓, cream on brown 12.3 ✓, yellow on brown 6.7 ✓. **Forbidden:** yellow text on cream (1.8), red text on brown (2.9), red sign directly on green garden (1.0 — always keep a cream background or brown frame between them).
2. **Arabic text is never rendered by an image model.** Generate photos with *no text*, then add text and logo afterwards with the real fonts (script below, or Canva).
3. **Product lock** — the food and box are never redrawn. To change mood, change only surroundings/light. Pixel-exact guarantee only comes from compositing (cut out product → new scene → paste original back).
4. **No repetition** — two neighbouring posts never share the same sentence, angle or background color.
5. **One system, not random ideas** — every new post belongs to series A, B or C below.
6. **Honesty** — current product photos are AI-generated. Tell the owner to replace them with real photos (same cream linen, left window light) as soon as possible, and keep the product shown identical to what customers receive.
7. **Text on a photo only when it has a purpose** — the owner's rule: put words on an image only to deliver something specific: the menu and prices, the exhibition date/place, an offer or discount, a new item, or an Egyptian joke. Never put slogans or "feelings" (زي أكل البيت، ملفوف بالإيد…) on photos — a feed where every photo carries a slogan reads like nonstop ads and the owner said she would not buy from it.
8. **The message and the feeling go in the caption**, in warm Egyptian dialect. The photo shows the food; the caption tells the story.

## Content system

- **A · المنتج** — the whole box, top-down or 3/4. No text on the photo; the promise goes in the caption.
- **B · التفاصيل** — close-ups, hands rolling, ingredients, fork, steam. No text on the photo.
- **C · المعلومة** — a post with text, used only for a purpose from rule 7 (menu & prices, exhibition date, offer, new item, joke).
- Grid rhythm per row: A → C → B, colors alternating cream / red / brown.
- Brand phrases (for captions, not for photos): هتاكل حبة ورا حبة · زي أكل البيت بالظبط · تيتة عاملالك محشي… تعالى كل · وصلتك ريحته؟ · ملفوف بالإيد · اللقمة دي بتستاهل · تيتة لفت عنك · من خيرات البيت · طازج اليوم · يكفي العيلة.

The first 12 posts in `assets/posts/` (01 = post first, plus `grid-preview.jpg`) were made **before** rules 7–8: they put slogans on every photo, and the owner rejected that direction. Keep them only as a reference for fonts and colors, not as the content style. Highlight covers (1080×1920) are in `assets/highlights/`. Full board: `assets/brand-board.jpg`.

## Making a new post

Use `scripts/make_post.py` (needs Python and Node Playwright, both preinstalled in Claude Code cloud sessions):

```bash
python .claude/skills/matbakh-teta/scripts/make_post.py \
  --photo photo.png --text "خصم ١٠٪|أول يوم في المعرض" --font cairo --color cream \
  --place top --overlay dark --logo cream --out post.png
# text-only post (only for a rule-7 purpose, e.g. the exhibition date):
python .claude/skills/matbakh-teta/scripts/make_post.py --bg red --text "شوفونا في المعرض|[اليوم والتاريخ]" --font cairo --color cream --out msg.png
```

Always look at the rendered result before sending it: check letters are connected, text doesn't cover the food, and contrast follows rule 1.

## When to read the references

- Writing prompts for ChatGPT / GPT Image, or editing product photos → `references/photo-prompts.md`
- Exhibition booth: sign, table, colors of items, lighting, print specs → `references/exhibition.md`
- Captions, post ideas, highlight names, story ideas → `references/content.md`
