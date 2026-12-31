import { test, expect, beforeAll, afterAll } from 'bun:test';
import { readdirSync } from 'node:fs';

// Tests the one-time data fix of the migration that forbids attributions without values (#524). It seeds a scratch
// database, migrated to the state before that migration, then applies it.

const backendDir = `${import.meta.dir}/../../backend`;
const migrationsDir = `${backendDir}/migrations/Postgres`;
const migration = '1798740000000_forbid_attributions_without_values';
const database = 'attributions_without_values_data_fix';

function runInPostgres(command: string[], stdin?: string) {
  const proc = Bun.spawnSync(
    ['docker', 'compose', 'exec', '-T', 'postgres', ...command],
    {
      cwd: backendDir,
      stdin: stdin === undefined ? undefined : Buffer.from(stdin),
      stdout: 'pipe',
      stderr: 'pipe',
    },
  );
  if (proc.exitCode !== 0) {
    throw new Error(`${command.join(' ')} failed:\n${proc.stderr}`);
  }
  return proc.stdout.toString();
}

// like hasura migrate apply: each file in one transaction, stop at the first error
function psql(sql: string) {
  return runInPostgres(
    [
      'psql',
      '-U',
      'postgres',
      '-d',
      database,
      '-v',
      'ON_ERROR_STOP=1',
      '--single-transaction',
      '--quiet',
      '--no-align',
      '--tuples-only',
    ],
    sql,
  );
}

beforeAll(async () => {
  runInPostgres(['dropdb', '-U', 'postgres', '--if-exists', database]);
  runInPostgres(['createdb', '-U', 'postgres', database]);

  const previousMigrations = readdirSync(migrationsDir)
    .filter((name) => name < migration)
    .sort();
  for (const name of previousMigrations) {
    psql(await Bun.file(`${migrationsDir}/${name}/up.sql`).text());
  }

  psql(/* SQL */ `
    insert into orchards (name) values ('Orchard 1');
    insert into crossings (name) values ('Cross1');
    insert into lots (crossing_id, name_segment, orchard_id)
    select crossings.id, '24A', orchards.id from crossings, orchards;
    insert into attribution_forms (name) values ('Form 1');
    insert into attributes (name, data_type, attribute_type) values ('Text', 'TEXT', 'OBSERVATION');

    insert into attributions (author, date_attributed, attribution_form_id, lot_id)
    select v.author, '2021-01-01', attribution_forms.id, lots.id
    from (values ('no value'), ('one value'), ('two values'), ('also no value'), ('not attributable')) as v(author),
         attribution_forms, lots;

    insert into attribution_values (attribute_id, attribution_id, text_value, not_attributable)
    select attributes.id, attributions.id, v.text_value, v.text_value is null
    from (values ('one value', 'a'), ('two values', 'b'), ('two values', 'c'), ('not attributable', null))
             as v(author, text_value)
    join attributions on attributions.author = v.author
    cross join attributes;
  `);
  psql(await Bun.file(`${migrationsDir}/${migration}/up.sql`).text());
}, 60_000); // applies all earlier migrations, which can take longer than the default of 5 s

afterAll(() => {
  runInPostgres(['dropdb', '-U', 'postgres', '--if-exists', database]);
});

test('deletes the attributions without values and keeps the others', () => {
  const rows = psql(/* SQL */ `
    select attributions.author, count(attribution_values.id)
    from attributions
    left join attribution_values on attribution_values.attribution_id = attributions.id
    group by attributions.author
    order by attributions.author;
  `);

  expect(rows.trim().split('\n')).toEqual([
    'not attributable|1',
    'one value|1',
    'two values|2',
  ]);
});
