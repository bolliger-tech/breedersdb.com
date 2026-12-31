import { describe, it, expect, onTestFinished, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { fromValue, makeSubject } from 'wonka';
import AttributeDataTypeSelect from './AttributeDataTypeSelect.vue';
import type { AttributeDataTypes } from 'src/graphql';
import {
  addQuasarPlugins,
  mount,
  startValidation,
  urqlFailure,
  urqlResp,
  type MockQuery,
} from 'src/utils/testHelpers';

addQuasarPlugins();

const notAllowedMessage =
  'Because this attribute was already used for some attributions, changing the data type is not allowed.';

function valuesCount(count: number) {
  return { attribution_values_aggregate: { aggregate: { count } } };
}

function mountSelect({
  attributeId,
  dataType,
  response,
}: {
  attributeId: number | undefined;
  dataType: AttributeDataTypes;
  response: MockQuery;
}) {
  const executeQuery = vi.fn(response);
  const select = mount(AttributeDataTypeSelect, {
    props: { attributeId, initialDataType: 'INTEGER', modelValue: dataType },
    urqlMock: { executeQuery },
  });
  return { select, executeQuery };
}

describe('AttributeDataTypeSelect', () => {
  it('keeps overlapping validations pending until their response arrives', async () => {
    const response = makeSubject<{ data: unknown }>();
    const { select } = mountSelect({
      attributeId: 1,
      dataType: 'TEXT',
      response: () => response.source,
    });

    const first = await startValidation(select);
    const second = await startValidation(select);
    expect([first.result, second.result]).toEqual(['pending', 'pending']);

    response.next({ data: valuesCount(3) });
    await flushPromises();
    expect([first.result, second.result]).toEqual([false, false]);
    expect(select.text()).toContain(notAllowedMessage);
  });

  it.each<[string, MockQuery]>([
    ['the query fails', urqlFailure()],
    ['the response has no data', () => fromValue({ data: undefined })],
  ])('says that the check failed if %s', async (_, response) => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => logError.mockRestore());
    const { select } = mountSelect({
      attributeId: 1,
      dataType: 'TEXT',
      response,
    });

    expect((await startValidation(select)).result).toBe(false);
    expect(select.text()).toContain(
      'Could not check this value. It is checked again when you save.',
    );
    expect(logError).toHaveBeenCalled();
  });

  it('accepts a change if the attribute has no values', async () => {
    const { select, executeQuery } = mountSelect({
      attributeId: 1,
      dataType: 'TEXT',
      response: urqlResp(valuesCount(0)),
    });

    expect((await startValidation(select)).result).toBe(true);
    expect(executeQuery.mock.calls[0]![0].variables).toEqual({
      attributeId: 1,
    });
  });

  it('accepts any data type for a new attribute', async () => {
    const { select, executeQuery } = mountSelect({
      attributeId: undefined,
      dataType: 'TEXT',
      response: urqlResp(valuesCount(3)),
    });

    expect((await startValidation(select)).result).toBe(true);
    expect(executeQuery).not.toHaveBeenCalled();
  });

  it('accepts the initial data type', async () => {
    const { select, executeQuery } = mountSelect({
      attributeId: 1,
      dataType: 'INTEGER',
      response: urqlResp(valuesCount(3)),
    });

    expect((await startValidation(select)).result).toBe(true);
    expect(executeQuery).not.toHaveBeenCalled();
  });

  it('ends the validation if the form is closed during the check', async () => {
    const { select } = mountSelect({
      attributeId: 1,
      dataType: 'TEXT',
      response: urqlResp(),
    });
    const validation = await startValidation(select);
    expect(validation.result).toBe('pending');

    select.unmount();
    await flushPromises();
    expect(validation.result).toBe(true);
  });
});
