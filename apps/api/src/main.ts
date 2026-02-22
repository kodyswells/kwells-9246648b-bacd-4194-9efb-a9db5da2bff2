/**
 * This is not a production server yet!
 * This is only a minimal backend to get started.
 */

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';

import { AppModule } from './app/app.module';
import { Organization } from './app/entities/organization.entity';
import { User } from './app/entities/user.entity';
import { Role } from '@kwells/data';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const globalPrefix = 'api';
  app.setGlobalPrefix(globalPrefix);

  // ---------- DEV SEED ----------
  const dataSource = app.get(DataSource);
  const orgRepo = dataSource.getRepository(Organization);
  const userRepo = dataSource.getRepository(User);

  let org = await orgRepo.findOne({ where: { name: 'ParentOrg' } });
  if (!org) {
    org = orgRepo.create({ name: 'ParentOrg' });
    await orgRepo.save(org);
  }

  const existing = await userRepo.findOne({
    where: { email: 'owner@example.com' },
  });

  if (!existing) {
    const hash = await bcrypt.hash('Password123!', 12);

    await userRepo.save(
      userRepo.create({
        email: 'owner@example.com',
        passwordHash: hash,
        role: Role.OWNER,
        organization: org,
      }),
    );

    Logger.log('Seeded default OWNER user');
  }
  // ---------- END DEV SEED ----------

  const port = process.env.PORT || 3000;
  await app.listen(port);

  Logger.log(
    `🚀 Application is running on: http://localhost:${port}/${globalPrefix}`,
  );
}

bootstrap();