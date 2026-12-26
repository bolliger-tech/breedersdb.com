# BreedersDB guide

BreedersDB stores the breeding material of a fruit tree breeding programme and what was observed on it or done to it. You read it through GraphQL (Hasura on PostgreSQL).

## Data model

### Breeding material

```
crossing → lot → cultivar → plant group → plant
```

- **Crossing** (`crossings`): the combination of a mother cultivar and a father cultivar. Either parent may be unknown.
- **Lot** (`lots`): the seeds of one crossing sown together, and their seedlings.
- **Cultivar** (`cultivars`): a distinct genotype. Users may also say "breed" or "crop".
  - **Breeder's cultivar** (`is_variety: false`): came out of this breeding programme.
  - **Variety** (`is_variety: true`): an established cultivar, for example a commercial one used as a parent.
    - Its crossing and lot exist only to hold it. Exclude them with `is_variety: false` when you analyze crossings or lots.
    - It can be a placeholder for an unknown parent, for example for open pollination.
    - It can exist several times under similar names. Search with `_ilike` and compare the numbers of values.
- **Plant group** (`plant_groups`): the plants of one cultivar that are managed together.
- **Plant** (`plants`): one physical tree. `disabled: true` means that it was eliminated, that is, removed from the field.
- **Mother plant** (`mother_plants`): a plant used as the mother in a crossing, with the numbers of flowers, fruits and seeds. **Pollen** (`pollen`) is a harvested batch of pollen of one cultivar.

Show the `display_name` of lots, cultivars and plant groups, the `name` of crossings, and the `label_id` of plants.

From a cultivar, `crossingsByMotherCultivarId` are the crossings in which it is the mother, and `crossings` those in which it is the father. Its own parents are `lot { crossing { mother_cultivar father_cultivar } }`.

### Attributions

- **Attribute** (`attributes`): a definition of something that can be recorded. Its `attribute_type` is `OBSERVATION`, `TREATMENT`, `SAMPLE` or `OTHER`.
- **Attribution** (`attributions`): one recording session for exactly one plant, plant group, cultivar or lot, on one date (`date_attributed`), by one `author`.
- **Attribution value**: the datum recorded for one attribute within an attribution.

Query attribution values from **`cached_attributions`**. It has one row per value, together with its attribute, author, date and entity. The `data_type` decides which column holds the value:

| `data_type`           | Column          | Notes                                                      |
| --------------------- | --------------- | ---------------------------------------------------------- |
| `RATING`              | `integer_value` | Whole number within 0 to 9                                 |
| `INTEGER`             | `integer_value` |                                                            |
| `FLOAT`               | `float_value`   |                                                            |
| `BOOLEAN`             | `boolean_value` |                                                            |
| `DATE`                | `date_value`    |                                                            |
| `TEXT`, `ENUM`        | `text_value`    | For `ENUM`, one of the options in `attribute_enum_options` |
| `PHOTO`, `ATTACHMENT` | `text_value`    | A file name for the tool `get_file`                        |

- **`legend`** of an attribute explains its rating values, in the same order: the first entry belongs to the `min` of the `validation_rule`, the next one to `min + 1`, and so on. Count empty entries too: they belong to values without an explanation.
- **`text_note`** and **`photo_note`** (a file name for `get_file`) can exist on every value.
- **`not_attributable: true`** means that the attribute could not be recorded, for example because the plant had no fruit. Such a row has no value, but it is counted unless you exclude it.

A value belongs to the entity it was recorded on and to the levels above it, up to the cultivar. The relationship `cached_attributions` includes them:

| From           | Includes the values recorded on               |
| -------------- | --------------------------------------------- |
| `plants`       | the plant                                     |
| `plant_groups` | the plant group and its plants                |
| `cultivars`    | the cultivar, its plant groups and its plants |
| `lots`         | only the lot itself                           |

In the rows, `combined_cultivar_id` and `combined_plant_group_id` follow the same logic, and so do the relationships `cultivar` and `plant_group`. In contrast, `cultivar_id`, `plant_group_id` and the relationship `attributions` cover only what was recorded directly on the entity.

## Rules for the analysis

Before you query values:

1. **Find the attributes.** Their names differ per instance and can be in any language. Search in the language of the names, and list the names of all attributes if you find none. Several attributes can match a question.
2. **Establish the rating direction** from the `name`, `description` and `legend`. The database does not store whether a high value is good. If it stays unclear, ask the user before you rank anything.

When you calculate:

3. **Exclude not attributable values** with `not_attributable: { _eq: false }`.
4. **Set a minimum count** for rankings.
5. **Compare within the same years.** Ratings can differ more between years than between cultivars. Use only years that all compared entities have, or the deviation from the mean of the year.
6. **"This year" is the calendar year of `date_attributed`**, not of `created`.
7. **Check the authors** if a small difference decides the answer. They can rate differently.
8. **Fetch all pages** before you calculate from a paged result.
9. **Include varieties in comparisons of cultivars and mark them.** They are the reference for the breeder's cultivars.
10. **Consider the selection.** Cultivars in the field are often only the seedlings that survived a selection, so their ratings can make a parent look better than it is.

When you answer, in the language of the user, state:

- the attributes, the rating direction, the period, the filters and the minimum count, and the weights of a combined score
- the count behind each mean, and which means rest on few values
- that the current year is incomplete, if you compare it with a complete one

## Working with GraphQL

- Get the exact fields (`cultivars`) and filters (`cultivars_bool_exp`) of a type from `describe_schema`.
- Names are compared case-insensitively. Use `_ilike` with `%` to search.
- There is no general "group by". **Per entity**, use a nested aggregate. **Per author, year or attribute**, use one alias per group. Get the existing authors with `cached_attributions(distinct_on: author, order_by: { author: asc }) { author }`.
- `order_by` cannot sort by the aggregate of a single attribute. Sort the result yourself.
- To combine means of several entities, weight them by their count, or use `sum` and `count`.
- Too large results are rejected. Prefer aggregates. Otherwise fetch pages with `limit`, `offset` and an `order_by` on a unique field such as `id`.

## Example queries

Replace the names, years and numbers: the attributes may not exist in this instance. A variable holds the filter that a query repeats, and a fragment holds the statistics.

Find the attributes for a topic, and how often they were used:

```graphql
query {
  attributes(where: { name: { _ilike: "%scab%" } }, order_by: { name: asc }) {
    name
    description
    data_type
    legend
    validation_rule
    disabled
    cached_attributions_aggregate(where: { not_attributable: { _eq: false } }) {
      aggregate {
        count
        min {
          date_attributed
        }
        max {
          date_attributed
        }
      }
    }
  }
}
```

Which cultivars are best for one or several attributes, such as for organic farming or the best fruits? At least 10 values for each attribute:

```graphql
query (
  $scab: cached_attributions_bool_exp = {
    attribute_name: { _eq: "Scab" }
    not_attributable: { _eq: false }
  }
  $taste: cached_attributions_bool_exp = {
    attribute_name: { _eq: "Taste" }
    not_attributable: { _eq: false }
  }
) {
  cultivars(
    where: {
      _and: [
        {
          cached_attributions_aggregate: {
            count: { predicate: { _gte: 10 }, filter: $scab }
          }
        }
        {
          cached_attributions_aggregate: {
            count: { predicate: { _gte: 10 }, filter: $taste }
          }
        }
      ]
    }
  ) {
    display_name
    is_variety
    scab: cached_attributions_aggregate(where: $scab) {
      ...stats
    }
    taste: cached_attributions_aggregate(where: $taste) {
      ...stats
    }
  }
}
fragment stats on cached_attributions_aggregate {
  aggregate {
    count
    avg {
      integer_value
    }
    stddev_samp {
      integer_value
    }
  }
}
```

Which breeder's cultivars of a crossing are best over several years?

```graphql
query (
  $scab: cached_attributions_bool_exp = {
    attribute_name: { _eq: "Scab" }
    not_attributable: { _eq: false }
  }
) {
  cultivars(
    where: {
      is_variety: { _eq: false }
      lot: { crossing: { name: { _eq: "ABxCD" } } }
    }
  ) {
    display_name
    y2025: cached_attributions_aggregate(
      where: {
        _and: [
          $scab
          { date_attributed: { _gte: "2025-01-01", _lt: "2026-01-01" } }
        ]
      }
    ) {
      ...stats
    }
    y2026: cached_attributions_aggregate(
      where: {
        _and: [
          $scab
          { date_attributed: { _gte: "2026-01-01", _lt: "2027-01-01" } }
        ]
      }
    ) {
      ...stats
    }
  }
}
fragment stats on cached_attributions_aggregate {
  aggregate {
    count
    avg {
      integer_value
    }
  }
}
```

Which parents, as mother or as father, give good offspring? First list the parents that have offspring with values:

```graphql
query (
  $rated: crossings_bool_exp = {
    lots: {
      cultivars: {
        is_variety: { _eq: false }
        cached_attributions: {
          attribute_name: { _eq: "Scab" }
          not_attributable: { _eq: false }
        }
      }
    }
  }
) {
  cultivars(
    where: {
      _or: [{ crossingsByMotherCultivarId: $rated }, { crossings: $rated }]
    }
    order_by: { id: asc }
  ) {
    id
    display_name
    is_variety
  }
}
```

Then calculate the statistics of their offspring, with one alias per parent:

```graphql
query (
  $scab: cached_attributions_bool_exp = {
    attribute_name: { _eq: "Scab" }
    not_attributable: { _eq: false }
    cultivar: { is_variety: { _eq: false } }
  }
) {
  p1: cached_attributions_aggregate(
    where: {
      _and: [
        $scab
        {
          cultivar: {
            lot: {
              crossing: {
                _or: [
                  { mother_cultivar_id: { _eq: 1 } }
                  { father_cultivar_id: { _eq: 1 } }
                ]
              }
            }
          }
        }
      ]
    }
  ) {
    ...stats
  }
  p2: cached_attributions_aggregate(
    where: {
      _and: [
        $scab
        {
          cultivar: {
            lot: {
              crossing: {
                _or: [
                  { mother_cultivar_id: { _eq: 2 } }
                  { father_cultivar_id: { _eq: 2 } }
                ]
              }
            }
          }
        }
      ]
    }
  ) {
    ...stats
  }
}
fragment stats on cached_attributions_aggregate {
  aggregate {
    count
    avg {
      integer_value
    }
  }
}
```

Do authors rate the same cultivar differently? Only cultivars that both have rated:

```graphql
query (
  $anna: cached_attributions_bool_exp = {
    attribute_name: { _eq: "Scab" }
    not_attributable: { _eq: false }
    author: { _eq: "Anna" }
  }
  $ben: cached_attributions_bool_exp = {
    attribute_name: { _eq: "Scab" }
    not_attributable: { _eq: false }
    author: { _eq: "Ben" }
  }
) {
  cultivars(
    where: {
      _and: [{ cached_attributions: $anna }, { cached_attributions: $ben }]
    }
  ) {
    display_name
    is_variety
    anna: cached_attributions_aggregate(where: $anna) {
      ...stats
    }
    ben: cached_attributions_aggregate(where: $ben) {
      ...stats
    }
  }
}
fragment stats on cached_attributions_aggregate {
  aggregate {
    count
    avg {
      integer_value
    }
  }
}
```

Which plants in the field have no attributions this year? Attributions of their plant group or cultivar do not count here:

```graphql
query (
  $missing: plants_bool_exp = {
    disabled: { _eq: false }
    _not: { attributions: { date_attributed: { _gte: "2026-01-01" } } }
  }
) {
  plants_aggregate(where: $missing) {
    aggregate {
      count
    }
  }
  plants(where: $missing, order_by: { id: asc }, limit: 500, offset: 0) {
    label_id
    cultivar_name
    distance_plant_row_start
    plant_row {
      name
      orchard {
        name
      }
    }
  }
}
```

How do the attributions of this year compare with last year?

```graphql
query (
  $y2025: cached_attributions_bool_exp = {
    not_attributable: { _eq: false }
    date_attributed: { _gte: "2025-01-01", _lt: "2026-01-01" }
  }
  $y2026: cached_attributions_bool_exp = {
    not_attributable: { _eq: false }
    date_attributed: { _gte: "2026-01-01", _lt: "2027-01-01" }
  }
) {
  attributes(
    where: {
      _or: [{ cached_attributions: $y2025 }, { cached_attributions: $y2026 }]
    }
    order_by: { name: asc }
  ) {
    name
    data_type
    y2025: cached_attributions_aggregate(where: $y2025) {
      ...stats
    }
    y2026: cached_attributions_aggregate(where: $y2026) {
      ...stats
    }
  }
}
fragment stats on cached_attributions_aggregate {
  aggregate {
    count
    avg {
      integer_value
      float_value
    }
  }
}
```

How did the same plants change from last year to this year? A plant can have several values per year, so calculate its mean per year first:

```graphql
query (
  $y2025: cached_attributions_bool_exp = {
    attribute_name: { _eq: "Scab" }
    not_attributable: { _eq: false }
    date_attributed: { _gte: "2025-01-01", _lt: "2026-01-01" }
  }
  $y2026: cached_attributions_bool_exp = {
    attribute_name: { _eq: "Scab" }
    not_attributable: { _eq: false }
    date_attributed: { _gte: "2026-01-01", _lt: "2027-01-01" }
  }
) {
  plants(
    where: {
      _and: [{ cached_attributions: $y2025 }, { cached_attributions: $y2026 }]
    }
    order_by: { id: asc }
    limit: 500
    offset: 0
  ) {
    label_id
    cached_attributions(where: { _or: [$y2025, $y2026] }) {
      date_attributed
      author
      integer_value
    }
  }
}
```

Which photos exist of a cultivar? Pass `text_value` or `photo_note` to `get_file`:

```graphql
query {
  cached_attributions(
    where: {
      cultivar: { display_name: { _eq: "Gala" } }
      _or: [
        { data_type: { _eq: PHOTO }, not_attributable: { _eq: false } }
        { photo_note: { _is_null: false } }
      ]
    }
    order_by: { date_attributed: desc }
    limit: 20
  ) {
    attribute_name
    data_type
    date_attributed
    text_value
    photo_note
  }
}
```
