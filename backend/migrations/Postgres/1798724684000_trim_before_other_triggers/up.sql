------------------------------------------------------------------------------------------------------------------------
-- Trim values before any other trigger reads them (#518)
--
-- Before triggers of a table run in alphabetical order. The underscore sorts before all lowercase letters. Only the
-- tables where another before trigger reads or changes a trimmed column need this order.
------------------------------------------------------------------------------------------------------------------------

alter trigger trim_crossings on crossings rename to _trim_crossings;
alter trigger trim_lots on lots rename to _trim_lots;
alter trigger trim_cultivars on cultivars rename to _trim_cultivars;
alter trigger trim_plant_groups on plant_groups rename to _trim_plant_groups;
alter trigger trim_plants on plants rename to _trim_plants;
alter trigger trim_attribution_values on attribution_values rename to _trim_attribution_values;
