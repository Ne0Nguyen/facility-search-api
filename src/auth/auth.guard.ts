import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { verifyToken, type User } from './mock-auth.js';
import { IS_PUBLIC } from './public.decorator.js';

/** "Bearer <token>": the scheme, whitespace, then exactly one token. */
const BEARER = /^Bearer\s+(\S+)$/i;

/**
 * Runs before every route handler and decides whether the request may continue.
 *
 * It is registered once for the whole app (see AppModule), so a new route is
 * protected by default. Only routes marked @Public() skip the check.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // 1. Is the route (or its controller) marked @Public()?
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    // 2. Read the token from the header "Authorization: Bearer <token>".
    //    The scheme name is case-insensitive (RFC 9110), so "bearer" works too.
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: User }>();
    const token = BEARER.exec(request.headers.authorization ?? '')?.[1];
    if (!token) {
      throw new UnauthorizedException('Missing bearer token');
    }

    // 3. Verify it. verifyToken() throws when the token cannot be decoded,
    //    and returns undefined when the token has no user inside.
    let user: User | undefined;
    try {
      user = await verifyToken(token);
    } catch {
      throw new UnauthorizedException('Invalid token');
    }
    if (!user?.id) {
      throw new UnauthorizedException('Invalid token');
    }

    // 4. Keep the user on the request, for handlers that need to know who is calling.
    request.user = user;
    return true;
  }
}
