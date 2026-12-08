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
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: User }>();
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    if (type !== 'Bearer' || !token) {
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
