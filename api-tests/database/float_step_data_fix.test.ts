import { test, expect, beforeAll, afterAll } from 'bun:test';
import { readdirSync } from 'node:fs';

// Tests the one-time data fix of the migration that adds the FLOAT step check (#378). It seeds the off-step FLOAT
// values of the live data into a scratch database, migrated to the state before that migration, then applies it.

const backendDir = `${import.meta.dir}/../../backend`;
const migrationsDir = `${backendDir}/migrations/Postgres`;
const migration = '1797760853922_check_float_step';
const database = 'float_step_data_fix';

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

const seed = /* SQL */ `
  insert into orchards (name) values ('Orchard 1');
  insert into crossings (name) values ('Cross1');
  insert into lots (crossing_id, name_segment, orchard_id)
  select crossings.id, '24A', orchards.id from crossings, orchards;
  insert into attribution_forms (name) values ('Form 1');
  insert into attributions (author, date_attributed, attribution_form_id, lot_id)
  select 'Author', '2021-01-01', attribution_forms.id, lots.id from attribution_forms, lots;

  insert into attributes (name, data_type, attribute_type, validation_rule) values
    ('F_Q_Brix', 'FLOAT', 'OBSERVATION', '{"min": 5, "max": 25, "step": 0.2}'),
    ('F_Q_Penetrometerwert', 'FLOAT', 'OBSERVATION', '{"min": 1, "max": 14, "step": 0.1}'),
    ('F_Q_Anteil Schorffrüchte', 'FLOAT', 'OBSERVATION', '{"min": 0, "max": 1, "step": 0.01}'),
    ('Integer', 'INTEGER', 'OBSERVATION', '{"min": 0, "max": 10, "step": 1}');

  insert into attribution_values (attribute_id, attribution_id, float_value, integer_value, not_attributable, text_note)
  select attributes.id, attributions.id, v.float_value, v.integer_value, v.not_attributable, v.text_note
  from (values
    -- the off-step values of the live data
    ('F_Q_Brix', 11.5, null::int, false, '1'),
    ('F_Q_Brix', 12.5, null, false, '2'),
    ('F_Q_Brix', 13.5, null, false, '3'),
    ('F_Q_Brix', 14.7, null, false, '4'),
    ('F_Q_Brix', 15.5, null, false, '5'),
    ('F_Q_Penetrometerwert', 6.45, null, false, '6'),
    ('F_Q_Penetrometerwert', 6.45, null, false, '7'),
    ('F_Q_Anteil Schorffrüchte', 0.523023, null, false, '8'),
    -- values that must stay unchanged
    ('F_Q_Brix', 12.2, null, false, '9'),
    ('F_Q_Brix', null, null, true, '10'),
    ('Integer', null, 3, false, '11')
  ) as v(attribute_name, float_value, integer_value, not_attributable, text_note)
  join attributes on attributes.name = v.attribute_name
  cross join attributions;
`;

beforeAll(async () => {
  runInPostgres(['dropdb', '-U', 'postgres', '--if-exists', database]);
  runInPostgres(['createdb', '-U', 'postgres', database]);

  const previousMigrations = readdirSync(migrationsDir)
    .filter((name) => name < migration)
    .sort();
  for (const name of previousMigrations) {
    psql(await Bun.file(`${migrationsDir}/${name}/up.sql`).text());
  }

  psql(seed);
  psql(await Bun.file(`${migrationsDir}/${migration}/up.sql`).text());
}, 60_000); // applies all earlier migrations, which can take longer than the default of 5 s

afterAll(() => {
  runInPostgres(['dropdb', '-U', 'postgres', '--if-exists', database]);
});

test('rounds the off-step FLOAT values to the nearest step, also in cached_attributions', () => {
  const rows = psql(/* SQL */ `
    select attribution_values.text_note,
           coalesce(attribution_values.float_value::text, '-'),
           coalesce(cached_attributions.float_value::text, '-'),
           coalesce(attribution_values.integer_value::text, '-')
    from attribution_values
    join cached_attributions using (id)
    order by attribution_values.text_note::int;
  `);

  expect(rows.trim().split('\n')).toEqual([
    '1|11.6|11.6|-',
    '2|12.6|12.6|-',
    '3|13.6|13.6|-',
    '4|14.8|14.8|-',
    '5|15.6|15.6|-',
    '6|6.5|6.5|-',
    '7|6.5|6.5|-',
    '8|0.52|0.52|-',
    '9|12.2|12.2|-',
    '10|-|-|-',
    '11|-|-|3',
  ]);
});

test('leaves no FLOAT value that breaks its validation rule', () => {
  const count = psql(/* SQL */ `
    select count(*)
    from attribution_values
    join attributes on attributes.id = attribution_values.attribute_id
    where attributes.data_type = 'FLOAT'
      and not attribution_values.not_attributable
      and not value_matches_validation_rule(attributes.validation_rule, attribution_values.float_value::numeric);
  `);

  expect(count.trim()).toBe('0');
});
