import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useRoute } from 'vue-router';
import AnalyzeView from './AnalyzeView.vue';
import AnalyzeContainer from './AnalyzeContainer.vue';
import BaseNotFound from 'src/components/Base/BaseNotFound.vue';
import BaseGraphqlError from 'src/components/Base/BaseGraphqlError.vue';
import { BaseTable } from 'src/components/Analyze/Filter/filterNode';
import type { AnalysisBaseTables } from 'src/graphql';
import {
  mountAsync,
  mockQueries,
  urqlFailure,
  urqlResp,
  addQuasarPlugins,
  type MockQuery,
} from 'src/utils/testHelpers';

vi.mock('vue-router');

addQuasarPlugins();

function analysisOf(baseTable: AnalysisBaseTables) {
  return urqlResp({
    analyses_by_pk: {
      id: 999,
      name: 'Query 1',
      note: null,
      base_table: baseTable,
      base_filter: null,
      attribution_filter: null,
      visible_columns: null,
      created: '2024-06-06T11:43:12Z',
      modified: '2024-06-06T11:43:12Z',
    },
  });
}

async function mountView({
  analysisId = 999,
  baseTable,
  analysisResponse,
}: {
  analysisId?: 'new' | number;
  baseTable: BaseTable;
  analysisResponse: MockQuery;
}) {
  const wrapper = await mountAsync(AnalyzeView, {
    urqlMock: {
      executeQuery: mockQueries({
        Analysis: analysisResponse,
        Attributes: urqlResp({ attributes: [] }),
        PlantsFilterResults: urqlResp(),
        PlantGroupsFilterResults: urqlResp(),
      }),
    },
    props: { analysisId, baseTable },
  });
  return {
    showsNotFound: wrapper.findComponent(BaseNotFound).exists(),
    showsAnalysis: wrapper.findComponent(AnalyzeContainer).exists(),
    showsError: wrapper.findComponent(BaseGraphqlError).exists(),
  };
}

describe('AnalyzeView', () => {
  beforeEach(() => {
    vi.mocked(useRoute).mockReturnValue({
      path: '',
      query: {},
    } as ReturnType<typeof useRoute>);
  });

  it('shows not found for an analysis of another entity', async () => {
    expect(
      await mountView({
        baseTable: BaseTable.Plants,
        analysisResponse: analysisOf('LOTS'),
      }),
    ).toEqual({ showsNotFound: true, showsAnalysis: false, showsError: false });
  });

  it.each([
    [BaseTable.Plants, 'PLANTS'],
    [BaseTable.PlantGroups, 'PLANT_GROUPS'],
  ] as const)(
    'opens an analysis of the same entity: %s',
    async (table, dbTable) => {
      expect(
        await mountView({
          baseTable: table,
          analysisResponse: analysisOf(dbTable),
        }),
      ).toEqual({
        showsNotFound: false,
        showsAnalysis: true,
        showsError: false,
      });
    },
  );

  it('opens a new analysis', async () => {
    expect(
      await mountView({
        analysisId: 'new',
        baseTable: BaseTable.Plants,
        analysisResponse: urqlResp(),
      }),
    ).toEqual({ showsNotFound: false, showsAnalysis: true, showsError: false });
  });

  it('shows not found for an unknown id', async () => {
    expect(
      await mountView({
        baseTable: BaseTable.Plants,
        analysisResponse: urqlResp({ analyses_by_pk: null }),
      }),
    ).toEqual({ showsNotFound: true, showsAnalysis: false, showsError: false });
  });

  it('shows an error of the query as an error', async () => {
    expect(
      await mountView({
        baseTable: BaseTable.Plants,
        analysisResponse: urqlFailure(),
      }),
    ).toEqual({ showsNotFound: false, showsAnalysis: false, showsError: true });
  });
});
