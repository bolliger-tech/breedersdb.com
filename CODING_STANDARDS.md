# Coding standards

Hard rules for code review. Cite the rule when reporting a breach.

## Rule of three

Extract the third copy of the same logic into one shared unit used by every copy, including copies outside the diff. Extract knowledge that must always match, such as a constant or a format rule, at the second copy.

## Comments say why

A comment explains a reason the code cannot show: a constraint, a gotcha, a choice against the obvious alternative. Flag comments that restate the name, signature or code they sit on.

## One migration per feature

A feature branch adds at most one migration per database. When a later commit on the branch changes the schema again, change that migration instead of adding a new one.
