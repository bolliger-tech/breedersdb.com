import { describe, it, expect, onTestFinished, vi } from 'vitest';
import OrchardEntityForm from './OrchardEntityForm.vue';
import {
  addQuasarPlugins,
  getField,
  mountEntityForm,
  startValidation,
  urqlFailure,
  urqlResp,
  type MockQuery,
} from 'src/utils/testHelpers';

addQuasarPlugins();

const CHECK_FAILED_MESSAGE =
  'Could not check this value. It is checked again when you save.';

describe('OrchardEntityForm', () => {
  it('says that the check of the name failed until a later check succeeds', async () => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => logError.mockRestore());
    const executeQuery = vi.fn<MockQuery>(urqlFailure());
    const form = mountEntityForm(OrchardEntityForm, {
      props: { orchard: { name: 'Hillside', disabled: false } },
      urqlMock: { executeQuery },
    });
    const nameText = () => getField(form, 'Name').text();

    expect((await startValidation(form)).result).toBe(false);
    expect(nameText()).toContain(CHECK_FAILED_MESSAGE);
    expect(nameText()).not.toContain('This name is already in use.');

    executeQuery.mockImplementation(urqlResp({ orchards: [] }));
    expect((await startValidation(form)).result).toBe(true);
    // the message leaves with a transition
    await vi.waitFor(() =>
      expect(nameText()).not.toContain(CHECK_FAILED_MESSAGE),
    );
  });
});
