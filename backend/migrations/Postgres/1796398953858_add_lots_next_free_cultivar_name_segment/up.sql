-- The first of 001…999 that no cultivar of this lot uses as name segment, or null if all are taken. The cultivar with
-- exclude_cultivar_id does not count, so a cultivar being edited can keep its own segment.
create function lots_next_free_cultivar_name_segment(lots_row lots, exclude_cultivar_id int default null)
    returns text as
$$
select segment
from generate_series(1, 999) as n
         cross join lateral lpad(n::text, 3, '0') as segment
where not exists (select 1
                  from cultivars
                  where cultivars.lot_id = lots_row.id
                    and cultivars.name_segment = segment::citext
                    and cultivars.id is distinct from lots_next_free_cultivar_name_segment.exclude_cultivar_id)
order by n
limit 1;
$$ language sql stable;
