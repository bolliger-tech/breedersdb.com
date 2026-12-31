import { describe, it, expect } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { makeSubject } from 'wonka';
import { CombinedError } from '@urql/vue';
import PlantLabelIdEdit from './PlantLabelIdEdit.vue';
import {
  addQuasarPlugins,
  mockQueries,
  mount,
  startValidation,
  waitPromise,
} from 'src/utils/testHelpers';

addQuasarPlugins();

type CheckResponse =
  | { data: { plants_next_free_label_id: { label_id: string }[] } }
  | { error: CombinedError };

// The test answers the checks, so it decides on the order of the responses.
function mountLabelIdEdit(props: Record<string, unknown> = {}) {
  const checks: {
    labelId: unknown;
    respond: (response: CheckResponse) => Promise<void>;
  }[] = [];

  const wrapper = mount(PlantLabelIdEdit, {
    props: {
      modelValue: '',
      storedLabelId: '',
      eliminated: false,
      'onUpdate:modelValue': (modelValue: string) =>
        wrapper.setProps({ modelValue }),
      ...props,
    },
    urqlMock: {
      executeQuery: mockQueries({
        NextFreeLabelId: (request) => {
          const response = makeSubject<CheckResponse>();
          checks.push({
            labelId: (request.variables as { label_id: unknown }).label_id,
            respond: async (result) => {
              response.next(result);
              response.complete();
              await flushPromises();
            },
          });
          return response.source;
        },
      }),
    },
  });

  return {
    wrapper,
    checks,
    enter: async (modelValue: string) => {
      await wrapper.setProps({ modelValue });
      // Quasar starts the validation of a changed value in a timeout
      await waitPromise(0);
      await flushPromises();
    },
    validate: () => startValidation(wrapper),
  };
}

function nextFree(labelId: string): CheckResponse {
  return { data: { plants_next_free_label_id: [{ label_id: labelId }] } };
}

describe('PlantLabelIdEdit', () => {
  it('accepts a free label ID in overlapping checks', async () => {
    const { checks, validate } = mountLabelIdEdit({ modelValue: '00000005' });

    const first = await validate();
    const second = await validate();
    expect(checks).toHaveLength(2);
    await checks[0]!.respond(nextFree('00000005'));
    await checks[1]!.respond(nextFree('00000005'));

    expect(first.result).toBe(true);
    expect(second.result).toBe(true);
  });

  it('rejects a taken label ID and offers the next free one', async () => {
    const { wrapper, checks, enter, validate } = mountLabelIdEdit();

    await enter('00000005');
    await checks[0]!.respond(nextFree('00000007'));
    expect(wrapper.text()).toContain(
      'Label ID is already in use. Next free label ID is 00000007',
    );

    const taken = await validate();
    await checks[1]!.respond(nextFree('00000007'));
    expect(taken.result).toBe(false);
    expect(wrapper.text()).toContain(
      'Label ID is already in use. Next free label ID is 00000007',
    );

    await wrapper.get('.plant-label-id-next-free-button').trigger('click');
    expect(wrapper.get('input').element.value).toBe('00000007');

    const free = await validate();
    // the click and the validation each start a check
    for (const { labelId, respond } of checks.slice(2)) {
      expect(labelId).toBe('00000007');
      await respond(nextFree('00000007'));
    }
    expect(free.result).toBe(true);
    expect(wrapper.text()).not.toContain('Label ID is already in use');
  });

  it.each([
    ['taken', '00000006', false],
    ['free', '00000005', true],
  ])(
    'ignores a late response for an older value if the current one is %s',
    async (_, nextFreeForCurrent, isValid) => {
      const { wrapper, checks, enter, validate } = mountLabelIdEdit();

      await enter('00000003');
      await wrapper.setProps({ modelValue: '00000005' });
      const current = await validate();
      expect(checks.map(({ labelId }) => labelId)).toEqual([
        '00000003',
        '00000005',
      ]);

      await checks[1]!.respond(nextFree(nextFreeForCurrent));
      const text = wrapper.text();
      expect(
        text.includes(
          'Label ID is already in use. Next free label ID is 00000006',
        ),
      ).toBe(!isValid);

      await checks[0]!.respond(nextFree('00000004'));
      expect(current.result).toBe(isValid);
      expect(wrapper.text()).toBe(text);
    },
  );

  it('rejects the label ID if the check fails', async () => {
    const { wrapper, checks, validate } = mountLabelIdEdit({
      modelValue: '00000005',
    });

    const validation = await validate();
    await checks[0]!.respond({
      error: new CombinedError({ graphQLErrors: ['failed'] }),
    });

    expect(validation.result).toBe(false);
    expect(wrapper.text()).toContain('Failed to check if label ID is unique');
  });

  it('stops the save without an error if the form is closed during the check', async () => {
    const { wrapper, checks, validate } = mountLabelIdEdit({
      modelValue: '00000005',
    });

    const validation = await validate();
    expect(checks).toHaveLength(1);
    wrapper.unmount();
    await flushPromises();

    expect(validation.result).toBe(false);
  });

  it.each([
    ['an empty', { modelValue: '' }],
    ['a prefixed', { modelValue: '#00000005', eliminated: true }],
    ['the stored', { modelValue: '00000005', storedLabelId: '00000005' }],
  ])('does not check %s label ID', async (_, props) => {
    const { wrapper, checks } = mountLabelIdEdit(props);
    await (wrapper.vm as unknown as { validate: () => unknown }).validate();
    expect(checks).toHaveLength(0);
  });
});
