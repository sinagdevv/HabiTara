# HabiTara — redesigned user journey (V7 review build)

Principle: the first visit is a short story about one family, told *with* the house. Each stage asks one question in plain words and offers one obvious next action. The full workspace is always one click away ("Explore freely") and returning families never see the story again unless they ask for it.

## 0. Opening and landing (`/`)

| Step | What the visitor sees | One action |
|---|---|---|
| Opening (once per browsing session, ~7 s, silent) | "HabiTara" set in Newsreader, built from small architectural pieces; the pieces lift off the letters and assemble the Reyes floor plan; walls rise; furniture settles; the camera comes to rest beside the headline | *Skip* (Esc) |
| Landing hero | "Before they come home." + one sentence | **Try the story** (primary) · *Set up my home* · *Continue my home* (returning) |
| Scrolling (optional) | one fixed house, the camera moves continuously with the scroll: whole house → the bathroom doorway (60 / 68 / 8 cm) → living room (moving furniture) → bedroom (daily care) → three homes → back to the whole house. Scrolling up plays it backwards | — |

## 1–6. The story (`/story`, runs on a practice copy of the fictional Reyes household; nothing saved is changed)

| Stage | Question on screen | The house | One action | Then |
|---|---|---|---|---|
| 1 Meet Ernesto | "Tatay Ernesto comes home tomorrow. What will his first day be like?" — who he is, who lives with him, that he will use a wheelchair (all fictional) | whole house, his bedroom highlighted | **Show me his home** | |
| 2 His home | "Where will he spend his day?" | the visitor taps a room (or picks it from the list); the camera frames it and its size appears | **Tap his bedroom** (button fallback: *Show his bedroom*) | |
| 3 The problem | "Can he get from his bed to the bathroom?" | camera follows the modeled wheelchair; it stops at the doorway; the clearance diagram shows 60 cm doorway, 68 cm chair, 8 cm short | **Try the route** → *Next* | "This is a model, not a safety assessment" |
| 4 What could change | "What could the family do about it?" — furniture cannot fix a doorway; three things to ask about (a narrower chair, widening the doorway, using another room) | the visitor tries "If the doorway were 75 cm" (a hypothetical, shown dashed); the route is re-checked | **Try a wider doorway** → *Next* | nothing recorded is overwritten |
| 5 Daily care | "Who will help him tomorrow?" — a simple timeline of the day: time, activity, who helps, or *Nobody yet* | the room of the selected activity is highlighted | **Ask Liza to help at 10:00** (a request, not a confirmation) → *Next* | |
| 6 Review | "What should you ask the care team?" — the doorway, the unassigned morning help | locations marked on the plan | **Finish** | |
| End | "That was the Reyes family. What would you like to do?" | — | **Set up my home** · *Explore the Reyes home freely* | |

Story chrome: a thin header with the HabiTara mark, the stage name ("2 of 6" as text, not a badge), **Back**, and **Explore freely**. No toolbar, no View menu, no editing tools, no side navigation.

## 7. Free exploration (`/workspace` and the existing four destinations)

Unchanged destinations (Home · Rehearse · Daily Care · Review) with V6's contextual controls. Changes:

- Daily Care → *Family*: a simple day schedule first (time · activity · who · status); the availability matrix moves behind "See everyone's hours".
- Today's care (reminders) and Day plan (simulation) stay separate tabs.
- Care team workspace: plain headings and a short "what this is" line per screen.

## Set up my home (`/start/new`)

Illustrated questions, one per screen: *Who is coming home?* · *How do they usually move around?* (pictures: walks on their own / with a cane / walker / wheelchair / not sure) · *What does the home look like?* (pictures of templates) · *Who can help?* — less common details behind "Add more details". Back, one Continue, Skip for optional steps, progress saved.

## Returning visitors

`/` shows *Continue my home* as the primary action; the story never starts by itself. The opening still plays once per new browsing session.
