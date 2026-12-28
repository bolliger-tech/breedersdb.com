import {
  ChangePasswordMutation,
  UserQueryByEmail,
  type UserQueryByEmailResponse,
} from '../queries';
import { hashAndSaltPassword } from './crypto';
import { ErrorWithStatus, LookupError } from './errors';
import { fetchGraphQL } from './fetch';
import { validatePassword } from './validation';

export async function getUserByEmail(emailAddress: string) {
  const result = await fetchGraphQL({
    query: UserQueryByEmail,
    variables: { email: emailAddress },
  });
  if (result.errors) {
    throw new LookupError('Failed to look up the user');
  }

  const user = (result.data as UserQueryByEmailResponse).users[0];
  if (!user) {
    throw new ErrorWithStatus(404, 'Not Found: User not found');
  }
  return user;
}

export async function updateUserPassword({
  userId,
  password,
}: {
  userId: number;
  password: string;
}) {
  validatePassword(password);
  const passwordHash = await hashAndSaltPassword(password);

  const data = await fetchGraphQL({
    query: ChangePasswordMutation,
    variables: {
      user_id: userId,
      password_hash: passwordHash,
    },
  });
  if (data.errors) {
    const firstError = data.errors[0];
    throw new ErrorWithStatus(400, firstError.message);
  }
  return data.data.update_users_by_pk.id as number;
}
