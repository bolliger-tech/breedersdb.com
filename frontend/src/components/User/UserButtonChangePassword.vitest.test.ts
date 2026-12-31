import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flushPromises, type VueWrapper } from '@vue/test-utils';
import UserButtonChangePassword from './UserButtonChangePassword.vue';
import EntityModalContent from 'src/components/Entity/EntityModalContent.vue';
import BaseGraphqlError from 'src/components/Base/BaseGraphqlError.vue';
import {
  addQuasarPlugins,
  getButton,
  getField,
  mountModal,
  urqlFailure,
  urqlResp,
  type MockMutation,
} from 'src/utils/testHelpers';

addQuasarPlugins();

const me = 1;
const otherUser = 2;
const newPassword = 'Unit.test.password.1';

const success = urqlResp({ ChangePassword: { id: 1 } });

describe('UserButtonChangePassword', () => {
  let wrapper: VueWrapper;

  beforeEach(() => {
    document.cookie = `breedersdb.user={"id":${me},"email":"me@example.com"}`;
  });

  afterEach(() => {
    wrapper.unmount();
    document.cookie = 'breedersdb.user=; Max-Age=0';
  });

  async function changePassword(userId: number, response: MockMutation) {
    wrapper = await mountModal(UserButtonChangePassword, {
      props: { userId },
      urqlMock: { executeMutation: response },
    });
    await wrapper.vm.$router.push('/users/1/edit');
    await getButton(wrapper, 'Change Password').trigger('click');
    await getField(wrapper, 'New Password').get('input').setValue(newPassword);
    await getButton(wrapper, 'Save').trigger('click');
    await flushPromises();
  }

  const isDialogOpen = () => wrapper.findComponent(EntityModalContent).exists();
  const getPath = () => wrapper.vm.$router.currentRoute.value.path;

  it.each([
    ['own password', me],
    ['password of another user', otherUser],
  ])('shows the error if the change of the %s fails', async (_, userId) => {
    await changePassword(userId, urqlFailure());

    expect(isDialogOpen()).toBe(true);
    expect(wrapper.getComponent(BaseGraphqlError).text()).toContain('failed');
    expect(getField(wrapper, 'New Password').get('input').element.value).toBe(
      newPassword,
    );
    expect(getPath()).toBe('/users/1/edit');
  });

  it('closes after the change of the password of another user', async () => {
    await changePassword(otherUser, success);

    expect(isDialogOpen()).toBe(false);
    expect(getPath()).toBe('/users/1/edit');
  });

  it('opens the users after the change of the own password', async () => {
    await changePassword(me, success);

    expect(getPath()).toBe('/users');
  });
});
