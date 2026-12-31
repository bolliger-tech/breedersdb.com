import {
  type DOMWrapper,
  flushPromises,
  mount as VTUmount,
  type VueWrapper,
} from '@vue/test-utils';
import { onTestFinished, vi } from 'vitest';
import {
  never,
  fromValue,
  filter,
  makeSubject,
  take,
  toPromise,
  pipe,
  subscribe,
  type Source,
} from 'wonka';
import { defineComponent, type Component, type Plugin } from 'vue';
import { i18n } from 'src/boot/i18n';
import type { Locale } from 'src/composables/useI18n';
import urql, { Client, CombinedError, getOperationName } from '@urql/vue';
import { installQuasarPlugin } from '@quasar/quasar-app-extension-testing-unit-vitest';
import { LocalStorage, QBtn, QLayout, SessionStorage } from 'quasar';
import BaseInputLabel from 'src/components/Base/BaseInputLabel.vue';
import type { EntityPickerProps } from 'src/components/Entity/EntityPicker.vue';
import { getEntityPickerInputMethodStorageKey } from 'src/utils/entityPickerUtils';
import {
  closeModalSymbol,
  makeModalPersistentSymbol,
} from 'src/components/Entity/modalProvideSymbols';
import { createMemoryHistory, createRouter } from 'vue-router';

export type AsyncComponentWrapper = Omit<VueWrapper, 'exists'>;

export async function mountAsync(
  AsyncComponent: Component,
  options: {
    urqlMock?: Parameters<typeof createUrqlMockClient>[0];
    props?: Record<string, unknown>;
    plugins?: Plugin[];
  } = {},
): Promise<AsyncComponentWrapper> {
  const TestComponent = defineComponent({
    components: { AsyncComponent },
    data: () => ({ props: options.props }),
    template: '<Suspense><AsyncComponent v-bind="props" /></Suspense>',
  });

  const asyncWrapper = mount(TestComponent, {
    urqlMock: options.urqlMock,
    plugins: options.plugins ?? [],
  });
  await waitUntilMounted(asyncWrapper, AsyncComponent);
  return asyncWrapper.getComponent(AsyncComponent);
}

export function mount(
  Component: Component,
  options: {
    urqlMock?: Parameters<typeof createUrqlMockClient>[0];
    props?: Record<string, unknown>;
    plugins?: Plugin[];
    attachTo?: HTMLElement;
  } = {},
) {
  return VTUmount(Component, {
    props: options.props ?? null,
    ...(options.attachTo && { attachTo: options.attachTo }),
    global: {
      plugins: [
        i18n,
        [urql, createUrqlMockClient(options.urqlMock)],
        ...(options.plugins ?? []),
      ],
    },
  });
}

// Calls the composable in the setup of a component.
export function mountComposable<T>(
  useComposable: () => T,
  options?: Parameters<typeof mount>[1],
) {
  let result!: T;
  const wrapper = mount(
    defineComponent({
      setup() {
        result = useComposable();
        return () => null;
      },
    }),
    options,
  );
  return { result, wrapper };
}

export function mountEntityForm(
  EntityForm: Component,
  options: {
    urqlMock: Parameters<typeof createUrqlMockClient>[0];
    props: Record<string, unknown>;
  },
) {
  const TestComponent = defineComponent({
    components: { EntityForm },
    provide: { [makeModalPersistentSymbol as symbol]: () => {} },
    data: () => ({ props: options.props }),
    template: '<EntityForm v-bind="props" />',
  });
  return mount(TestComponent, { urqlMock: options.urqlMock }).getComponent(
    EntityForm,
  );
}

// Accepts every path. The tests mount their component without a router view.
export function makeRouter() {
  // the forms read this state. the router of the app sets it, but the memory
  // history does not
  history.replaceState({}, '');
  return createRouter({
    history: createMemoryHistory(),
    routes: ['/', '/:path(.*)'].map((path) => ({
      path,
      component: { template: '<div />' },
    })),
  });
}

// Mounts a component that the app shows in the modal of a route.
export async function mountModal(
  Modal: Component,
  options: {
    urqlMock: Parameters<typeof createUrqlMockClient>[0];
    props: Record<string, unknown>;
  },
) {
  const TestComponent = defineComponent({
    components: { Modal },
    provide: {
      [closeModalSymbol as symbol]: () => {},
      [makeModalPersistentSymbol as symbol]: () => {},
    },
    data: () => ({ props: options.props }),
    template: '<Suspense><Modal v-bind="props" /></Suspense>',
  });
  const wrapper = mount(TestComponent, {
    urqlMock: options.urqlMock,
    plugins: [makeRouter()],
    // only an element in the document can have the focus
    attachTo: document.body,
  });
  await flushPromises();
  const container = wrapper.element.parentElement!;
  onTestFinished(() => {
    // the open error message of a mounted modal takes the focus in later tests
    if (container.isConnected) wrapper.unmount();
  });
  return wrapper;
}

export const attributedCultivar = {
  id: 10,
  display_name: 'Topaz',
  name_segment: 'Topaz',
  name_override: null,
};

// Mounts the AttributionAddForm or a component that contains it.
export async function mountAttributionAddForm(
  AttributionForm: Component,
  options: {
    props: Record<string, unknown>;
    queries?: Record<string, MockQuery>;
  },
) {
  const executeMutation = vi.fn(urqlResp());
  const wrapper = mount(
    defineComponent({
      // the save button is only rendered inside of a layout
      components: { AttributionForm, QLayout },
      setup: () => ({ formProps: options.props }),
      template: '<QLayout><AttributionForm v-bind="formProps" /></QLayout>',
    }),
    {
      urqlMock: {
        executeQuery: mockQueries({
          GetFormName: urqlResp(),
          GetLastAttributed: urqlResp(),
          ...options.queries,
        }),
        executeMutation,
      },
    },
  );
  await flushPromises();
  return {
    wrapper,
    save: async () => {
      await wrapper.get('.attribute-form-save-btn .q-btn').trigger('click');
      await flushPromises();
    },
    executeMutation,
  };
}

// Returns once all loaded responses are processed. The result stays pending if
// the validation waits for a query.
export async function startValidation(form: AsyncComponentWrapper) {
  const validation: { result: boolean | 'pending' } = { result: 'pending' };
  const { validate } = form.vm as unknown as {
    validate: () => Promise<boolean>;
  };
  void validate().then((isValid) => (validation.result = isValid));
  await flushPromises();
  return validation;
}

export function getField(wrapper: AsyncComponentWrapper, label: string) {
  const field = wrapper
    .findAllComponents(BaseInputLabel)
    .find((field) => field.get('.text-weight-bold').text() === label);
  if (!field) throw new Error(`No field with label: ${label}`);
  return field;
}

export function getFieldValue(wrapper: AsyncComponentWrapper, label: string) {
  return getField(wrapper, label).get<HTMLInputElement>('input, textarea')
    .element.value;
}

// Types like a user who stays in the field, so the debounce of the input delays
// the change. setValue() also triggers "change", which skips the debounce.
export async function typeText(
  input: Omit<DOMWrapper<HTMLInputElement>, 'exists'>,
  text: string,
) {
  input.element.focus();
  input.element.value = text;
  await input.trigger('input');
}

// The entity pickers remember the input method that the user chose last.
export function selectLabelIdInput(
  entityType: EntityPickerProps['entityType'],
) {
  LocalStorage.set(
    getEntityPickerInputMethodStorageKey(entityType),
    'label-id',
  );
}

// The label of an icon button is the name of its icon.
export function getButton(
  wrapper: Pick<VueWrapper, 'findAllComponents'>,
  label: string,
) {
  const button = wrapper
    .findAllComponents(QBtn)
    .find((button) => button.text() === label);
  if (!button) throw new Error(`No button with label: ${label}`);
  return button;
}

export function urqlResp<T = unknown>(data?: T): () => MockFnReturnType<T> {
  if (data instanceof CombinedError) {
    return () => fromValue({ error: data });
  }
  if (typeof data !== 'undefined') {
    return () => fromValue({ data });
  }
  return () => never as Source<never>;
}

export function urqlFailure() {
  return urqlResp(new CombinedError({ graphQLErrors: ['failed'] }));
}

type MockFnReturnType<T> = Source<
  | {
      error: CombinedError;
    }
  | {
      data: T;
    }
>;
export type MockQuery<T = unknown> = (
  query: Parameters<Client['executeQuery']>[0],
  opts?: Parameters<Client['executeQuery']>[1],
) => MockFnReturnType<T>;
export type MockMutation<T = unknown> = (
  query: Parameters<Client['executeQuery']>[0],
  opts?: Parameters<Client['executeQuery']>[1],
) => MockFnReturnType<T>;
export type MockSubscription<T = unknown> = (
  query: Parameters<Client['executeQuery']>[0],
  opts?: Parameters<Client['executeQuery']>[1],
) => MockFnReturnType<T>;

export function mockQueries(responses: Record<string, MockQuery>): MockQuery {
  return (request, opts) => {
    const name = getOperationName(request.query);
    const response = name && responses[name];
    if (!response) throw new Error(`missing query mock for: ${name}`);
    return response(request, opts);
  };
}

// Each query waits until the test responds to it, so the test decides on the
// order of the responses.
export function mockPendingQueries<Variables, Response>() {
  const requests: {
    variables: Variables;
    respond: (response: Response) => Promise<void>;
  }[] = [];

  const executeQuery = ((request) => {
    const subject = makeSubject<Response>();
    requests.push({
      variables: request.variables as Variables,
      respond: async (response) => {
        subject.next(response);
        subject.complete();
        await flushPromises();
      },
    });
    return subject.source;
  }) as MockQuery;

  return { executeQuery, requests };
}

// The response of useMotherPlantsCount().
export function motherPlantsCount(count: number) {
  return { mother_plants_aggregate: { aggregate: { count } } };
}

export function makeAttribute(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    name: 'Fruit count',
    description: null,
    data_type: 'INTEGER',
    validation_rule: { min: 0, max: 100, step: 1 },
    attribute_type: 'OBSERVATION',
    cardinality: 'REPEATABLE',
    disabled: false,
    default_value: null,
    legend: null,
    enum_options: [],
    ...overrides,
  };
}

export function makeEnumOption(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    label: 'small',
    position: 0,
    disabled: false,
    is_default: false,
    ...overrides,
  };
}

/**
 * urql decorates the sources returned by `executeQuery` / `executeMutation` /
 * `executeSubscription` with `toPromise()`, `then()` and `subscribe()` (see
 * `withPromise` in @urql/core), which mocks must do too — otherwise code
 * calling `client.query(...).toPromise()` breaks under test.
 *
 * The `stale` / `hasNext` filter mirrors urql's: a cached-but-revalidating or
 * an incremental (`@defer`) result must not settle the promise.
 */
function withPromise<T>(mockFn: MockQuery<T>): MockQuery<T> {
  return (query, opts) => {
    const source = mockFn(query, opts);
    const settled = () =>
      pipe(
        source,
        filter((result) => {
          const { stale, hasNext } = result as {
            stale?: boolean;
            hasNext?: boolean;
          };
          return !stale && !hasNext;
        }),
        take(1),
      );
    // Wrap rather than decorate: `urqlResp()` (no data) hands back wonka's
    // module-level `never` singleton, so assigning onto the source itself
    // would leak `then` onto a shared export for the whole worker - anything
    // later awaiting `never` would hang instead of getting the source.
    const wrapped: typeof source = (sink) => source(sink);
    return Object.assign(wrapped, {
      toPromise: () => pipe(settled(), toPromise),
      then: (
        onResolve: Parameters<Promise<unknown>['then']>[0],
        onReject: Parameters<Promise<unknown>['then']>[1],
      ) => pipe(settled(), toPromise).then(onResolve, onReject),
      subscribe: (onResult: (value: unknown) => void) =>
        pipe(source, subscribe(onResult)),
    });
  };
}

export function addQuasarPlugins() {
  installQuasarPlugin({
    plugins: { LocalStorage, SessionStorage },
  });
}

// Changes the language until the end of the test.
export function setLocale(locale: Locale) {
  const initialLocale = i18n.global.locale.value;
  i18n.global.locale.value = locale;
  onTestFinished(() => {
    i18n.global.locale.value = initialLocale;
  });
}

// Keeps expected errors out of the test output until the end of the test.
export function mockConsoleError() {
  const logError = vi.spyOn(console, 'error').mockImplementation(() => {});
  onTestFinished(() => logError.mockRestore());
  return logError;
}

// Sets the user cookie until the end of the test.
export function setSignedInUser(id: number) {
  document.cookie = `breedersdb.user={"id":${id},"email":"me@example.com"}`;
  onTestFinished(() => {
    document.cookie = 'breedersdb.user=; Max-Age=0';
  });
}

export function waitPromise(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * ugly hack to wait for async components to be loaded.
 *
 * the recommended way would be to use flushPromises(), but it doesn't work
 * in this case for some unknown reason
 */
function waitUntilMounted(wrapper: VueWrapper, Component: Component) {
  return new Promise<void>((resolve) => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-expressions
      wrapper.findComponent(Component).vm; // will throw if not mounted
      resolve();
    } catch {
      setTimeout(
        () => void waitUntilMounted(wrapper, Component).then(resolve),
        10,
      );
    }
  });
}

function createUrqlMockClient<Q = unknown, M = unknown, S = unknown>({
  executeQuery,
  executeMutation,
  executeSubscription,
}: {
  executeQuery?: MockQuery<Q>;
  executeMutation?: MockMutation<M>;
  executeSubscription?: MockSubscription<S>;
} = {}) {
  const client = new Client({
    url: 'http://test.local/v1/graphql',
    exchanges: [],
  });

  // @ts-expect-error executeQuery would expect an OperationResult, however the
  // docs suggest to return a Source: https://commerce.nearform.com/open-source/urql/docs/advanced/testing/
  client.executeQuery = executeQuery
    ? vi.fn(withPromise(executeQuery))
    : vi.fn(() => {
        throw new Error(
          'Query executed but no query mock provided. Mock with `() => never` to ignore this error.',
        );
      });
  // @ts-expect-error executeMutation would expect an OperationResult, however the
  // docs suggest to return a Source: https://commerce.nearform.com/open-source/urql/docs/advanced/testing/
  client.executeMutation = executeMutation
    ? vi.fn(withPromise(executeMutation))
    : vi.fn(() => {
        throw new Error(
          'Mutation executed but no query mock provided. Mock with `() => never` to ignore this error.',
        );
      });
  // @ts-expect-error executeSubscription would expect an OperationResult, however the
  // docs suggest to return a Source: https://commerce.nearform.com/open-source/urql/docs/advanced/testing/
  client.executeSubscription = executeSubscription
    ? vi.fn(withPromise(executeSubscription))
    : vi.fn(() => {
        throw new Error(
          'Subscription executed but no query mock provided. Mock with `() => never` to ignore this error.',
        );
      });

  return client;
}
