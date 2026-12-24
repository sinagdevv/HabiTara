# Scenarios

Three fictional households with independently modeled geometry, people, equipment, schedule and constraints (`src/domain/demos.ts`, `demo-care.ts`). All names, measurements and budgets are invented. Route outcomes, conflicts and totals are computed by the real engine from these inputs; they are not scripted. Dates use a simulated clock (`simulated:+1`: "tomorrow").

## A. Reyes family: single-storey bungalow

- Home: 8.8 m x 7.6 m over wall centre-lines; living and dining open to each other, kitchen, hallway, two bedrooms, bathroom; entrance step 15 cm.
- People: Ernesto, 62, stroke; wheelchair 68 x 105 cm (recorded). Andrea (daughter), Liza (wife, standby only), Marco (son, evenings).
- Budget P5,000; owned; structural changes permitted.
- Inputs that produce the story: bathroom opening 60 cm vs chair 68 cm gives an 8 cm doorway obstruction (permanent, needs professional review); a 62 cm gap between sofa and dining set; the 10 AM activity starts unassigned.
- Demonstrates Kalagayan, Lakbay, measurements, review and care-team coordination. The V2 cinematic film and the "Ernesto's first day" guided story are preserved.

## B. Santos family: compact rental

- Home: about 21 m2 inside (computed from the room rectangles): sleeping area, shared living and dining, galley kitchen, small bathroom. Bathroom door 70 cm; movable dining table, storage cabinet.
- People: Elena, 54, leg fracture; wheelchair 62 x 98 cm. Marisol (daughter), Tomas (husband, standby, no lifting), Aling Nena (neighbour, afternoons). Overnight standby crosses midnight.
- Budget P0; rented; structural changes not permitted.
- Computed from the inputs: with the table at its recorded position the sleeping-area exits are obstructed by a 57.5 cm gap (4.5 cm short of the 62 cm chair). The Ayos search finds a furniture-only arrangement (the first found moves the table about 40 cm south) with no purchase, checked through the same planner. Bed to bathroom reports *Missing measurements* (turning space inside the small bathroom), a concern furniture rearrangement does not resolve.
- Demonstrates Ayos, the P0 budget, rental restrictions, original-versus-proposed comparison, Gaan and assistance information. The entrance-to-bed journey was left out because of the planner's heading-granularity limit (see SIMULATION).

## C. Dela Cruz family: multigenerational home

- Home: about 55 m2 inside: living, dining (open to living), kitchen, a bedroom for Ramon, bathroom, parents' room, children's room. No hallway: bedrooms open onto the shared spaces. No entrance step.
- People: Ramon, 67, post-surgical; wheelchair 66 x 104 cm, status *Estimated*. Joy (daughter-in-law, has a blocked period), Carlo (son), Lita (wife, standby), Migo (grandson, 17, after school).
- Budget P1,500; owned; structural changes need permission.
- Seeded inputs: the 10:30 rehabilitation activity has a request to Joy but no confirmation; Joy is assigned both the evening personal care and the children's bedtime at overlapping times. Conflicts are derived by `schedule.ts`.
- Demonstrates Araw, Katuwang, availability, requested vs confirmed assistance, first 24 hours and concern review.

## Integrity

Different floor plans, furniture, rooms, members, equipment, schedules, constraints and budgets. Demo households can be restored individually or all at once; custom households are never touched by a demo reset. Guided tours run on a separate practice copy.
