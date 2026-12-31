export const users = {
  title: 'User | Users',

  searchPlaceholder: 'Search by email',

  fields: {
    email: 'Email',
    locale: 'Locale',
    failedSigninAttempts: 'Failed signin attempts',
    lastSignin: 'Last signin',
    lastSeen: 'Last seen',
    password: 'Password',
    newPassword: 'New Password',
  },

  validation: {
    invalidEmail: 'Invalid email address',
    invalidPassword:
      'Make the password longer or more complex. (8 characters if: uppercase+lowercase+number+special character, 12 characters if: uppercase+lowercase+number, 32 characters otherwise)',
    emailNotUnique:
      'There is already an account with this email address. Please use the existing account.',
  },

  deleteConfirmation: 'Are you sure you want to delete this user?',
  changePassword: 'Change Password',

  changePasswordWarning: {
    logoutMe:
      'Changing the password will immediately log you out on all devices, including this one.',
    logoutOthers:
      'Changing the password will immediately log out the user on all devices.',
    keepPatMe:
      'Your personal access tokens stay valid. If others may know one of them, delete it separately.',
    keepPatOthers:
      'The personal access tokens of this user stay valid. If others may know one of them, the user must delete it.',
  },
  changePasswordDeleteTokens: {
    label: 'Also delete all personal access tokens',
    hint: 'Select this if one of the tokens may have fallen into the wrong hands. All scripts and tools that use a token lose access immediately.',
  },
};
