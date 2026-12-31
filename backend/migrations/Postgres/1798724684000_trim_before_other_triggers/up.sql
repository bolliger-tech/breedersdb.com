------------------------------------------------------------------------------------------------------------------------
-- Trim values before any other trigger reads them (#518)
--
-- Before triggers of a table run in alphabetical order. The underscore sorts before all lowercase letters.
------------------------------------------------------------------------------------------------------------------------

alter trigger trim_analyses_name on analyses rename to _trim_analyses_name;
alter trigger trim_attribute_enum_options on attribute_enum_options rename to _trim_attribute_enum_options;
alter trigger trim_attributes on attributes rename to _trim_attributes;
alter trigger trim_attribution_forms on attribution_forms rename to _trim_attribution_forms;
alter trigger trim_attribution_values on attribution_values rename to _trim_attribution_values;
alter trigger trim_attributions on attributions rename to _trim_attributions;
alter trigger trim_crossings on crossings rename to _trim_crossings;
alter trigger trim_cultivars on cultivars rename to _trim_cultivars;
alter trigger trim_graftings on graftings rename to _trim_graftings;
alter trigger trim_logged_actions on logged_actions rename to _trim_logged_actions;
alter trigger trim_lots on lots rename to _trim_lots;
alter trigger trim_mother_plants on mother_plants rename to _trim_mother_plants;
alter trigger trim_orchards on orchards rename to _trim_orchards;
alter trigger trim_plant_groups on plant_groups rename to _trim_plant_groups;
alter trigger trim_plant_rows on plant_rows rename to _trim_plant_rows;
alter trigger trim_plants on plants rename to _trim_plants;
alter trigger trim_pollen on pollen rename to _trim_pollen;
alter trigger trim_rootstocks on rootstocks rename to _trim_rootstocks;
alter trigger trim_user_tokens on user_tokens rename to _trim_user_tokens;
