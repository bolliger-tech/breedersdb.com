# BreedersDB

Data collection and analysis for fruit tree breeding: tracking breeding material and recording what is observed or done to it.

Each term is the name used in code. Where the UI uses a shorter or plainer word for non-technical users, it is given as _UI_. Use the _UI_ term only in the UI.

## Breeding material

**Crossing**:
The planned combination of a mother cultivar and a father cultivar. Either parent may be unknown.
_Avoid_: Cross, cross combination

**Lot**:
The seeds of one crossing sown together, and the seedlings grown from them.
_Avoid_: Batch, seed lot

**Cultivar**:
A distinct genotype: either a breeder's cultivar or a variety. Every cultivar belongs to exactly one lot.
_Avoid_: Genotype, clone, selection, breed, crop

**Breeder's cultivar**:
A cultivar that came out of the breeding programme as a seedling of one of its own lots.
_Avoid_: Seedling, candidate

**Variety**:
An established cultivar that was not bred in BreedersDB, for example a commercial apple variety used as a parent. Its crossing and lot exist only to hold it and are not real breeding work.
_Avoid_: Breeder's cultivar (when meaning an established one)

**Plant group**:
The plants of one cultivar that are kept and managed together, typically per stage and location.
_UI_: Group
_Avoid_: Tree group

**Plant**:
One physical tree of a plant group, identified by the label attached to it.
_Avoid_: Tree, individual

**Eliminated**:
A plant that has been removed from the field. It stays in BreedersDB for its history but takes no new attributions. Only the app applies this: the database accepts them, for example to add old data. Its label ID is prefixed with `#` so the label can be reused. Only plants are eliminated.
_Avoid_: Deleted, dead, disabled (for a plant)

**Disabled**:
An orchard, plant row, plant group, attribute, attribution form or enum option that is kept for its history but can no longer be chosen for new data. Only the app applies this: the database accepts new data that refers to a disabled record.
_Avoid_: Archived, inactive, eliminated (for anything but a plant)

**Rootstock**:
The root part of a grafted plant, named by its rootstock type, such as "M9".
_Avoid_: Stock, base

**Grafting**:
The grafting method by which a plant was joined to its rootstock, such as chip budding.
_Avoid_: Graft type, propagation

## Naming

**Full name**:
The structured name of a lot, cultivar or plant group, built from its parent's name and its own name segment, joined by a dot (for example `ABxCD.24A.012.nursery`).
_UI_: Breeding name
_Avoid_: Code name

**Name segment**:
The part of a full name that the entity itself adds to its parent's name.
_Avoid_: Suffix, number

**Display name**:
The name shown for a lot, cultivar or plant group: its full name, unless a different name overrides it (for a cultivar, usually its common name).
_Avoid_: Alias, nickname

**Acronym**:
A short, unique abbreviation of a cultivar, used to build the names of crossings it is a parent of.
_Avoid_: Abbreviation, short name

## Location

**Orchard**:
A site where lots are planted and plant rows are laid out.
_Avoid_: Field, farm, site

**Plant row**:
A row of plants within one orchard. A plant's position in it is given by its number in the row.
_UI_: Row
_Avoid_: Line

## Crossing work

**Mother plant**:
One plant used as the mother in a crossing, together with the record of that pollination: when it was pollinated, how many flowers, fruits and seeds it gave. Its plant must be of the crossing's mother cultivar.
_Avoid_: Female parent, pollination

**Pollen**:
A harvested batch of pollen from one cultivar, used to pollinate mother plants. The pollen of a mother plant must be of its crossing's father cultivar, so a mother plant can only have pollen if the father cultivar is known.
_Avoid_: Pollen batch, father

**Pedigree**:
The ancestors of a cultivar, traced through the mother and father cultivars of its crossing, then of their crossings, and so on. An ancestor whose crossing has no parent set ends its line as unknown.
_Avoid_: Family tree, lineage, ancestry

## Attributing

**Attributed entity**:
The plant, plant group, cultivar or lot that an attribution is recorded against. Each attribution belongs to exactly one.
_UI_: Attributed object
_Avoid_: Target

**Attribute**:
A definition of something that can be recorded about an attributed entity, such as "Fruit size" or "Lab report". It has an attribute type, a data type and a cardinality.
_Avoid_: Property, trait, field

**Attribute type**:
The kind of information an attribute records: an **observation** (something seen or measured), a **treatment** (something done to the entity), a **sample** (material taken from it) or **other**.
_Avoid_: Category

**Rating**:
An attribute data type whose value is a whole number on a scale within 0 to 9. A legend may explain what each step means.
_Avoid_: Score, grade

**Enum option**:
One of the predefined choices of an attribute with the enum data type.
_UI_: Option (of a selection)
_Avoid_: Choice, list value

**Attribution form**:
An ordered set of attributes that are recorded together, such as a form for a harvest assessment.
_Avoid_: Template, questionnaire, survey

**Required field**:
An attribute that an attribution form marks as required. The user is warned if they leave it empty, but can still save the attribution. This is a setting of the attribution form, not the validation that blocks saving in other forms.
_Avoid_: Mandatory field

**Attribution**:
One recording session for one attributed entity at one date by one author, made with one attribution form. It groups the attribution values entered together.
_Avoid_: Assessment, submission

**Author**:
The person who collected the data of an attribution. It is not necessarily the user who entered it.
_Avoid_: User, creator, rater

**Attribution value**:
The single datum recorded for one attribute within an attribution.
_Avoid_: Measurement, entry

**Not attributable**:
An attribution value that records that the attribute could not be recorded for the attributed entity, for example because the plant had no fruit. It holds no value of the attribute's data type, counts as a recorded value, and its reason, if given, is its text note.
_UI_: NA, Not assessable
_Avoid_: Missing, empty, N/A, null, not applicable

**Exceptional attribution**:
An attribution value for an attribute that is not part of the attribution form, added during that one attribution.
_Avoid_: Extra field, ad-hoc attribute

**Note**:
Optional extra information attached to an attribution value, either a text note or a photo note. A note is never the value itself.

**Photo**:
An image that is the value of an attribute with the photo data type.
_Avoid_: Picture, image (when meaning the value)

**Photo note**:
A photo attached as a note to an attribution value of any attribute that is not itself a photo attribute.

**Attachment**:
A file of any kind that is the value of an attribute with the attachment data type. Its original filename is not part of the domain.
_Avoid_: Document, file upload

## Cardinality

**Cardinality**:
How many attribution values of one attribute an attributed entity may have: repeatable or unique.
_UI_: Repetition

**Repeatable**:
An attributed entity may have any number of values of the attribute. This is the default.

**Unique**:
An attributed entity may have at most one value of the attribute. Values on other entities in the breeding hierarchy (e.g. the plant's cultivar) do not count.
_UI_: Once only
_Avoid_: Single, one-time

**Collision**:
An attempt to record a value of a unique attribute for an attributed entity that already has one.
_Avoid_: Conflict, duplicate

**Collision behavior**:
What happens on a collision: **block** (the new value is rejected) or **replace** (the existing value, including its notes, is removed and the new one kept, regardless of either's date).

## Analyzing

**Analysis**:
A table of entities of one kind (plants, plant groups, cultivars or lots) with chosen columns, defined by a base filter and an attribution filter. It can be saved under a name. The cells of a plant group also show the attribution values of its plants, and those of a cultivar also the attribution values of its plant groups and plants. The lots of varieties are never included.
_Avoid_: Analyze filter, report, query, saved search

**Base filter**:
The filter rules that select which entities are rows of an analysis. An entity can be a row even if it has no attributions.
_Avoid_: Entity filter

**Attribution filter**:
The filter rules that select which attribution values fill the cells of an analysis, for example by author or date. It never removes a row.
_Avoid_: Value filter

**Filter rule**:
One condition of a base filter or an attribution filter, made of a column, an operator and, for most operators, a value to compare with. Filter rules are combined with "and" or "or".
_UI_: Criterion
_Avoid_: Condition

## Labels

**Label ID**:
The code printed on a label, as text and as a QR code, that identifies exactly one plant, plant group, lot, cultivar, crossing, mother plant, pollen or plant row. A plant's label ID is taken from the physical label attached to it. All other label IDs are assigned by BreedersDB and never change. Each kind of entity has its own letter prefix: G (plant group), L (lot), C (cultivar), X (crossing), M (mother plant), P (pollen), R (plant row).
_Avoid_: Barcode, QR ID, tag number

## Demo

**Demo data**:
Realistic, breeder-approved breeding material and attributions that are loaded into an empty BreedersDB for the demo instance and for the app's documentation. It is not real breeding data.
_Avoid_: Seeds, seed data (a seed is plant material), sample data (a sample is an attribute type)
