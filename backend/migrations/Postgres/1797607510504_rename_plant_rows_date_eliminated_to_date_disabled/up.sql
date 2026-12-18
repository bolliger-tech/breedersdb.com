------------------------------------------------------------------------------------------------------------------------
-- Rename plant_rows.date_eliminated to date_disabled
--
-- Plant rows are disabled, not eliminated: only plants are eliminated (see GLOSSARY.md). plants.date_eliminated stays.
------------------------------------------------------------------------------------------------------------------------

alter table plant_rows
    rename column date_eliminated to date_disabled;

alter index plant_rows_date_eliminated_idx rename to plant_rows_date_disabled_idx;

comment on column plant_rows.disabled is 'Derived from date_disabled.';
