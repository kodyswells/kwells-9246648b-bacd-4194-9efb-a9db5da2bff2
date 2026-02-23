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

  // Orgs:
  // ParentOrg
  //  └─ ChildOrg
  // OtherOrg (unrelated)

  let parentOrg = await orgRepo.findOne({ where: { name: 'ParentOrg' } });
  if (!parentOrg) {
    parentOrg = orgRepo.create({ name: 'ParentOrg' });
    await orgRepo.save(parentOrg);
  }

  let childOrg = await orgRepo.findOne({ where: { name: 'ChildOrg' } });
  if (!childOrg) {
    childOrg = orgRepo.create({ name: 'ChildOrg', parentId: parentOrg.id });
    await orgRepo.save(childOrg);
  } else if (childOrg.parentId !== parentOrg.id) {
    childOrg.parentId = parentOrg.id;
    await orgRepo.save(childOrg);
  }

  let otherOrg = await orgRepo.findOne({ where: { name: 'OtherOrg' } });
  if (!otherOrg) {
    otherOrg = orgRepo.create({ name: 'OtherOrg' });
    await orgRepo.save(otherOrg);
  }

  async function ensureUser(params: {
    email: string;
    password: string;
    role: Role;
    organization: Organization;
  }) {
    const existing = await userRepo.findOne({ where: { email: params.email } });
    if (existing) return;

    const hash = await bcrypt.hash(params.password, 12);
    await userRepo.save(
      userRepo.create({
        email: params.email,
        passwordHash: hash,
        role: params.role,
        organization: params.organization,
      }),
    );
    Logger.log(`Seeded user ${params.email} (${params.role})`);
  }

  // Seed users (Password123!)
  await ensureUser({
    email: 'owner@example.com',
    password: 'Password123!',
    role: Role.OWNER,
    organization: parentOrg,
  });

  await ensureUser({
    email: 'admin@example.com',
    password: 'Password123!',
    role: Role.ADMIN,
    organization: parentOrg,
  });

  await ensureUser({
    email: 'viewer@example.com',
    password: 'Password123!',
    role: Role.VIEWER,
    organization: parentOrg,
  });

  await ensureUser({
    email: 'childadmin@example.com',
    password: 'Password123!',
    role: Role.ADMIN,
    organization: childOrg,
  });

  await ensureUser({
    email: 'otheradmin@example.com',
    password: 'Password123!',
    role: Role.ADMIN,
    organization: otherOrg,
  });

  // ---------- END DEV SEED ----------

  const port = process.env.PORT || 3000;
  await app.listen(port);

  Logger.log(
    `🚀 Application is running on: http://localhost:${port}/${globalPrefix}`,
  );
}

bootstrap();