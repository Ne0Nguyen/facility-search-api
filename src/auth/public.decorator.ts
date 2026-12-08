import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';

/** Put @Public() on a route or controller that must work without a token. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
