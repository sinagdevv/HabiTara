# Accessibility

Status: designed in, partly checked by automated scans in V2; **V3 additions have not been re-scanned, and no screen-reader, real-device touch or human listening test has been done.**

## What is built

- Keyboard: the whole app works with a keyboard; 3D shortcuts are listed in `docs/NAVIGATION.md`. Skip link, visible focus ring, one landmark per region.
- Forms: labelled fields, fieldsets and legends for grouped choices, `aria-live` validation messages, `aria-invalid` on missing measurements, numeric inputs accept cm or m.
- Text alternatives: the availability schedule has an accessible table version of the visual timeline; measuring-guide diagrams have text equivalents; plans carry `role="img"` with labels.
- Display: Evening theme, high contrast, three text sizes, centimetre or inch display. Layouts are written to wrap long Filipino labels and to work at 360 px.
- Motion and sound: reduced motion (system or explicit) removes film movement and makes camera moves instant; sound is off until chosen; every result is also text.
- Language: English and Filipino (`src/i18n`), the document `lang` follows the choice, user-entered text and measurements are never translated.
- Gaan (lightweight mode): 2D plan with button-based room selection and furniture nudging (44 px targets); see `docs/OFFLINE.md`.
- Wording: results never say "safe"; states are text, not colour alone.

## Not verified

Screen readers (NVDA, VoiceOver, TalkBack); touch dragging on real devices; contrast of the V3 screens; keyboard order of every new page; Filipino text quality reviewed by a native speaker; Playwright axe run over the V3 pages.

## Planned checks

axe-core scan of every route in both languages and both themes; keyboard-only walkthrough of each of the six features; 360 px and long-label screenshots; reduced-motion and muted runs.


## V4 additions

- Navigation: five labelled rail items with a visible selected state and `aria-current`; section tabs are a labelled `nav`. On phones Settings, Help and the guided tour sit behind a "More" menu button (`aria-haspopup`, Esc and outside click close it). The Family / Care team switch keeps an explicit accessible name when its visible label is shortened to "Team".
- Diagrams are `role="img"` with a text equivalent that states the numbers; mismatches use hatching and words as well as colour, so they read in grayscale. Conceptual drawings (wheelchair side and front views) say "not to scale". Animation is limited to approach, dimension draw and fade, and the resting state is the correct final state when reduced motion removes it.
- Selection controls (mobility, help areas, household gallery, route menu, availability matrix) are radiogroups, listboxes or buttons with visible text labels and keyboard operation; every drag has a button or numeric alternative (reveal slider has a range input; the timeline has a slider plus previous/next).
- Gaan: the "Gaan · 2D" chip opens an information disclosure (Esc closes, focus returns); furniture and rooms are focusable buttons with 44 px hit areas.
- Body text is 16 px, secondary text 14 px or larger, touch targets about 44 px.
- Automated scan: 56 axe-core scans (English and Filipino, desktop and phone, 14 screens), 0 violations. Not done: screen-reader sessions, switch or voice control, real older-adult or caregiver testing.
