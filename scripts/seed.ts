#!/usr/bin/env bun

/**
 * Database seeding script for NeoHRIS
 * This script populates the database with initial data for development
 */

import { drizzle } from 'drizzle-orm/d1';
import { sql } from 'drizzle-orm';
import * as schema from '../src/server/db/schema';

// Helper function to hash password
async function hashPassword(password: string): Promise<string> {
  const bcrypt = await import('bcryptjs');
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

async function seed() {
  console.log('🌱 Starting database seeding...');
  
  try {
    // Get database from environment (for Cloudflare Workers)
    // In development, we'll use a local SQLite database
    const db = drizzle({
      schema,
      driver: 'sqlite',
      connection: { filename: './neohris-dev.db' }
    });
    
    // Clear existing data (optional)
    console.log('🧹 Clearing existing data...');
    await db.delete(schema.leaveHistory);
    await db.delete(schema.leaveRequests);
    await db.delete(schema.employees);
    await db.delete(schema.branches);
    await db.delete(schema.users);
    
    // 1. Create SuperAdmin user
    console.log('👤 Creating SuperAdmin user...');
    const superadminPassword = await hashPassword('Admin123!');
    const [superadmin] = await db.insert(schema.users).values({
      id: '00000000-0000-0000-0000-000000000001',
      email: 'superadmin@neohris.com',
      passwordHash: superadminPassword,
      role: 'superadmin',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    }).returning();
    
    // 2. Create branches
    console.log('🏢 Creating branches...');
    const branches = [
      {
        id: '00000000-0000-0000-0000-000000000002',
        name: 'Jakarta Head Office',
        code: 'JKT001',
        address: 'Jl. Sudirman No. 1, Jakarta Pusat',
        phone: '021-12345678',
        isActive: true,
        createdBy: superadmin.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: '00000000-0000-0000-0000-000000000003',
        name: 'Surabaya Branch',
        code: 'SBY001',
        address: 'Jl. Pemuda No. 10, Surabaya',
        phone: '031-87654321',
        isActive: true,
        createdBy: superadmin.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: '00000000-0000-0000-0000-000000000004',
        name: 'Bandung Branch',
        code: 'BDG001',
        address: 'Jl. Asia Afrika No. 100, Bandung',
        phone: '022-23456789',
        isActive: true,
        createdBy: superadmin.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
    
    const insertedBranches = await db.insert(schema.branches).values(branches).returning();
    
    // 3. Create admin users for each branch
    console.log('👥 Creating admin users for branches...');
    const adminUsers = [];
    
    for (const branch of insertedBranches) {
      const password = await hashPassword('Admin123!');
      adminUsers.push({
        email: `admin.${branch.code.toLowerCase()}@neohris.com`,
        passwordHash: password,
        role: 'admin',
        branchId: branch.id,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
    
    await db.insert(schema.users).values(adminUsers);
    
    // 4. Create employees for each branch
    console.log('👨‍💼 Creating employees...');
    const employees = [];
    
    const branchEmployees = {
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
    
    let employeeIndex = 1;
    for (const branch of insertedBranches) {
      const branchCode = branch.code;
      const branchEmployeesList = branchEmployees[branchCode as keyof typeof branchEmployees] || [];
      
      for (const emp of branchEmployeesList) {
        const email = `${emp.code.toLowerCase()}@neohris.com`;
        const joinDate = new Date();
        joinDate.setFullYear(joinDate.getFullYear() - Math.floor(Math.random() * 3)); // 0-2 years ago
        
        employees.push({
          id: `00000000-0000-0000-0000-0000000${employeeIndex.toString().padStart(3, '0')}`,
          branchId: branch.id,
          employeeCode: emp.code,
          fullName: emp.name,
          email,
          phone: `08${Math.floor(Math.random() * 1000000000).toString().padStart(10, '0')}`,
          gender: emp.gender,
          position: emp.position,
          employmentStatus: 'permanent',
          joinDate,
          leaveQuota: 12,
          leaveUsed: Math.floor(Math.random() * 5), // 0-4 days used
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        
        employeeIndex++;
      }
    }
    
    await db.insert(schema.employees).values(employees);
    
    // 5. Create sample leave requests
    console.log('📅 Creating sample leave requests...');
    const insertedEmployees = await db.select().from(schema.employees);
    
    const leaveRequests = [];
    const leaveReasons = [
      'Annual leave',
      'Sick leave',
      'Family matters',
      'Personal leave',
      'Wedding',
      'Medical checkup',
      'Holiday',
    ];
    
    const statuses: Array<'pending' | 'approved' | 'rejected'> = ['pending', 'approved', 'rejected'];
    
    for (let i = 0; i < 10; i++) {
      const employee = insertedEmployees[Math.floor(Math.random() * insertedEmployees.length)];
      const startDate = new Date();
      startDate.setDate(startDate.getDate() + Math.floor(Math.random() * 30) + 1); // 1-30 days from now
      
      const endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + Math.floor(Math.random() * 5) + 1); // 1-5 days duration
      
      const status = statuses[Math.floor(Math.random() * statuses.length)];
      
      leaveRequests.push({
        employeeId: employee.id,
        branchId: employee.branchId,
        startDate,
        endDate,
        totalDays: Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 3600 * 24)) + 1,
        reason: leaveReasons[Math.floor(Math.random() * leaveReasons.length)],
        status,
        submittedAt: new Date(),
        reviewedAt: status !== 'pending' ? new Date() : null,
        reviewedBy: status !== 'pending' ? superadmin.id : null,
        rejectionReason: status === 'rejected' ? 'Insufficient documentation' : null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
    
    await db.insert(schema.leaveRequests).values(leaveRequests);
    
    console.log('✅ Database seeding completed successfully!');
    console.log('\n📊 Seeding Summary:');
    console.log(`   SuperAdmin: 1 user (superadmin@neohris.com / Admin123!)`);
    console.log(`   Branches: ${insertedBranches.length}`);
    console.log(`   Admin Users: ${adminUsers.length}`);
    console.log(`   Employees: ${employees.length}`);
    console.log(`   Leave Requests: ${leaveRequests.length}`);
    console.log('\n🔑 Default Credentials:');
    console.log('   SuperAdmin: superadmin@neohris.com / Admin123!');
    console.log('   Admin Jakarta: admin.jkt001@neohris.com / Admin123!');
    console.log('   Admin Surabaya: admin.sby001@neohris.com / Admin123!');
    console.log('   Admin Bandung: admin.bdg001@neohris.com / Admin123!');
    
  } catch (error) {
    console.error('❌ Database seeding failed:', error);
    process.exit(1);
  }
}

// Run seeding
if (import.meta.main) {
  seed();
}

export { seed };