# UI and code use different terms for the same domain concept

The UI is used by breeders who are not technical, while the code is read by developers. So the two deliberately use different words for some domain concepts: the code uses the long, precise term (`plant_group`, `plant_row`, attributed entity, cardinality, unique, full name), and the UI uses a short or plain word ("Group", "Row", "Attributed object", "Repetition", "Once only", "Breeding name"). `GLOSSARY.md` lists the code term as the headword and the UI word on a `_UI_:` line.

## Considered Options

- **Long terms everywhere.** Rejected: "Plant group" and "Plant row" on every label, column and button clutter the UI on small field devices.
- **Short terms everywhere.** Rejected: in code, `group` and `row` collide with generic programming words (SQL `GROUP BY`, table rows, UI groups) and make identifiers ambiguous.

## Consequences

- A mismatch between a UI label and a code identifier is not drift. Don't "fix" it in either direction; check the glossary's `_UI_:` line first.
- Use code terms in identifiers, GraphQL, migrations and comments, and `_UI_` terms only in i18n strings.
- Both sides must still agree on the concept. A different word is fine, a different concept is not: for example, plants are _eliminated_ and plant rows are _disabled_, in the UI and in the code alike (the column `plant_rows.date_eliminated` still has the old name until #355 renames it).
- Breeders' own words take precedence over more precise inventions, even in code: a mother plant is really a pollination record, but it is called a mother plant.
