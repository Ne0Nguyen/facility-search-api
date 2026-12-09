import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from './auth.guard.js';

/** A mock-format token (header.payload.signature) carrying `payload`. */
const tokenWith = (payload: unknown) =>
  `header.${btoa(JSON.stringify(payload))}.signature`;

const contextFor = (authorization?: string) => {
  const request: { headers: { authorization?: string }; user?: unknown } = {
    headers: { authorization },
  };
  const context = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, request };
};

const guardWith = (isPublic: boolean) =>
  new AuthGuard({
    getAllAndOverride: () => isPublic,
  } as unknown as Reflector);

describe('AuthGuard', () => {
  const user = { id: 'user-123', email: 'jane@example.com' };

  it('lets a @Public() route through without a token', async () => {
    await expect(
      guardWith(true).canActivate(contextFor().context),
    ).resolves.toBe(true);
  });

  it('accepts a valid token and puts the user on the request', async () => {
    const { context, request } = contextFor(`Bearer ${tokenWith({ user })}`);

    await expect(guardWith(false).canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual(user);
  });

  it('accepts the scheme name in any case', async () => {
    const { context } = contextFor(`bearer ${tokenWith({ user })}`);

    await expect(guardWith(false).canActivate(context)).resolves.toBe(true);
  });

  it.each([
    ['no header', undefined],
    ['text after the token', `Bearer ${tokenWith({ user })} extra`],
    ['another scheme', `Basic ${tokenWith({ user })}`],
    ['the scheme alone', 'Bearer'],
  ])('refuses %s as a missing bearer token', async (_, header) => {
    await expect(
      guardWith(false).canActivate(contextFor(header).context),
    ).rejects.toThrow(new UnauthorizedException('Missing bearer token'));
  });

  it.each([
    ['cannot be decoded', 'not-a-real-token'],
    ['decodes but has no user', tokenWith({ exp: 0 })],
    ['has a user without an id', tokenWith({ user: { email: 'x@y.z' } })],
  ])('refuses a token that %s', async (_, token) => {
    await expect(
      guardWith(false).canActivate(contextFor(`Bearer ${token}`).context),
    ).rejects.toThrow(new UnauthorizedException('Invalid token'));
  });
});
