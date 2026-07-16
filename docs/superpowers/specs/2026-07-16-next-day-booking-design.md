# Next-Day Booking Date Design

## Goal

Make tomorrow the earliest pickup date customers can select while preserving the calendar's existing visual marker for today.

## Change

- Reuse the existing date picker's `min` behavior.
- Change the minimum pickup date from `todayISO()` to `addDays(todayISO(), 1)` on the homepage, booking date step, and trip-details pickup field.
- Leave return-date behavior unchanged: it remains constrained by the selected pickup date.
- Do not change the `is-today` calendar styling or add backend validation.

## Verification

- Confirm today remains visually marked but disabled.
- Confirm tomorrow is selectable as the first pickup date.
- Confirm return dates still cannot precede the selected pickup date.
- Run the existing test, build, and SEO verification commands before deployment.
