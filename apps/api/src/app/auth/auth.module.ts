import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';

import { User } from '../entities/user.entity';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './jwt.strategy';
import { WhoAmIController } from './whoami.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([User]),
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const expiresInSeconds = Number(
          config.get<string>('JWT_EXPIRES_IN_SECONDS') ?? '3600'
        );

        return {
          secret: config.get<string>('JWT_SECRET') ?? 'dev-secret',
          signOptions: { expiresIn: expiresInSeconds },
        };
      },
    }),
  ],
  controllers: [AuthController, WhoAmIController],
  providers: [AuthService, JwtStrategy],
})
export class AuthModule {}