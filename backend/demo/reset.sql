------------------------------------------------------------------------------------------------------------------------
-- Empties a database for the demo data (see GLOSSARY.md). Used by load.sh, which runs it in the same transaction as
-- the demo data.
--
-- Truncates every table in the public schema except the keep list below. New tables are thus emptied automatically.
-- Only add a table to the keep list if it must survive a reset: users and their tokens (invited users of the deployed
-- demo), lookup tables the migrations fill, and PostGIS's spatial_ref_sys.
------------------------------------------------------------------------------------------------------------------------

do
$$
    declare
        _tables text;
    begin
        select string_agg(format('public.%I', tablename), ', ')
        into _tables
        from pg_tables
        where schemaname = 'public'
          and tablename not in (
                                'users',
                                'user_tokens',
                                'attribute_data_types',
                                'attribute_types',
                                'attribute_cardinalities',
                                'analyze_filter_base_tables',
                                'spatial_ref_sys'
            );

        -- no cascade: if a kept table referenced an emptied one, fail instead of silently emptying it too
        execute 'truncate ' || _tables || ' restart identity';
    end
$$;
