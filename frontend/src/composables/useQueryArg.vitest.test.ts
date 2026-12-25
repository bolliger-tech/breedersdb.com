import { describe, expect, it } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useQueryArg } from './useQueryArg';

type QueryArgOptions = Parameters<typeof useQueryArg>[0];

async function mountWithQueryArgs(url: string, options: QueryArgOptions[]) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: { template: '<div />' } }],
  });
  await router.push(url);

  let queryArgs!: ReturnType<typeof useQueryArg>['queryArg'][];
  mount(
    defineComponent({
      setup() {
        queryArgs = options.map((option) => useQueryArg(option).queryArg);
        return () => null;
      },
    }),
    { global: { plugins: [router] } },
  );
  await flushPromises();
  return { router, queryArgs };
}

describe('useQueryArg', () => {
  it.each<[string, QueryArgOptions['defaultValue'], unknown]>([
    ['/?arg=12', 'default', '12'],
    ['/?arg=12', 1, 12],
    ['/?arg=1.5', 0.5, 1.5],
    ['/?arg=true', false, true],
    ['/?arg=false', true, false],
    ['/?arg=a&arg=b', ['default'], ['a', 'b']],
    ['/?arg=a', ['default'], ['a']],
  ])(
    'converts %s to the type of the default value %j',
    async (url, defaultValue, expected) => {
      const { queryArgs } = await mountWithQueryArgs(url, [
        { key: 'arg', defaultValue },
      ]);

      expect(queryArgs[0]!.value).toEqual(expected);
    },
  );

  it.each(['default', 5, true, ['default']])(
    'uses the default value %j if the URL has no value',
    async (defaultValue) => {
      const { queryArgs, router } = await mountWithQueryArgs('/?other=1', [
        { key: 'arg', defaultValue },
      ]);

      expect(queryArgs[0]!.value).toEqual(defaultValue);
      expect(router.currentRoute.value.query).toEqual({ other: '1' });
    },
  );

  it('writes the default value to the URL on demand', async () => {
    const { router } = await mountWithQueryArgs('/?other=1', [
      { key: 'arg', defaultValue: 5, showDefaultInUrl: true },
    ]);

    expect(router.currentRoute.value.query).toEqual({ other: '1', arg: '5' });
  });

  it('writes several arguments that change at the same time to the URL', async () => {
    const { router, queryArgs } = await mountWithQueryArgs('/?other=1', [
      { key: 'page', defaultValue: 1 },
      { key: 'descending', defaultValue: false },
      { key: 'columns', defaultValue: ['name'] },
    ]);

    queryArgs[0]!.value = 3;
    queryArgs[1]!.value = true;
    queryArgs[2]!.value = ['name', 'created'];
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({
      other: '1',
      page: '3',
      descending: 'true',
      columns: ['name', 'created'],
    });
    expect(queryArgs.map((arg) => arg.value)).toEqual([
      3,
      true,
      ['name', 'created'],
    ]);
  });

  it('does not restore arguments that left the URL after an earlier change', async () => {
    const { router, queryArgs } = await mountWithQueryArgs('/?other=1', [
      { key: 'page', defaultValue: 1 },
    ]);

    queryArgs[0]!.value = 2;
    await flushPromises();
    await router.push('/?page=2');
    queryArgs[0]!.value = 3;
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({ page: '3' });
  });

  it('follows the URL', async () => {
    const { router, queryArgs } = await mountWithQueryArgs('/?page=2', [
      { key: 'page', defaultValue: 1 },
    ]);

    await router.push('/?page=4');
    expect(queryArgs[0]!.value).toBe(4);

    await router.push('/');
    expect(queryArgs[0]!.value).toBe(1);
  });
});
