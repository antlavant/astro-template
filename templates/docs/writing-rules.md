# Writing rules

The rules for any words a reader will see, on any project: page copy, headings, buttons, labels,
tooltips, notices, empty states, emails and changelog entries. They hold everywhere. Each project
adds its own audience, vocabulary, facts and the owner's rewrites in its `tone-of-voice.md`.

This file comes from astro-template. Improve it there, then re-copy it into projects.

The test is simple: **it should read right the first time.** If the owner has to rewrite it, it
was not finished. Read every line aloud once before you commit it. If you stumble, a reader will
too.

## The voice

- **Plain.** Short, everyday words. "Use", not "utilise". "Shows", not "surfaces".
- **Direct.** Say the thing. No warm-up ("Please note that..."), no hedging ("may potentially").
- **Helpful.** Tell people what it does for them, or what to do next. Not how we built it.
- **"We" and "you".** The business speaks as "we" and talks to the reader as "you".
- **Calm.** No exclamation marks. No hype words ("powerful", "seamless", "supercharge",
  "cutting-edge", "game-changing").

## Sentences

1. **One idea per sentence.** Two or three short sentences read faster than one long sentence
   held together with commas.
2. **Describe a thing in order:** what it **is**, then what it **does** for the reader. Open with
   a plain definition and stop. "A tag is a named group of your properties."
3. **Give an example as its own short sentence, with real nouns** from the reader's world: a
   business, a client, a brand, a country site. "E.g. all the international websites for a
   business."
4. **Every noun is complete.** Never end on a possessive ("for example one client's" what?) or
   leave the reader to rebuild half a phrase. Never write "this" or "it" without the thing.
5. **When a sentence holds two of something, name which one.** Never say "this page" twice.
6. **Drop words the context already gives.** On a report where every page is tracked, "tracked
   pages" is just "pages".
7. **Say what is shown.** Don't define something by contrast with something else on the page.
8. **Items in a set match.** Cards, list rows and stats that sit side by side are the same
   length and the same shape, so the set reads as one.

## Say what the reader needs to know and less about how it works

As briefly as possible, give the key fact a person needs to understand what they are looking at.
One cause they recognise, one consequence for them. Lists of technical causes are for developers
and belong in a code comment.

| First draft | What we use | The lesson |
|---|---|---|
| Google Analytics records no landing page for this part, so no page in this table can show it. Usually visits from an app, purchases sent from a server, or visits counted without cookies under consent mode. | Due to data privacy, the landing page that generated these conversions has no associated page. Therefore, this conversion data cannot be shown in the table below. | Name the thing ("these conversions", not "this part"). Give the one reason the reader recognises (privacy), not the plumbing. |
| How stale Google's copy was at each check, with this page's own daily total laid over it. A saw-tooth means regular recrawls. | How frequently is this page recrawled by Google. Regular jumps from the yellow series indicate regular recrawls. | Lead with the question the chart answers. Name a series by what the reader sees (its colour), not by jargon. |

## No contrasts hung on a comma

The clearest sign that a machine wrote a sentence is a comma standing in for a dramatic pause:
"X, not Y", "X, just Y", "not X, but Y". It reads like a slogan, and the owner rewrites it every
time. Say the two halves as two short sentences, or join them plainly with "and not" and no comma.
Contractions ("isn't", "it's") are fine and usually sound more natural.

| First draft | What we use |
|---|---|
| Clicks are users discovering our site, not revenue. | Clicks are people discovering our site. They aren't revenue. |
| That is not corruption, just human nature. | This isn't corruption. It's just human nature. |
| Treat it as a signal, not proof. | It's a useful signal and not proof on its own. |
| The gap is counted, just not listed. | The gap is counted but never listed. |

The same goes for an aside wedged between commas to add drama ("the gap is one of reach, the
sites you are missing, rather than volume"). Rewrite it so the sentence says one thing in order.

## Buttons and links

- **A label is a promise.** It says what happens when you press it. If it takes payment it says
  upgrade, buy or subscribe. If it opens a conversation it says talk or book.
- **Match the neighbours.** Buttons in a row follow one pattern so they read as a set.
- **A notice that names a destination takes the reader there**, with a link or button. "Set this
  up on the Configurations page" needs a button that opens it.

## Punctuation and format

- **No em dashes, en dashes or double hyphens as punctuation.** Use a full stop, a comma or a
  colon instead.
- **Sentence case** for headings, buttons and labels ("Google updates", not "Google Updates").
  Proper names keep their capitals: products, services, plans, brands.
- **Name the thing.** A heading or label says exactly what is shown: which metric, which
  properties, which period. "Largest Contentful Paint: veygo.com, cuvva.com", not "LCP: you
  against your competitors".
- **Dates inside a sentence are plain text:** "Data up to October 2026".
- **Brand names are spelled the brand's way:** WordPress, Search Console, YouTube, LinkedIn.

## Words we use, and words we don't

| Use | Not | Why |
|---|---|---|
| select, deselect, clear | tick, untick, check, uncheck | "Tick" is UK English and "check" is US English. "Select" reads the same to both. |
| sentence case | Title Case | Headings, buttons and labels alike. |
| use, show, help | utilise, surface, facilitate | Plain words. |

## Before you commit any copy

1. Read it aloud once. Did you stumble anywhere?
2. Does the first sentence stand on its own?
3. Could someone who has never seen this page understand it?
4. Is every noun complete (no "one client's", no "this" without a thing)?
5. Is it the shortest version that still says everything?
6. Is there a ", not", ", just" or "not X, but Y" contrast? Split it into two sentences.
7. Is there an em dash, en dash or double hyphen used as punctuation?
8. Would a busy reader know *why* and *what it means for them* after one read? If the copy explains
   how something works underneath, cut that and say the reason in their terms.
9. Then run the project's own checks in its `tone-of-voice.md`.

## Keeping the guides current

Whenever the owner rewrites a piece of copy or settles on a preferred word, record it in the same
piece of work, as a before and after with the lesson. Decide where it belongs:

- **It would apply on any project** (a sentence pattern, punctuation, a plain-word swap): add it
  here, and to the launchpad copy.
- **It's about this project** (its audience, its facts, its product words, its clients): add it to
  the project's `tone-of-voice.md`.

The guides are only as good as the corrections they hold.
