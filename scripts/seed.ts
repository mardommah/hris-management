#!/usr/bin/env bun

/**
 * Database seeding script for NeoHRIS
 * Generates SQL and executes via wrangler d1
 *
 * Environment variables:
 *   SEED_PASSWORD - Default password for all created users (default: Admin123!)
 *   Example: SEED_PASSWORD=MySecurePass123! bun run scripts/seed.ts
 */

import { execSync } from 'child_process';
import { writeFileSync, unlinkSync } from 'fs';

function uuid(): string {
  return crypto.randomUUID();
}

function hashPassword(password: string): string {
  const bcrypt = require('bcryptjs');
  const salt = bcrypt.genSaltSync(10);
  return bcrypt.hashSync(password, salt);
}

function escapeSQL(value: string): string {
  return value.replace(/'/g, "''");
}

async function generateSeedSQL(): Promise<string> {
  const statements: string[] = [];

  // Read passwords from environment or use defaults for local dev only
  const defaultPassword = process.env.SEED_PASSWORD || 'Admin123!';

  // 1. SuperAdmin (without branch_id because of circular dependency)
  const superadminId = uuid();
  const superadminHash = hashPassword(defaultPassword);
  statements.push(
    `INSERT INTO users (id, email, password_hash, role, branch_id, is_active, created_at, updated_at) VALUES ('${superadminId}', 'superadmin@neohris.com', '${escapeSQL(superadminHash)}', 'superadmin', NULL, 1, ${Date.now()}, ${Date.now()});`
  );

  // 2. Branches (now superadmin exists, so we can reference it)
  const branches = [
    { id: uuid(), name: 'Jakarta Head Office', code: 'JKT001', address: 'Jl. Sudirman No. 1, Jakarta Pusat', phone: '021-12345678' },
    { id: uuid(), name: 'Surabaya Branch', code: 'SBY001', address: 'Jl. Pemuda No. 10, Surabaya', phone: '031-87654321' },
    { id: uuid(), name: 'Bandung Branch', code: 'BDG001', address: 'Jl. Asia Afrika No. 100, Bandung', phone: '022-23456789' },
  ];

  for (const b of branches) {
    statements.push(
      `INSERT INTO branches (id, name, code, address, phone, is_active, created_by, created_at, updated_at) VALUES ('${b.id}', '${escapeSQL(b.name)}', '${b.code}', '${escapeSQL(b.address)}', '${b.phone}', 1, '${superadminId}', ${Date.now()}, ${Date.now()});`
    );
  }

  // 3. Admin users (now branches exist)
  const adminHash = hashPassword(defaultPassword);
  for (const b of branches) {
    statements.push(
      `INSERT INTO users (id, email, password_hash, role, branch_id, is_active, created_at, updated_at) VALUES ('${uuid()}', 'admin.${b.code.toLowerCase()}@neohris.com', '${escapeSQL(adminHash)}', 'admin', '${b.id}', 1, ${Date.now()}, ${Date.now()});`
    );
  }

  // 4. Employees
  const empData: Record<string, Array<{code: string, name: string, position: string, gender: string}>> = {
    JKT001: [
      { code: 'JKT001001', name: 'John Doe', position: 'Manager', gender: 'male' },
      { code: 'JKT001002', name: 'Jane Smith', position: 'Supervisor', gender: 'female' },
      { code: 'JKT001003', name: 'Robert Johnson', position: 'Staff', gender: 'male' },
      { code: 'JKT001004', name: 'Sarah Williams', position: 'Staff', gender: 'female' },
      { code: 'JKT001005', name: 'Michael Brown', position: 'Staff', gender: 'male' },
    ],
    SBY001: [
      { code: 'SBY001001', name: 'David Wilson', position: 'Branch Manager', gender: 'male' },
      { code: 'SBY001002', name: 'Lisa Taylor', position: 'Supervisor', gender: 'female' },
      { code: 'SBY001003', name: 'James Miller', position: 'Staff', gender: 'male' },
      { code: 'SBY001004', name: 'Maria Garcia', position: 'Staff', gender: 'female' },
    ],
    BDG001: [
      { code: 'BDG001001', name: 'Daniel Martinez', position: 'Branch Manager', gender: 'male' },
      { code: 'BDG001002', name: 'Emily Anderson', position: 'Supervisor', gender: 'female' },
      { code: 'BDG001003', name: 'Thomas Thomas', position: 'Staff', gender: 'male' },
    ],
  };

  for (const b of branches) {
    const emps = empData[b.code] || [];
    for (const e of emps) {
      const joinDate = Date.now() - Math.floor(Math.random() * 3 * 365 * 24 * 60 * 60 * 1000);
      statements.push(
        `INSERT INTO employees (id, branch_id, employee_code, full_name, email, phone, gender, position, employment_status, join_date, leave_quota, leave_used, is_active, created_at, updated_at) VALUES ('${uuid()}', '${b.id}', '${e.code}', '${escapeSQL(e.name)}', '${e.code.toLowerCase()}@neohris.com', '08${Math.floor(Math.random() * 1000000000).toString().padStart(10, '0')}', '${e.gender}', '${e.position}', 'permanent', ${joinDate}, 12, ${Math.floor(Math.random() * 5)}, 1, ${Date.now()}, ${Date.now()});`
      );
    }
  }

  return statements.join('\n');
}

async function main() {
  console.log('🗑️  Resetting local database...');
  const dbPath = '.wrangler/state/v3/d1/miniflare-D1DatabaseObject/08680a71cc9c3b8315f1e17359a818f2e97f0090e4c5137a03ce90f2971b6950.sqlite';
  
  try {
    // Delete local database files
    execSync(`rm -f ${dbPath}*`, { stdio: 'pipe' });
    console.log('✅ Local database files deleted');
  } catch (error) {
    console.warn('⚠️  Could not delete local database files (might not exist)');
  }

  console.log('\n� Running migrations...');
  try {
    execSync('npx wrangler d1 migrations apply neohris-db', { stdio: 'inherit' });
    console.log('✅ Migrations applied');
  } catch (error) {
    console.error('❌ Failed to apply migrations');
    process.exit(1);
  }

  console.log('\n🌱 Generating seed SQL...');
  const sql = await generateSeedSQL();

  const tmpFile = '/tmp/neohris-seed.sql';
  writeFileSync(tmpFile, sql);
  
  console.log(`📄 SQL file generated: ${tmpFile}`);

  console.log('\n� Executing seed...');
  const isRemote = process.argv.includes('--remote');
  const remoteFlag = isRemote ? ' --remote' : '';
  try {
    execSync(`npx wrangler d1 execute neohris-db --file=${tmpFile}${remoteFlag}`, { stdio: 'inherit' });
    console.log('\n✅ Database seeding completed!');
    console.log('\n📊 Summary:');
    console.log('   SuperAdmin: 1 (superadmin@neohris.com)');
    console.log('   Branches: 3');
    console.log('   Admin Users: 3');
    console.log('   Employees: 12');
  } catch (error) {
    console.error('\n❌ Seeding failed');
    console.log(`\n💡 You can inspect the SQL file at: ${tmpFile}`);
    process.exit(1);
  } finally {
    // Clean up temp file
    try {
      unlinkSync(tmpFile);
    } catch (e) {
      // Ignore cleanup errors
    }
  }
}

main();
