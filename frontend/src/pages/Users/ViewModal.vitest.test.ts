import { describe, expect, it } from 'vitest';
import { QBtn } from 'quasar';
import ViewModal from './ViewModal.vue';
import {
  addQuasarPlugins,
  mountModal,
  setSignedInUser,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

const me = 1;
const otherUser = 2;
const token = {
  id: 1,
  user_id: me,
  name: 'My script',
  type: 'pat',
  expires: null,
  last_verify: null,
  created: '2026-01-01T00:00:00Z',
};

describe('Users ViewModal', () => {
  it.each([
    ['shows', 'for the own tokens', me, [token], true],
    ['hides', 'if the signed-in user has no tokens', me, [], false],
    // the tokens of other users are never in the response
    ['shows', 'for other users', otherUser, [], true],
  ])(
    '%s the button to delete all tokens %s',
    async (_, __, userId, tokens, isShown) => {
      setSignedInUser(me);
      const wrapper = await mountModal(ViewModal, {
        props: { entityId: userId },
        urqlMock: {
          executeQuery: urqlResp({
            users_by_pk: {
              id: userId,
              email: 'user@example.com',
              locale: 'en-US',
              failed_signin_attempts: 0,
              first_failed_signin_attempt: null,
              last_signin: null,
              last_seen: null,
              created: '2026-01-01T00:00:00Z',
              modified: null,
              user_tokens: tokens,
            },
          }),
        },
      });

      expect(wrapper.text()).toContain('user@example.com');
      const labels = wrapper.findAllComponents(QBtn).map((b) => b.text());
      expect(labels.includes('Delete all access tokens')).toBe(isShown);
      wrapper.unmount();
    },
  );
});
