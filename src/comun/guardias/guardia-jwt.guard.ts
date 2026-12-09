import { AuthGuard } from '@nestjs/passport';

export class GuardiaJwt extends AuthGuard('jwt') {}
