import { test, expect, afterAll } from 'bun:test';
import { postOrFail } from '../fetch';
import { config } from '../config';

// Guards the demo data (backend/seeds, backend/demo) against migrations that
// break it, by loading it exactly as the local demo and the deploy play do.

const demoDir = `${import.meta.dir}/../../demo`;

const adminHeaders = {
  'X-Hasura-Admin-Secret': config.HASURA_GRAPHQL_ADMIN_SECRET,
  'X-Hasura-Role': 'admin',
  'Content-Type': 'application/json',
};

const countQuery = /* GraphQL */ `
  query DemoDataCounts {
    plants_aggregate {
      aggregate {
        count
      }
    }
    attributions_aggregate {
      aggregate {
        count
      }
    }
    attribution_values_aggregate {
      aggregate {
        count
      }
    }
    cached_attributions_aggregate {
      aggregate {
        count
      }
    }
    cultivars_by_pk(id: 12) {
      display_name
      label_id
    }
  }
`;

function loadDemoData() {
  const proc = Bun.spawnSync([`${demoDir}/load.sh`], {
    stdout: 'pipe',
    stderr: 'pipe',
  });
  expect(proc.stderr.toString() + proc.stdout.toString()).toContain(
    'Demo data loaded',
  );
  expect(proc.exitCode).toBe(0);
}

async function expectDemoData() {
  const resp = await postOrFail({ query: countQuery }, adminHeaders);

  expect(resp.data.plants_aggregate.aggregate.count).toBe(60);
  expect(resp.data.attributions_aggregate.aggregate.count).toBe(190);
  expect(resp.data.attribution_values_aggregate.aggregate.count).toBe(492);
  // filled by the triggers while inserting the attribution values
  expect(resp.data.cached_attributions_aggregate.aggregate.count).toBe(492);
  expect(resp.data.cultivars_by_pk).toEqual({
    display_name: 'Golden',
    label_id: 'C00000012',
  });
}

afterAll(async () => {
  const resp = await fetch(
    config.HASURA_GRAPHQL_URL.replace('/v1/graphql', '/v2/query'),
    {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        type: 'run_sql',
        args: {
          source: 'Postgres',
          sql: await Bun.file(`${demoDir}/reset.sql`).text(),
        },
      }),
    },
  );
  expect(resp.ok).toBe(true);
});

test(
  'demo data loads into the migrated database and resets repeatably',
  async () => {
    loadDemoData();
    await expectDemoData();

    // the second load resets the first one
    loadDemoData();
    await expectDemoData();
  },
  { timeout: 60_000 },
);
