import {
  Body,
  Controller,
  HttpCode,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { z } from 'zod';
import { login } from './mock-auth.js';
import { Public } from './public.decorator.js';

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});
type LoginBody = z.infer<typeof loginSchema>;

/** The response of POST /auth/login, for Swagger. Mirrors mock-auth's types. */
const loginResponseSchema = z.object({
  token: z.string(),
  user: z.object({
    id: z.string(),
    email: z.string(),
    name: z.string(),
    membershipType: z.enum(['basic', 'premium', 'elite']),
    memberSince: z.string(),
  }),
});

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  /**
   * POST /auth/login - returns a token to use on the other routes.
   *
   * It calls the provided mock: any email works, and the password "error"
   * simulates wrong credentials.
   */
  @Public()
  @Post('login')
  @HttpCode(200) // POST answers 201 Created by default; a login creates nothing
  @ApiOperation({ summary: 'Sign in (mock) and get a bearer token' })
  @ApiOkResponse({
    description: 'Signed in',
    standardSchema: loginResponseSchema,
  })
  @ApiBadRequestResponse({ description: 'Invalid email or empty password' })
  @ApiUnauthorizedResponse({ description: 'Wrong credentials' })
  @ApiTooManyRequestsResponse({
    description: 'Rate limit reached; see the Retry-After header',
  })
  async login(@Body({ schema: loginSchema }) body: LoginBody) {
    try {
      return await login(body.email, body.password);
    } catch {
      throw new UnauthorizedException('Invalid credentials');
    }
  }
}
