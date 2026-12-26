import { graphql, type FragmentOf } from 'src/graphql';

export type AnalysisFragment = FragmentOf<typeof analysisFragment>;

export const analysisFragment = graphql(`
  fragment analysisFragment on analyses @_unmask {
    id
    name
    note
    base_table
    base_filter
    attribution_filter
    visible_columns
    created
    modified
  }
`);
