# صور المنتج والبرومبتات

Sources: OpenAI Cookbook image prompting guide, smixs/visual-skills, xianyu110/ecommerce-image-skills (identity lock), arcads clone-static-ad (product lock). Research report: `reports/مهارات برومبت الصور الواقعية.md` in the repo.

## Fixed photo style (every photo)
- Surface: warm cream linen `#F6EBD9`.
- Light: soft natural window light from the **left**, gentle shadows, warm — never cold/blue.
- Props: only a terracotta bowl of yogurt with paprika, half a lemon, a few parsley leaves (+ cream striped towel). Nothing else.
- Vertical 4:5. No text, logos or watermarks inside the photo.
- Leave clean space (top 20–30%) where the headline will go.
- Realism: say "photorealistic professional food photography", name 2–3 real textures (glossy oil sheen, rice grains, leaf veins), one honest imperfection (steam, a crumb). Avoid "8k, masterpiece, hyper-detailed, vibrant".

## Product choice
The approved box: neat rows — grape leaves (left), cabbage rolls (middle), stuffed zucchini (right). Some AI photos show a different mixed box with stuffed peppers; ask the owner which matches what she sells before using them in ads.

## ChatGPT — one conversation, edit mode (preferred)
Message 1: upload the real product photo(s) and say:
```
I'm uploading photos of my real product: Egyptian mahshi in a kraft-brown paper box with a clear lid.
For every image in this conversation:
- EDIT the photo I send. The food and the box stay EXACTLY as they are: same shape, size, colors, number of pieces, arrangement and texture. Never redraw the food.
- Change ONLY the surroundings to this fixed style: warm cream linen (#F6EBD9), soft natural window light from the left, warm tones, props only a terracotta bowl of yogurt with paprika, half a lemon and parsley.
- Photorealistic, vertical 4:5, no text, no logos, no extra objects.
Reply "ready".
```
Then one shot per message:
- **A (product):** `Shot A — top-down, box centered, leave the top 20% as empty cream linen.`
- **B (detail):** `Shot B — 45-degree close-up on the food, shallow depth of field, box edge visible.`

Fixes:
- Food changed → `The food changed. Keep it exactly as my original photo, only change the surroundings.`
- Text appeared → `Remove all text, regenerate.`
- One change per message; never ask for two images in one message.

## Mood variations (surroundings only)
| Mood | Line to add |
|---|---|
| Morning | `warm golden morning sunlight from a window on the left, long window-frame shadows` |
| Red studio | `solid terracotta red #C8412B surface, direct flash, crisp shadow` |
| Night / smell | `dark coffee-brown #3B2418 background, single warm spotlight, soft glowing steam` |
| Garden vine | `dappled shadows of grape vine leaves, warm afternoon light` |

## Pixel-exact product (when it really matters)
1. Remove the background of the real photo (Canva "Background remover").
2. Generate the new scene in ChatGPT.
3. Paste the original cut-out on top in Canva, add a soft contact shadow.

## Tools status (at time of writing)
- Arcads skills (amazon-listing-system, ads, clone-static-ad, media-router) are the best fit but need Arcads credits.
- Higgsfield free plan: only GPT Image 2 at medium quality, one job at a time; uploading reference photos was blocked by the session network.
- ChatGPT app with the owner's own photos is the cheapest good option.
