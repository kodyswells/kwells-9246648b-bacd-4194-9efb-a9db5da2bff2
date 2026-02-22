import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Controller('auth')
export class WhoAmIController {
  @UseGuards(AuthGuard('jwt'))
  @Get('whoami')
  whoami(@Req() req: any) {
    return req.user; // comes from JwtStrategy.validate()
  }
}