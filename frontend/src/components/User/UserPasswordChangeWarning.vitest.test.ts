import { describe, expect, it } from 'vitest';
import UserPasswordChangeWarning from './UserPasswordChangeWarning.vue';
import { addQuasarPlugins, mount } from 'src/utils/testHelpers';

addQuasarPlugins();

describe('UserPasswordChangeWarning', () => {
  it.each([
    [
      true,
      'Changing the password will immediately log you out on all devices, including this one.',
    ],
    [
      false,
      'Changing the password will immediately log out the user on all devices.',
    ],
  ])('only warns about the sign-out (own password: %s)', (isMe, message) => {
    const warning = mount(UserPasswordChangeWarning, { props: { isMe } });
    expect(warning.get('.col').text()).toBe(message);
  });
});
