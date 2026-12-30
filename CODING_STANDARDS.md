# Coding standards

Hard rules for code review. Cite the rule when reporting a breach.

## Rule of three

Extract the third copy of the same logic into one shared unit used by every copy, including copies outside the diff. Extract knowledge that must always match, such as a constant or a format rule, at the second copy.

In tests, extract only the mechanics: creating records, sending requests, cleaning up. Repeat inputs and expected values, so that each test reads on its own.

## Comments say why

A comment explains a reason the code cannot show: a constraint, a gotcha, a choice against the obvious alternative. Flag comments that restate the name, signature or code they sit on.

Describe the current state; the history belongs in the commit message. Describe only the service the file is in: a comment about another service drifts from it.

Flag breaches in new code even if older files, such as earlier migrations, contain them. Delete a comment that breaks this rule unless a reason remains.

## One migration per feature

A feature branch adds at most one migration per database. When a later commit on the branch changes the schema again, change that migration instead of adding a new one.
