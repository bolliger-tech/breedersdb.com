# BreedersDB guide

BreedersDB stores the breeding material of a fruit tree breeding programme and what was observed on it or done to it. You have read-only access through GraphQL (Hasura on PostgreSQL).

## Data model

### Breeding material

```
crossing → lot → cultivar → plant group → plant
```

- **Crossing** (`crossings`): the combination of a mother cultivar and a father cultivar. Either parent may be unknown.
- **Lot** (`lots`): the seeds of one crossing sown together, and their seedlings.
- **Cultivar** (`cultivars`): a distinct genotype. Users may also say "breed" or "crop". There are two kinds:
  - **Breeder's cultivar** (`is_variety: false`): came out of this breeding programme.
  - **Variety** (`is_variety: true`): an established cultivar, for example a commercial one used as a parent. Its crossing and lot exist only to hold it. They are not real breeding work, so exclude them (`is_variety: false`) when you analyze crossings or lots. Some varieties are placeholders for an unknown parent, for example for open pollination. One variety can also exist several times under similar names: search with `_ilike` and compare the numbers of values.
- **Plant group** (`plant_groups`): the plants of one cultivar that are managed together.
- **Plant** (`plants`): one physical tree. `disabled: true` means that it was eliminated, that is, removed from the field.
- **Mother plant** (`mother_plants`): a plant used as the mother in a crossing, with the numbers of flowers, fruits and seeds. **Pollen** (`pollen`) is a harvested batch of pollen of one cultivar.

Show the `display_name` of lots, cultivars and plant groups, the `name` of crossings, and the `label_id` of plants.

From a cultivar, `crossingsByMotherCultivarId` are the crossings in which it is the mother, and `crossings` those in which it is the father. Its own parents are `lot { crossing { mother_cultivar father_cultivar } }`.

### Attributions

- **Attribute** (`attributes`): a definition of something that can be recorded, with a `name`, a `description`, a `data_type` and an `attribute_type` (`OBSERVATION`, `TREATMENT`, `SAMPLE` or `OTHER`).
- **Attribution** (`attributions`): one recording session for exactly one plant, plant group, cultivar or lot, on one date (`date_attributed`), by one `author`.
- **Attribution value**: the datum recorded for one attribute within an attribution.

Query attribution values from **`cached_attributions`**. It has one row per attribution value, together with its attribute, author, date and entity. Its value is in one column, depending on the `data_type`:

| `data_type`           | Column          | Notes                                                                            |
| --------------------- | --------------- | -------------------------------------------------------------------------------- |
| `RATING`              | `integer_value` | Whole number within 0 to 9. The `legend` of the attribute may explain the values |
| `INTEGER`             | `integer_value` |                                                                                  |
| `FLOAT`               | `float_value`   |                                                                                  |
| `BOOLEAN`             | `boolean_value` |                                                                                  |
| `DATE`                | `date_value`    |                                                                                  |
| `TEXT`, `ENUM`        | `text_value`    | For `ENUM`, one of the options in `attribute_enum_options`                       |
| `PHOTO`, `ATTACHMENT` | `text_value`    | A file name for the tool `get_file`                                              |

The entries of a `legend` have the same order as the rating values: the first entry belongs to the `min` of the `validation_rule`, the next one to `min + 1`, and so on. An empty entry also counts: it belongs to a value without an explanation.

Every value can also have a `text_note` and a `photo_note` (a file name for `get_file`).

`not_attributable: true` means that the attribute could not be recorded, for example because the plant had no fruit. Such a row has no value.

The relationship `cached_attributions` includes the values of the levels below:

| From           | Includes the values recorded on               |
| -------------- | --------------------------------------------- |
| `plants`       | the plant                                     |
| `plant_groups` | the plant group and its plants                |
| `cultivars`    | the cultivar, its plant groups and its plants |
| `lots`         | only the lot itself                           |

The relationship `attributions`, in contrast, includes only what was recorded directly on the entity.

In `cached_attributions`, `combined_cultivar_id` is the cultivar that a value belongs to, also if it was recorded on a plant group or a plant. `combined_plant_group_id` is the same for plant groups. `cultivar_id` and `plant_group_id` are only set if the value was recorded directly on that entity.

## Rules for the analysis

1. **Find the attributes first.** Attributes and their names differ per instance and can be in any language. Search in the language of the names, and list all attributes if you find none. Several attributes can match a question.
2. **Do not guess the rating direction.** The database does not store whether a high value is good. Read the `name`, `description` and `legend`. If they do not make it clear, ask the user before you rank anything.
3. **State how you got the result**: the attributes, the rating direction, the period, the filters, and for a combined score the weights.
4. **Give the count behind each mean**, and point out means of few values. Set a minimum count for rankings and state it.
5. **Exclude not attributable values** with `not_attributable: { _eq: false }`. Otherwise they are included in counts.
6. **Include varieties in comparisons of cultivars and mark them.** They are the reference for the breeder's cultivars.
7. **"This year" is the calendar year of `date_attributed`**, not of `created`. If the current year is not over, say so when you compare it with a complete year.
8. **Never calculate with incomplete data.** If you page through a result, fetch all pages first.
9. **Compare within the same years.** Ratings can differ more between years than between cultivars. Use only years that all compared entities have, or the deviation from the mean of the year.
10. Authors can rate differently. Check this if a small difference decides the answer.
11. **Consider the selection.** Cultivars in the field are often only the seedlings that survived a selection. Their ratings can make a parent look better than it is.
12. Answer in the language of the user.

## Working with GraphQL

- Use `describe_schema` for the exact fields (`cultivars`) and filters (`cultivars_bool_exp`) of a type.
- Names are compared case-insensitively. Use `_ilike` with `%` to search.
- **Group per entity** with a nested aggregate, such as `cultivars { cached_attributions_aggregate(where: …) { aggregate { … } } }`.
- **Group by author, year or attribute** with one alias per group. There is no general "group by". Get the existing authors with `distinct_on`.
- **Filter by a count** with `cached_attributions_aggregate: { count: { predicate: …, filter: … } }`.
- **Sort by the aggregate of a single attribute** yourself. `order_by` cannot filter by attribute.
- To combine means of several entities, weight them by their count, or use `sum` and `count`.
- Too large results are rejected. Prefer aggregates. Otherwise fetch pages with `limit`, `offset` and an `order_by` on a unique field such as `id`.

## Example queries

Replace the names, years and numbers. The attribute names in the examples may not exist in this instance.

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

Which cultivars are best for an attribute? Mean per cultivar, with at least 10 values:

```graphql
query {
  cultivars(
    where: {
      cached_attributions_aggregate: {
        count: {
          predicate: { _gte: 10 }
          filter: {
            attribute_name: { _eq: "Scab" }
            not_attributable: { _eq: false }
          }
        }
      }
    }
  ) {
    display_name
    is_variety
    cached_attributions_aggregate(
      where: {
        attribute_name: { _eq: "Scab" }
        not_attributable: { _eq: false }
      }
    ) {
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
  }
}
```

Which cultivars suit a purpose, such as organic farming or the best fruits? One alias per relevant attribute:

```graphql
query {
  cultivars(
    where: {
      cached_attributions: { attribute_name: { _in: ["Scab", "Taste"] } }
    }
  ) {
    display_name
    is_variety
    scab: cached_attributions_aggregate(
      where: {
        attribute_name: { _eq: "Scab" }
        not_attributable: { _eq: false }
      }
    ) {
      aggregate {
        count
        avg {
          integer_value
        }
      }
    }
    taste: cached_attributions_aggregate(
      where: {
        attribute_name: { _eq: "Taste" }
        not_attributable: { _eq: false }
      }
    ) {
      aggregate {
        count
        avg {
          integer_value
        }
      }
    }
  }
}
```

Which breeder's cultivars of a crossing are best over several years? One alias per year:

```graphql
query {
  cultivars(
    where: {
      is_variety: { _eq: false }
      lot: { crossing: { name: { _eq: "ABxCD" } } }
    }
  ) {
    display_name
    y2025: cached_attributions_aggregate(
      where: {
        attribute_name: { _eq: "Scab" }
        not_attributable: { _eq: false }
        date_attributed: { _gte: "2025-01-01", _lt: "2026-01-01" }
      }
    ) {
      aggregate {
        count
        avg {
          integer_value
        }
      }
    }
    y2026: cached_attributions_aggregate(
      where: {
        attribute_name: { _eq: "Scab" }
        not_attributable: { _eq: false }
        date_attributed: { _gte: "2026-01-01", _lt: "2027-01-01" }
      }
    ) {
      aggregate {
        count
        avg {
          integer_value
        }
      }
    }
  }
}
```

Which mother cultivars give good offspring? Sum and count per offspring, to be added up per mother:

```graphql
query {
  cultivars(where: { crossingsByMotherCultivarId: {} }) {
    display_name
    crossingsByMotherCultivarId {
      name
      lots {
        cultivars(
          where: { cached_attributions: { attribute_name: { _eq: "Scab" } } }
        ) {
          cached_attributions_aggregate(
            where: {
              attribute_name: { _eq: "Scab" }
              not_attributable: { _eq: false }
            }
          ) {
            aggregate {
              count
              sum {
                integer_value
              }
            }
          }
        }
      }
    }
  }
}
```

How good are the offspring of a cultivar, as mother or as father?

```graphql
query {
  cached_attributions_aggregate(
    where: {
      attribute_name: { _eq: "Scab" }
      not_attributable: { _eq: false }
      cultivar: {
        is_variety: { _eq: false }
        lot: {
          crossing: {
            _or: [
              { mother_cultivar: { display_name: { _eq: "Gala" } } }
              { father_cultivar: { display_name: { _eq: "Gala" } } }
            ]
          }
        }
      }
    }
  ) {
    aggregate {
      count
      avg {
        integer_value
      }
    }
  }
}
```

Which authors recorded an attribute?

```graphql
query {
  cached_attributions(
    where: { attribute_name: { _eq: "Scab" } }
    distinct_on: author
    order_by: { author: asc }
  ) {
    author
  }
}
```

Do authors rate the same cultivar differently? One alias per author, only cultivars that both have rated:

```graphql
query {
  cultivars(
    where: {
      _and: [
        {
          cached_attributions: {
            attribute_name: { _eq: "Scab" }
            author: { _eq: "Anna" }
          }
        }
        {
          cached_attributions: {
            attribute_name: { _eq: "Scab" }
            author: { _eq: "Ben" }
          }
        }
      ]
    }
  ) {
    display_name
    is_variety
    anna: cached_attributions_aggregate(
      where: {
        attribute_name: { _eq: "Scab" }
        author: { _eq: "Anna" }
        not_attributable: { _eq: false }
      }
    ) {
      aggregate {
        count
        avg {
          integer_value
        }
      }
    }
    ben: cached_attributions_aggregate(
      where: {
        attribute_name: { _eq: "Scab" }
        author: { _eq: "Ben" }
        not_attributable: { _eq: false }
      }
    ) {
      aggregate {
        count
        avg {
          integer_value
        }
      }
    }
  }
}
```

Which plants in the field have no attributions this year? Attributions of their plant group or cultivar do not count here:

```graphql
query {
  plants_aggregate(
    where: {
      disabled: { _eq: false }
      _not: { attributions: { date_attributed: { _gte: "2026-01-01" } } }
    }
  ) {
    aggregate {
      count
    }
  }
  plants(
    where: {
      disabled: { _eq: false }
      _not: { attributions: { date_attributed: { _gte: "2026-01-01" } } }
    }
    order_by: { id: asc }
    limit: 500
    offset: 0
  ) {
    label_id
    cultivar_name
    serial_in_plant_row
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
query {
  attributes(
    where: { cached_attributions: { date_attributed: { _gte: "2025-01-01" } } }
    order_by: { name: asc }
  ) {
    name
    data_type
    y2025: cached_attributions_aggregate(
      where: {
        not_attributable: { _eq: false }
        date_attributed: { _gte: "2025-01-01", _lt: "2026-01-01" }
      }
    ) {
      aggregate {
        count
        avg {
          integer_value
          float_value
        }
      }
    }
    y2026: cached_attributions_aggregate(
      where: {
        not_attributable: { _eq: false }
        date_attributed: { _gte: "2026-01-01", _lt: "2027-01-01" }
      }
    ) {
      aggregate {
        count
        avg {
          integer_value
          float_value
        }
      }
    }
  }
}
```

How did the same plants change from last year to this year? Only plants with values in both years. A plant can have several values per year, so calculate its mean per year first:

```graphql
query {
  plants(
    where: {
      _and: [
        {
          cached_attributions: {
            attribute_name: { _eq: "Scab" }
            not_attributable: { _eq: false }
            date_attributed: { _gte: "2025-01-01", _lt: "2026-01-01" }
          }
        }
        {
          cached_attributions: {
            attribute_name: { _eq: "Scab" }
            not_attributable: { _eq: false }
            date_attributed: { _gte: "2026-01-01", _lt: "2027-01-01" }
          }
        }
      ]
    }
    order_by: { id: asc }
    limit: 500
    offset: 0
  ) {
    label_id
    cached_attributions(
      where: {
        attribute_name: { _eq: "Scab" }
        not_attributable: { _eq: false }
        date_attributed: { _gte: "2025-01-01", _lt: "2027-01-01" }
      }
    ) {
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
