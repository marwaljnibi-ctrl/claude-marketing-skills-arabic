# GitHub repos with Claude Skills / plugins for AI image-prompt writing (photoreal food & product)

Method: GitHub REST search via `gh api` (search/repositories and search/code `filename:SKILL.md`) on 2026-11-29, plus raw SKILL.md/README fetches from raw.githubusercontent.com. Star counts and "last push" dates come straight from the GitHub search API on 2026-11-29 (pushed_at = last push to any branch, which is a proxy for "last update"). License = GitHub-detected SPDX id ("none" = GitHub detected no license file; "NOASSERTION" = license file present but not recognized). Per-repo `repos/{owner}/{repo}` API calls were blocked in this session, so commit history, open issues, and release data were not checked.

## Q1. Which GitHub repos contain SKILL.md skills for image prompt engineering (GPT Image / Nano Banana / Flux / Midjourney)?

### Takeaway
There are many. The best fits for "photoreal food/product + product lock" are: **xianyu110/ecommerce-image-skills** (explicit product-identity-lock block, MIT, GPT Image 2.5, can just print prompts with no API key), **smixs/visual-skills `image`** (prompt writer only, has food-beverage and ecommerce pattern files and a mandatory preserve-list for edits, CC-BY-4.0), **jiangmuran/claude-image** (GPT Image 2 "change ONLY X / preserve Y exactly" edit pattern, MIT), and **creatify-ai/ai-ad-prompt-guide** (model-agnostic prompt guide, MIT). Most other "product photography" skills are thin wrappers around a paid API (inference.sh, each::labs, Beatra, Higgsfield).

### Cited Findings

Candidate table (stars / last push / license verified via GitHub search API on 2026-11-29):

| # | Repo | Stars | Last push | License | Ready SKILL.md? | What it does | (a) Photoreal food/product | (b) Product lock + only lighting/background edit |
|---|---|---|---|---|---|---|---|---|
| 1 | [xianyu110/ecommerce-image-skills](https://github.com/xianyu110/ecommerce-image-skills) | 205 | 2026-10-08 | MIT | Yes, 12 skills under `skills/*/SKILL.md` | E-commerce images (Amazon white-background main image, A+, lifestyle scene, model try-on, multi-angle set, Xiaohongshu cover) for GPT Image 2.5 Flare/Sunburst | High for product. Food not specific | **Very high**: every skill writes a "PRODUCT IDENTITY LOCK (do not change)" block first and pastes it into every prompt. Sunburst is used for text-preserving and local edits. Has a "no tool, no key" mode that prints the prompt |
| 2 | [smixs/visual-skills](https://github.com/smixs/visual-skills) (`image/SKILL.md`) | 787 | 2026-11-06 | CC-BY-4.0 (attribution required) | Yes (`image/`, `video/`) | Writes prompts only (does not generate) for Nano Banana (NBP/NB2) and GPT Image 2.5. 5-slot template, anti-slop banned-words list, quality/size levers | **High**: description lists ecommerce product photography and food/beverage ads; `references/patterns/food-beverage.md` and `references/patterns/ecommerce.md` exist (HTTP 200) | **High**: "For edits, also include an explicit preserve-list (mandatory for gpt-image-2.5...)" |
| 3 | [jiangmuran/claude-image](https://github.com/jiangmuran/claude-image) | 88 | 2026-10-12 | MIT | Yes (drop-in skill pack) | Teaches agents to use GPT Image 2: intent-first prompting, edits, batching, visual self-check | Medium-high (lists photoreal product images) | **High**: edits always use `change ONLY X / preserve Y exactly`, for example "replace ONLY the sky... Preserve everything else exactly" |
| 4 | [creatify-ai/ai-ad-prompt-guide](https://github.com/creatify-ai/ai-ad-prompt-guide) | 49 | 2026-03-03 (about 9 months stale) | MIT | Yes (root SKILL.md) | Model-agnostic ad prompting guide: SLCT framework (Subject/Lighting/Camera/Tone), hallucination prevention, product-shot techniques, model picks (Sora 2, Veo 3, Kling, Flux, Nano Banana Pro, Seedance) | Medium-high (flat-lay/food camera vocabulary, "Product photography → Nano Banana: best product fidelity") | Medium (fidelity advice; not a dedicated edit-lock workflow). Model list predates late-2026 models |
| 5 | [inference-sh/skills](https://github.com/inference-sh/skills) (`guides/photo/product-photography`, `tools/image/image-editing`) | 828 | 2026-11-29 | none detected (README shows an MIT badge, so conflicting) | Yes, and a Claude Code plugin (`/plugin marketplace add inference-sh/skills`) | Product photography guide (angles, backgrounds, shadows, packshots, a Food & Beverage prompt add-on) plus an image-editing skill (Bria Replace Background, Product Cutout/Packshot/Shadow, Phota identity-preserving edit) | High (has a food section) | Medium-high, but through tools: Bria replace-background and packshot keep the real product pixels. Needs the paid inference.sh `belt` CLI |
| 6 | [beatra-ai/ai-product-photography-skill](https://github.com/beatra-ai/ai-product-photography-skill) | 11 | 2026-11-28 | MIT-0 | Yes (Beatra slug `product-photo-studio`) | Real product photo to studio/lifestyle/marketplace hero shot. Models include Qwen Image 3.0, GPT Image 2.5, Wan 2.7 | High for product | **High in intent**: demo shows "label text and bottle shape unchanged". Rendering needs a paid Beatra account. Sibling: [beatra-ai/ecommerce-product-images-skill](https://github.com/beatra-ai/ecommerce-product-images-skill) (6 stars, MIT-0, 2026-11-28) |
| 7 | [feichanggege/ecommerce-visual-copywriting-skill](https://github.com/feichanggege/ecommerce-visual-copywriting-skill) | 1554 | 2026-10-30 | MIT | Yes (root SKILL.md, Chinese) | E-commerce visual SOP: strategy, "Campaign Style Lock", main/PDP/A+ storyboards, image prompts, compliance review | High for product (packaging-driven) | Medium-high: "lock product identity, composition, color, lighting, font, background and forbidden-drift items first". Content is in Chinese |
| 8 | [AKCodez/higgsfield-claude-skills](https://github.com/AKCodez/higgsfield-claude-skills) (`14-food-beverage`, `07-ecommerce-ad`) | 510 | 2026-04-13 (about 7 months stale) | none detected | Yes (19 skills) | **Video** prompts for Seedance 2.0 on Higgsfield, including a 52 KB food & beverage skill | Food: high, but for video, not stills | Low (video. No still-edit lock). Copies appear in pixelab-ch, charlesdove977, cfongai |
| 9 | [YouMind-OpenLab/ai-image-prompts-skill](https://github.com/YouMind-OpenLab/ai-image-prompts-skill) | 1417 | 2026-11-28 | MIT | Yes (Claude Code + OpenClaw) | Searches 10,000+ curated prompts (Nano Banana Pro/2, Seedream, GPT Image 1.5, Midjourney, DALL-E, Flux) and returns top-3 with sample images | Medium (retrieval of community prompts, may include food/product) | Low (no lock logic found) |
| 10 | [YouMind-OpenLab/nano-banana-pro-prompts-recommend-skill](https://github.com/YouMind-OpenLab/nano-banana-pro-prompts-recommend-skill) | 1924 | 2026-11-28 | none detected | Yes | Same idea, Nano Banana Pro prompt library | Medium | Low |
| 11 | [black-forest-labs/skills](https://github.com/black-forest-labs/skills) | 141 | 2026-09-09 | MIT | Yes (official, agentskills.io spec) | Official FLUX prompting + BFL API skills (FLUX.2 / FLUX 3), with hex colors, quoted typography, photoreal macro | Medium-high (photoreal macro, a honey macro demo) | Medium (FLUX editing exists; no product-lock workflow verified) |
| 12 | [treylom/prompt-engineering-skills](https://github.com/treylom/prompt-engineering-skills) | 195 | 2026-11-18 | NOASSERTION (README says MIT) | Yes (Claude Code plugin, Korean) | General prompt engineering incl. Nano Banana 2, gpt-image-2, Veo 3.1 | Low-medium | Low |
| 13 | [Hao0321/ai-media-generator](https://github.com/Hao0321/ai-media-generator) | 281 | 2026-08-09 | MIT | Described as a Claude Code Skill (SKILL.md not opened) | Image/video/music prompt crafting + browser execution across 14+ platforms | Unknown | Unknown |
| 14 | [Bria-AI/bria-skill](https://github.com/Bria-AI/bria-skill) | 76 | 2026-11-29 | none detected | Yes (`skills/bria-ai`) | Bria API: generate, edit, remove background (RMBG-2.0), VGL structured prompts | Medium | Medium-high via background removal/replacement (paid API) |
| 15 | [fal-ai-community/skills](https://github.com/fal-ai-community/skills) | 283 | 2026-11-07 | MIT | Yes (fal-generate, fal-image-edit...) | fal.ai generation/editing wrappers | Low-medium | Medium (image edit tool) |
| 16 | [kingbootoshi/nano-banana-2-skill](https://github.com/kingbootoshi/nano-banana-2-skill) | 421 | 2026-10-31 | MIT | Claude Code plugin + CLI | Gemini image generation with reference images and style transfer | Low-medium | Medium (reference images) |
| 17 | [SupercmoHQ/superCMO-skills](https://github.com/SupercmoHQ/superCMO-skills) | 343 | 2026-11-16 | Apache-2.0 | Described as skills (not opened) | Marketing campaigns incl. product photography | Unknown | Unknown |
| 18 | [awesome-genmedia/skills](https://github.com/awesome-genmedia/skills) (`models/product-shoot`) | 55 | 2026-03-22 (stale) | MIT | Yes | each::labs "product-shoot" API wrapper (up to 2 reference images + prompt) | Medium | Low-medium (API wrapper, no prompt-lock guidance) |
| 19 | [lionelsimai/claude-skills-collection](https://github.com/lionelsimai/claude-skills-collection) (`food-photography-guide`, `food-photography-plan`) | 41 | 2026-11-08 | MIT | Yes | Food photography guide/plan skills (contents not opened; possibly real-camera rather than AI) | Unverified | Unverified |

Other SKILL.md hits for food/product photography seen in code search but not evaluated (mostly aggregator mirrors): modbender/skill-library-mcp (`food-photography-generation`, `ai-product-photography`), majiayu000/claude-skill-registry (`creative/food-photography`), Trompetilla/Skills (`okaris/product-photography`, a copy of the inference.sh skill), JantonioFC/skillsbank, makaronz/skilslsls (0 stars), elihuvillaraus/skills `image-prompt-eng` (3 stars), kazukinagata/egaku `image-prompt` (0 stars) — [GitHub code search](https://github.com/search?q=filename%3ASKILL.md+food+photography&type=code)

Supporting quotes:
- xianyu110: "Product identity lock — every skill first locks shape / colour / logo / text and carries that block into every prompt"; lifestyle-scene skill: "Before writing any prompt, study every reference photo and write a short identity lock... never let a creative instruction override it" — [README](https://github.com/xianyu110/ecommerce-image-skills), [lifestyle-scene SKILL.md](https://github.com/xianyu110/ecommerce-image-skills/blob/HEAD/skills/lifestyle-scene/SKILL.md)
- smixs: "This skill writes image prompts. It does not generate images. The output is: model name + quality / size / aspect ratio + the prompt itself." — [image/SKILL.md](https://github.com/smixs/visual-skills/blob/HEAD/image/SKILL.md)
- jiangmuran: edits "always 'change ONLY X / preserve Y'" — [README](https://github.com/jiangmuran/claude-image)
- inference-sh image-editing lists "Bria Replace Background... Bria Product Packshot, Bria Product Shadow... identity-preserving edits" — [SKILL.md](https://github.com/inference-sh/skills/blob/HEAD/tools/image/image-editing/SKILL.md)
- Beatra: "Rendering needs a Beatra account and uses credits. The skill itself is free to install." — [README](https://github.com/beatra-ai/ai-product-photography-skill)

### Inferences
- For a "prompt-only" skill (no paid API), the strongest building blocks are smixs `image` (prompt structure + food/ecommerce patterns + preserve-list) and xianyu110 (identity-lock block). Both are installable today. Watch the license: smixs is CC-BY-4.0 and requires attribution if its text is adapted. xianyu110 and jiangmuran are MIT.
- For true pixel-level product lock (the product stays exactly the same, only background/light changes), prompt wording alone cannot guarantee it with generative edit models. Tool-based routes (Bria product cutout + replace background via inference.sh or bria-skill) keep the original product pixels, but they cost money.
- No dedicated, popular "photoreal food still photography prompt" skill was found. Food coverage exists as sub-patterns (smixs food-beverage.md, inference.sh Food & Beverage section) or as video (Higgsfield).

### Gaps
- Full SKILL.md bodies of smixs `references/patterns/food-beverage.md` / `ecommerce.md`, the Hao0321, SupercmoHQ and lionelsimai skills were not read.
- Commit frequency and open issues were not checked (repos API blocked); "last push" may reflect a trivial commit.
- inference-sh license is inconsistent (no license file detected vs MIT badge in README).

## Q2. Are there curated "awesome claude skills" lists that include image-prompt skills? Which entries?

### Takeaway
Yes, but image-prompt coverage is thin. Most entries are image-generation API wrappers, not prompt-engineering skills for photoreal product/food. Only BehiSecc's list includes a directly relevant entry (xianyu110/ecommerce-image-skills).

### Cited Findings
- **ComposioHQ/awesome-claude-skills** (80,616 stars, last push 2026-09-18): image entries are `imagen` (sanjay3290, Gemini image generation for mockups/icons), `Image Enhancer`, and `Pixelbin-Media-Generation` (85+ API portfolio). No photoreal product/food prompt skill — [README](https://github.com/ComposioHQ/awesome-claude-skills)
- **BehiSecc/awesome-claude-skills** (10,502 stars, 2026-11-02): includes `ecommerce-image-skills` (xianyu110) "for product photos, infographics, and Amazon listings", `bria-ai`, `deapi-ai/claude-code-skills` (Flux, background removal), `imagen`, `image-enhancer`; also a sponsored APIMart (GPT-Image-2 API) banner — [README](https://github.com/BehiSecc/awesome-claude-skills)
- **travisvn/awesome-claude-skills** (15,976 stars, last push 2026-04-28, about 7 months stale): only `web-asset-generator` (favicons, OG images) — [README](https://github.com/travisvn/awesome-claude-skills)
- **VoltAgent/awesome-agent-skills** (37,643 stars, 2026-11-29): official vendor skills incl. `veniceai/venice-image-generate`, `venice-image-edit` (edits, upscaling, background removal), `fal-ai-community/fal-generate`, `fal-image-edit`, Gemini image generation — [README](https://github.com/VoltAgent/awesome-agent-skills)
- **hesreallyhim/awesome-claude-code** (59,051 stars, 2026-11-29): no image-prompt skill found by keyword grep, only adjacent tools (Web Assets Generator, Flue for Photoshop) — [README](https://github.com/hesreallyhim/awesome-claude-code)
- **sickn33/agentic-awesome-skills** (50,559 stars, MIT, 2026-11-29): "3,000+ reusable AI agent skills". Its contents were not grepped — [repo](https://github.com/sickn33/agentic-awesome-skills)
- **anthropics/skills** (202,312 stars, 2026-11-16, official): no image-prompt/photo skill was found in the code searches run here — [repo](https://github.com/anthropics/skills)

### Inferences
- Curated lists lag behind the niche. The most relevant repos (smixs, jiangmuran, beatra) were found through GitHub search, not through awesome lists.

### Gaps
- sickn33/agentic-awesome-skills and heilcheng/awesome-agent-skills were not searched for image entries.
- The anthropics/skills tree was not listed directly. The claim of "no image-prompt skill" rests on code-search results only.

## Q3. Which are actively maintained and most starred?

### Takeaway
By stars, in the relevant niche: YouMind nano-banana-pro-prompts (1,924) > feichanggege ecommerce SOP (1,554) > YouMind ai-image-prompts (1,417) > inference-sh (828) > smixs/visual-skills (787) > Higgsfield skills (510). All of these except Higgsfield had a push in Oct–Nov 2026. Stale repos (no push for 6+ months as of 2026-11-29): creatify-ai/ai-ad-prompt-guide (2026-03-03), awesome-genmedia/skills (2026-03-22), AKCodez/higgsfield-claude-skills (2026-04-13), travisvn list (2026-04-28), op7418/NanoBanana-PPT-Skills (2026-01-19; slides, not relevant).

### Cited Findings
- Star/push data from GitHub search API on 2026-11-29 (see table in Q1) — [GitHub search](https://github.com/search?q=image+prompt+skill+claude&type=repositories&s=stars)
- Active within the last 2 weeks: inference-sh/skills (2026-11-29), Bria-AI/bria-skill (2026-11-29), beatra-ai repos (2026-11-28), YouMind repos (2026-11-28), Wangnov/gpt-image-2-skill (149 stars, MIT, 2026-11-23), treylom (2026-11-18) — GitHub search API
- Moderately active (Oct–early Nov 2026): smixs (11-06), guinacio/claude-image-gen (83 stars, MIT, 11-08), fal-ai-community (11-07), kingbootoshi (10-31), feichanggege (10-30), jiangmuran (10-12), xianyu110 (10-08) — GitHub search API

### Inferences
- Shortlist for the Arabic marketing-skills project (ready-made first, before building anything): (1) install or adapt **smixs/visual-skills `image`** for prompt structure plus food/ecommerce patterns, with CC-BY attribution; (2) take the **identity-lock block pattern from xianyu110** (MIT) for product-lock edits; (3) use **jiangmuran's "change ONLY X / preserve Y exactly"** edit phrasing (MIT); (4) keep **inference-sh image-editing / Bria** as the optional paid route when a pixel-exact product is required.
- High star counts on the YouMind repos reflect prompt-library retrieval, not photoreal or product-lock expertise.

### Gaps
- Stars can be inflated, and download/install counts are not available from GitHub.
- No quality testing of the outputs was done. Relevance ratings come from reading descriptions and SKILL.md text only.
