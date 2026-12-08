import { AuthGuard } from '@nestjs/passport';

export class GuardiaLocal extends AuthGuard('local') {}
