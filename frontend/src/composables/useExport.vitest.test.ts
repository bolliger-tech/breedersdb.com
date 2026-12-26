import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import { ref, watch } from 'vue';
import { CombinedError, gql } from '@urql/vue';
import { fromValue } from 'wonka';
import { Notify } from 'quasar';
import * as XLSX from 'xlsx';
import { installQuasarPlugin } from '@quasar/quasar-app-extension-testing-unit-vitest';
import type { EntityListTableColum } from 'src/components/Entity/List/types';
import { mountComposable, type MockQuery } from 'src/utils/testHelpers';
import { useExport } from './useExport';

vi.mock('xlsx', async (importOriginal) => ({
  ...(await importOriginal<typeof XLSX>()),
  writeFile: vi.fn(),
}));

installQuasarPlugin({ plugins: { Notify } });

// The name of the file has the local time.
process.env.TZ = 'Europe/Zurich';

type Tree = Record<string, unknown>;

const queryError = new CombinedError({ networkError: new Error('offline') });

const query = gql`
  query Trees($limit: Int!, $offset: Int!, $where: trees_bool_exp) {
    trees(limit: $limit, offset: $offset, where: $where) {
      id
    }
    trees_aggregate(where: $where) {
      aggregate {
        count
      }
    }
  }
`;

function makeColumn(name: string, label: string, field?: unknown) {
  return { name, label, field: field ?? name } as EntityListTableColum;
}

describe('useExport', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-06-30T10:20:30Z') });
    vi.stubEnv('VITE_ORG_ABBREVIATION', 'POC');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  function mountExport(
    trees: Tree[],
    options: Partial<
      Parameters<typeof useExport<Tree, typeof query, object>>[0]
    >,
  ) {
    const requests: Record<string, unknown>[] = [];
    const server: { failingOffset?: number | undefined } = {};
    const executeQuery: MockQuery = ({ variables }) => {
      const { limit, offset } = variables as { limit: number; offset: number };
      requests.push(variables as Record<string, unknown>);
      if (offset === server.failingOffset) {
        return fromValue({ error: queryError });
      }
      return fromValue({
        data: {
          trees: trees.slice(offset, offset + limit),
          trees_aggregate: { aggregate: { count: trees.length } },
        },
      });
    };

    const { result: treeExport } = mountComposable(
      () =>
        useExport<Tree, typeof query, object>({
          entityName: 'trees',
          query,
          variables: {},
          columns: [makeColumn('id', 'ID')],
          visibleColumns: ['id'],
          title: 'Trees',
          ...options,
        }),
      { urqlMock: { executeQuery } },
    );
    // each mount installs Notify again, which removes an earlier spy
    const notify = vi.spyOn(Notify, 'create').mockReturnValue(() => {});
    const progress: number[] = [];
    watch(treeExport.exportProgress, (value) => progress.push(value), {
      flush: 'sync',
    });
    return { ...treeExport, requests, server, notify, progress };
  }

  function makeTrees(count: number) {
    return Array.from({ length: count }, (_, index) => ({ id: index + 1 }));
  }

  it('exports the rows of all pages', async () => {
    const where = { id: { _gt: 0 } };
    const { exportData, requests } = mountExport(makeTrees(1001), {
      variables: { where },
    });

    const rows = (await exportData())!.formattedData;

    expect(requests).toEqual([
      { where, limit: 500, offset: 0 },
      { where, limit: 500, offset: 500 },
      { where, limit: 500, offset: 1000 },
    ]);
    expect(rows).toHaveLength(1001);
    expect(rows[0]).toEqual({ ID: 1 });
    expect(rows[1000]).toEqual({ ID: 1001 });
  });

  it('exports the visible columns in their order', async () => {
    const { exportData } = mountExport(
      [{ id: 1, name: 'Gala', orchard: { name: 'North' } }],
      {
        columns: [
          makeColumn('id', 'ID'),
          makeColumn('name', 'Name'),
          makeColumn(
            'orchard',
            'Orchard',
            (tree: { orchard: { name: string } }) => tree.orchard.name,
          ),
        ],
        // uses the value at the time of the export
        visibleColumns: ref(['orchard', 'unknown', 'id']),
      },
    );

    const { worksheet } = (await exportData())!;

    expect(XLSX.utils.sheet_to_json(worksheet, { header: 1 })).toEqual([
      ['Orchard', 'ID'],
      ['North', 1],
    ]);
  });

  it('formats the values by their type and column', async () => {
    const cell = { t: 's', v: 'link', l: { Target: 'http://example.com' } };
    const tree = {
      note: 'first\nsecond\r\nthird',
      count: 0,
      disabled: false,
      empty: '',
      missing: null,
      created: '2026-01-02T03:04:05Z',
      date_planted: '2026-01-02',
      photo: cell,
      date_not_attributable: cell,
    };
    const names = Object.keys(tree);
    const { exportData } = mountExport([tree], {
      columns: names.map((name) => makeColumn(name, name)),
      visibleColumns: names,
    });

    expect((await exportData())!.formattedData).toEqual([
      {
        note: 'first; second; third',
        count: 0,
        disabled: false,
        empty: null,
        missing: null,
        created: new Date('2026-01-02T03:04:05Z'),
        date_planted: { t: 'd', v: new Date('2026-01-02'), z: 'dd.mm.yyyy' },
        photo: cell,
        date_not_attributable: cell,
      },
    ]);
  });

  it('exports the transformed rows and columns', async () => {
    const { exportData } = mountExport([{ id: 1 }, { id: 2 }], {
      columns: [makeColumn('id', 'ID'), makeColumn('double', 'Double')],
      transformDataFn: ({ data, visibleColumns }) => ({
        data: data.map(({ id }) => ({
          id: id as number,
          double: (id as number) * 2,
        })),
        visibleColumns: [...visibleColumns, 'double'],
      }),
    });

    expect((await exportData())!.formattedData).toEqual([
      { ID: 1, Double: 2 },
      { ID: 2, Double: 4 },
    ]);
  });

  it('shows the progress until the export is done', async () => {
    const { exportData, isExporting, progress } = mountExport(
      makeTrees(1000),
      {},
    );

    const exported = exportData();
    expect(isExporting.value).toBe(true);
    await exported;

    expect(isExporting.value).toBe(false);
    expect(progress).toEqual([0.44, 0.88, 0.9, 0.95, 0.99, 1]);
  });

  it('ignores a second export while the first one runs', async () => {
    const { exportData, requests } = mountExport(makeTrees(1), {});

    const [first, second] = await Promise.all([exportData(), exportData()]);

    expect(first!.formattedData).toEqual([{ ID: 1 }]);
    expect(second).toBeUndefined();
    expect(requests).toHaveLength(1);
  });

  it('writes a file that is named after the content and the local time', async () => {
    const { exportDataAndWriteNewXLSX, exportProgress, isExporting, notify } =
      mountExport(makeTrees(1), { subsetLabel: 'Active' });

    await exportDataAndWriteNewXLSX();

    expect(XLSX.writeFile).toHaveBeenCalledOnce();
    const [workbook, fileName] = vi.mocked(XLSX.writeFile).mock.calls[0]!;
    expect(fileName).toBe('bdb-POC-Trees-Active-2026-06-30T12:20:30.xlsx');
    expect(
      XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]!]!),
    ).toEqual([{ ID: 1 }]);

    // the button shows the full progress for a moment
    expect(exportProgress.value).toBe(1);
    expect(isExporting.value).toBe(true);
    vi.advanceTimersByTime(800);
    expect(isExporting.value).toBe(false);
    expect(notify).not.toHaveBeenCalled();
  });

  it.each([0, 500])(
    'can start again after the query at offset %i failed',
    async (failingOffset) => {
      const { exportData, isExporting, requests, server } = mountExport(
        makeTrees(501),
        {},
      );
      server.failingOffset = failingOffset;

      await expect(exportData()).rejects.toBe(queryError);

      expect(isExporting.value).toBe(false);

      server.failingOffset = undefined;
      requests.length = 0;
      expect((await exportData())!.formattedData).toHaveLength(501);
      expect(requests).toHaveLength(2);
    },
  );

  describe('if writing a new file fails', () => {
    let logError: MockInstance<typeof console.error>;

    beforeEach(() => {
      logError = vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => logError.mockRestore());

    const failureNotification = {
      type: 'negative',
      message: 'Export failed. Please try again.',
    };

    it.each([0, 500])(
      'tells the user and can start again after the query at offset %i failed',
      async (failingOffset) => {
        const {
          exportDataAndWriteNewXLSX,
          isExporting,
          notify,
          requests,
          server,
        } = mountExport(makeTrees(501), {});
        server.failingOffset = failingOffset;

        // a rejection would replace the page with an error, see BaseSuspense
        await expect(exportDataAndWriteNewXLSX()).resolves.toBeUndefined();

        expect(isExporting.value).toBe(false);
        expect(notify.mock.calls).toEqual([[failureNotification]]);
        expect(logError.mock.calls).toEqual([[queryError]]);
        expect(XLSX.writeFile).not.toHaveBeenCalled();

        server.failingOffset = undefined;
        requests.length = 0;
        await exportDataAndWriteNewXLSX();
        expect(requests).toHaveLength(2);
        expect(XLSX.writeFile).toHaveBeenCalledOnce();
      },
    );

    it('tells the user if the file cannot be written', async () => {
      const { exportDataAndWriteNewXLSX, isExporting, notify } = mountExport(
        makeTrees(1),
        {},
      );
      const writeError = new Error('disk full');
      vi.mocked(XLSX.writeFile).mockImplementationOnce(() => {
        throw writeError;
      });

      await expect(exportDataAndWriteNewXLSX()).resolves.toBeUndefined();

      expect(isExporting.value).toBe(false);
      expect(notify.mock.calls).toEqual([[failureNotification]]);
      expect(logError.mock.calls).toEqual([[writeError]]);
    });
  });
});
