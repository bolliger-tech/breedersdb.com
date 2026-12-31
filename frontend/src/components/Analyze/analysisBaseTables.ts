import type { AnalysisBaseTables } from 'src/graphql';
import { BaseTable } from 'src/components/Analyze/Filter/filterNode';

export const analysisBaseTables: Record<
  Exclude<BaseTable, BaseTable.Attributions>,
  AnalysisBaseTables
> = {
  [BaseTable.Crossings]: 'CROSSINGS',
  [BaseTable.Lots]: 'LOTS',
  [BaseTable.Cultivars]: 'CULTIVARS',
  [BaseTable.PlantGroups]: 'PLANT_GROUPS',
  [BaseTable.Plants]: 'PLANTS',
};
