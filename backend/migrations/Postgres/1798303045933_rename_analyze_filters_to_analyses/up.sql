------------------------------------------------------------------------------------------------------------------------
-- An analysis is more than a filter: it also has the kind of entity, the visible columns, a name and a note (see
-- GLOSSARY.md). Postgres does not rename the sequence, indexes, constraints and triggers together with the table.
------------------------------------------------------------------------------------------------------------------------

alter table analyze_filter_base_tables rename to analysis_base_tables;
alter table analysis_base_tables
    rename constraint analyze_filter_base_tables_pkey to analysis_base_tables_pkey;

alter table analyze_filters rename to analyses;
alter sequence analyze_filters_id_seq rename to analyses_id_seq;

alter table analyses rename constraint analyze_filters_pkey to analyses_pkey;
alter table analyses rename constraint analyze_filters_base_table_fkey to analyses_base_table_fkey;
alter table analyses rename constraint analyze_filters_name_check to analyses_name_check;

alter index analyze_filters_name_base_table_idx rename to analyses_name_base_table_idx;
alter index analyze_filters_name_idx rename to analyses_name_idx;
alter index analyze_filters_base_table_idx rename to analyses_base_table_idx;
alter index analyze_filters_created_idx rename to analyses_created_idx;

alter trigger update_analyze_filters_modified on analyses rename to update_analyses_modified;
alter trigger trim_analyze_filters_name on analyses rename to trim_analyses_name;
