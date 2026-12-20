# An attribute's validation rule holds for all its values, also after it changes

The validation rule of an `INTEGER`, `RATING` or `FLOAT` attribute (min, max, step) must hold for every value of the attribute, not only for new ones. The database checks each value against the rule on every insert and update, including the step of `FLOAT` values (compared as `numeric`, so binary float errors don't count). A change to the rule is refused while any existing value doesn't match the new rule. Values flagged as not attributable have no data and are not checked. As with cardinality (ADR 0001), the database enforces this, so API clients using personal access tokens cannot bypass it; the frontend refuses the change earlier and says how many values don't match.

## Consequences

- To narrow a rule, admins must first change or delete the values that don't match. Widening a rule is always possible.
- Analyze and the export can rely on every value matching its attribute's current rule.
- Legacy `FLOAT` values that didn't match their step were rounded to the nearest step once (halves away from zero) when the step check was added.

## Considered Options

- Grandfathering (check only new values against a changed rule): rejected, because old values then can't be saved unchanged, and the rule says nothing reliable about the data.
- Checking the step only when the value changes: rejected, because it adds a second rule for updates, and the form already refuses such values.
