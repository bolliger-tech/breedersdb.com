import { describe, expect, it, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import AddModal from './AddModal.vue';
import PersonalAccessTokenModalEdit, {
  type PersonalAccessTokenInsertInput,
} from 'src/components/PersonalAccessToken/PersonalAccessTokenModalEdit.vue';
import { addQuasarPlugins, mount, urqlResp } from 'src/utils/testHelpers';

// Node reads TZ on each Date operation, so the user's time zone can be pinned here.
process.env.TZ = 'Europe/Zurich';

vi.mock(
  'src/components/PersonalAccessToken/PersonalAccessTokenModalEdit.vue',
  () => ({
    default: { props: ['personalAccessToken', 'title'], template: '<div />' },
  }),
);

addQuasarPlugins();

async function getPrefilledExpires(templateExpires: string) {
  const wrapper = mount(AddModal, {
    props: { entityId: 'new', templateId: 1 },
    urqlMock: {
      executeQuery: urqlResp({
        user_tokens_by_pk: {
          id: 1,
          user_id: 1,
          name: 'Template',
          type: 'personal_access_token',
          expires: templateExpires,
          last_verify: null,
          created: '2026-01-01T00:00:00Z',
        },
      }),
    },
  });
  await flushPromises();

  const modalEditProps = wrapper
    .getComponent(PersonalAccessTokenModalEdit)
    .props() as { personalAccessToken: PersonalAccessTokenInsertInput };
  return modalEditProps.personalAccessToken.expires;
}

describe('AddModal with a template', () => {
  it('prefills the expiry in local time in winter (UTC+1)', async () => {
    // 2027-01-01 00:00 in Zurich
    expect(await getPrefilledExpires('2026-12-31T23:00:00+00:00')).toBe(
      '2027-01-01T00:00',
    );
  });

  it('prefills the expiry in local time in summer (UTC+2)', async () => {
    // 2027-07-01 12:30 in Zurich
    expect(await getPrefilledExpires('2027-07-01T10:30:00+00:00')).toBe(
      '2027-07-01T12:30',
    );
  });

  it('prefills the expiry in local time shortly before the switch to winter time', async () => {
    // 2027-10-31 01:30 in Zurich, still UTC+2
    expect(await getPrefilledExpires('2027-10-30T23:30:00+00:00')).toBe(
      '2027-10-31T01:30',
    );
  });
});
