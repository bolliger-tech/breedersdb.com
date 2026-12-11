# A not attributable value is a flagged attribution value without data

Breeders need to record that an attribute could not be recorded for an entity (for example no fruit to rate), so that gaps in an assessment campaign are explained and completeness can be checked. We store this as a normal `attribution_values` row with a `not_attributable` flag and all value columns null. The optional reason is the existing `text_note`. It works for every data type and is always available, without a setting per attribute or form.

## Consequences

- The "exactly one value column" check becomes "exactly one value column, or none if not attributable".
- A not attributable value counts as a recorded value: it satisfies required fields and counts for cardinality (ADR 0001), so with `UNIQUE_REPLACE` it replaces a real value and the other way round.
- Analyze value comparisons never match it, and `Empty` does not match it. It is found with its own operators (`NA`, `Not NA`).
- The reason is optional. The frontend asks for it but does not force it.

## Considered Options

- Sentinel value in the rating scale (0 or a new 10 meaning NA): rejected, because it works only for ratings, can be mistaken for a real value, and every query would have to filter it out.
- Leaving the value out: rejected, because Analyze could not tell "not attributable" from "not recorded", and no reason could be attached.
- A separate `na_note` column for the reason: rejected, because with an optional reason the existing text note is enough.
