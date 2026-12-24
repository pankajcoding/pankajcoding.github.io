# Type icons

Code today: `JR_ICON` (inner SVG per type) and `jrIcon(t)`; class `.jr-ic`. Shown in the type pills, the writing box header (current type), filter chips, and before the type label under each entry. Design boards F–M on the canvas artifact `dff49832-cf37-44a1-8aa5-fb43435d0da4`.

## Grid and drawing rules

- 16×16 viewBox, 1.6 stroke, round caps and joins, drawn in the type's colour.
- Must read at **12px** (the smallest size used) and on **both dark and light themes**.
- One style for the whole set; never mix styles on one screen.
- The **bulb is taken** by the writing box's question (prompt) button, so no type uses a bulb.

## Style research

Families: outline, glyph (solid), duotone / two-tone, lineal colour (outline + colour fill), flat colour, tiles (soft and solid), gradient, hand-drawn, 3D, emoji. Libraries name them differently ([IconScout](https://iconscout.com/blog/icon-styles-guide), [Lordicon](https://lordicon.com/docs/icon-styles)).

- Solid icons are usually recognised faster at small sizes than outline; outline does worse when the shape has thin inner gaps (UNC study, via [UX Movement](https://uxmovement.com/mobile/solid-vs-outline-icons-which-are-faster-to-recognize), [Viget](https://www.viget.com/articles/are-hollow-icons-really-harder-to-recognize-a-research-study/)).
- One style per screen ([Noun Project](https://blog.thenounproject.com/how-to-use-icons-in-ui-and-ux-design-best-practices/)).

Verdicts for this app (board L): outline = matches buttons but thin, colour barely shows; glyph = clear but heavy in a row of nine; lineal = busy at 12px; soft tile = box in a box inside pills; solid tile = heavy; gradient = muddy small, fights the flat UI; emoji = varies per device, can't use our colours.

## Chosen style: tritone accent (boards M, O) — built 2026-12-06 for the whole set

In code: `.jr-ic-tint` (28% fill), `.jr-ic-hl` / `.jr-ic-hf` use `--ic-hi` = `color-mix(currentColor 40%, #fff)` on dark, `62% with #000` on light, swapped on a card-size pill filled with the text colour (`.wr:not(.full) .wr-types .jr-type.active`). Idea (`--c-idea-hi`), Insight (`--c-spark`) and Learning (`--c-learn-hi`) have their own tuned accents.

Duotone base (outline + ~28% tint of the type colour) **plus a third tone on the meaningful part**:
- Aha's spark and Idea's centre: warm light (`#FDE68A`).
- Other accents (the ?, clock hands, check, page lines, bullseye, trophy star, heart highlight): a lighter shade of the type colour on dark, a darker shade on light.
- Small solid parts (Aha's dots) are filled fully, not tinted.

Why: duotone keeps the line language of the header buttons and adds colour mass so types read at a glance; the accent puts emphasis where the meaning is (the user felt plain outline "isn't conveying it"). Classic duotone is the fallback if tritone is too busy at 12px.

## Shapes

| Type | Shape | Why |
|---|---|---|
| Note | page with lines | needs a closed shape to fill (bare lines can't take duotone) |
| Idea | **flask**, tritone: purple outline, liquid tinted 28%, bubbles in a light tone (`--c-idea-hi` `#E2D0EA` on dark, `#5E3F6E` on light; swapped inside a filled pill) | something to try. **Built** 2026-12-06 (board N). Replaced the spark, which blurred with Insight's spark. Also considered: sprout (my pick), lightbulb (would cost the question button its icon), rocket, thought cloud, kite, box |
| Realisation / Aha | **dots → spark**: three solid dots joined by a line, ending in a spark in a warm colour (board K, "Two-tone spark") | "connecting the dots", then the aha. **Built** (2026-12-06): `--c-spark` pale gold `#FDE68A` on dark, amber `#E8A317` on light; `--c-spark-on-text` (`#D97706` / `#FDE68A`) inside a pill filled with the text colour. User also liked neurons connecting (board J, N2) |
| Question | ? in a circle | |
| Intention | target | |
| Reflection | clock with a backward arrow | looking back |
| Win | trophy | |
| Gratitude | heart | |
| Diary | closed notebook: tinted cover, a spine line, and a filled ribbon bookmark hanging from the top edge | a diary you close; the spine and ribbon keep it apart from Note (lined page) and Learning (open book) at 12px |
| To-do | ticked box | matches the checkbox |
| Meeting | calendar page with one day filled in | a day and time; the filled day is the accent |

Rejected for Realisation: eye (reads as show/hide), sunrise (fine, but user preferred dots/aha), gem (premium badge), key (security), compass (third circle beside Question and Intention), lightning (speed), bare "!" (warning), puzzle (plugins), three-dot (Share icon), network of nodes (reads as AI).
