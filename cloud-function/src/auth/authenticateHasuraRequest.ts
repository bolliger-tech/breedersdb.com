import * as ff from '@google-cloud/functions-framework';
import { authenticateUser } from './authenticateUser';

// a stale cookie must not lock users out: it is HttpOnly, so only a successful
// response can remove or replace it
const OPERATIONS_ALLOWED_WITH_INVALID_COOKIE = [
  'SignIn',
  'SendPasswordResetMail',
  'ResetPassword',
];

// authentication hook for hasura: decides if a request to hasura is allowed
// https://hasura.io/docs/latest/auth/authentication/unauthenticated-access/
export async function authenticateHasuraRequest(
  req: ff.Request,
  res: ff.Response,
) {
  const requestCookies = req.body.headers.Cookie || req.body.headers.cookie;
  const authorization =
    req.body.headers.Authorization || req.body.headers.authorization;
  const operationName = req.body.request?.operationName;

  const auth = await authenticateUser(requestCookies, authorization, res);

  if (auth.status === 'lookup-failed') {
    return res.status(503).send('Service Unavailable');
  }

  if (
    auth.status === 'invalid-pat' ||
    (auth.status === 'invalid-cookie' &&
      !OPERATIONS_ALLOWED_WITH_INVALID_COOKIE.includes(operationName))
  ) {
    // unfortunately, the Set-Cookie header is only forwarded by hasura
    // in the success case (200), not in the error case (401), so we can't
    // clear the cookie here
    return res.status(401).send('Unauthorized: Invalid token!');
  }

  if (auth.status !== 'authenticated') {
    return res.send({
      'X-Hasura-Role': 'public',
    });
  }

  return res.send({
    'X-Hasura-User-Id': auth.userId.toString(),
    'X-Hasura-Role': 'user',
  });
}
