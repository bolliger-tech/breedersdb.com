# Label IDs are generated from the record id with a one-letter entity prefix

Lots, cultivars, crossings, mother plants, pollen and plant rows get a label ID like plant groups already have: a one-letter prefix plus the record id zero-filled to 8 digits (e.g. `L00000042`), generated in the database and never changed. The prefixes are `G` plant group, `L` lot, `C` cultivar, `X` crossing (`×` is the usual crossing symbol; `C` is taken by cultivars), `M` mother plant, `P` pollen and `R` plant row. Plant label IDs stay user-entered and start with a digit or `#`, so the prefix alone tells the scanner which entity a code belongs to. The QR label (QR code, label ID, display name) replaces the text-only label for all of these entities.

## Considered Options

- **Encode the display name in the QR code.** Rejected: display names change on rename or name override, which would silently break labels already in the field, and names carry no reliable prefix to tell entities apart.
- **Prefix plus the raw, unpadded id.** Rejected: inconsistent with the existing `G` codes and the fixed-length label ID validation.

## Consequences

- Printed labels cannot be recalled, so the prefixes and the id-to-code mapping are effectively permanent. Do not reuse a prefix letter or renumber records.
- Scanning resolves upward through the breeding hierarchy (plant → plant group → cultivar → lot → crossing): a picker or index page accepts codes of its own entity and of anything below it, and rejects others with an error naming the scanned entity type.
