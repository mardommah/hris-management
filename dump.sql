PRAGMA foreign_keys=OFF;
PRAGMA defer_foreign_keys=TRUE;
CREATE TABLE d1_migrations(
		id         INTEGER PRIMARY KEY AUTOINCREMENT,
		name       TEXT UNIQUE,
		applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(1,'0000_cheerful_donald_blake.sql','2026-09-06 13:38:30');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(2,'0001_common_agent_brand.sql','2026-09-06 14:20:41');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(3,'0002_swift_shadow_king.sql','2026-09-06 14:20:42');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(4,'0003_fix_leave_indexes.sql','2026-09-08 02:39:31');
INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES(5,'0004_fix_employee_email_index.sql','2026-09-08 02:47:36');
CREATE TABLE `branches` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`code` text NOT NULL,
	`address` text NOT NULL,
	`phone` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`created_by` text NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
INSERT INTO "branches" ("id","name","code","address","phone","is_active","created_at","updated_at","created_by") VALUES('df7a3d39-d2b9-4515-8e32-cb75b2da1e3d','BANDANG','JKT001','Jl. Sudirman No. 1, Jakarta Pusat','021-12345678',1,1788704469301,1788879194,'2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef');
INSERT INTO "branches" ("id","name","code","address","phone","is_active","created_at","updated_at","created_by") VALUES('2ab7c902-d400-4928-96f7-5bddf52f6240','ALAUDDIN','BDG001','alauddin','022-23456789',1,1788704469301,1788880011,'2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef');
INSERT INTO "branches" ("id","name","code","address","phone","is_active","created_at","updated_at","created_by") VALUES('55677212-eaa9-41bc-8aa8-5a1fe50ead6f','PERINTIS 7','SKG001','PERINTIS','-',1,1788754517,1788754517,'08708411-5e4c-4c64-8f1f-c615c47b14a7');
INSERT INTO "branches" ("id","name","code","address","phone","is_active","created_at","updated_at","created_by") VALUES('f1c34fc6-802e-4afb-bdb6-4d356b348f08','GOA RIA','SKG18','GOA RIA 1','1234',1,1788880103,1788880127,'cac2da5d-cb56-4c26-a4e6-5310fcbe6fea');
CREATE TABLE `employees` (
	`id` text PRIMARY KEY NOT NULL,
	`branch_id` text NOT NULL,
	`employee_code` text NOT NULL,
	`full_name` text NOT NULL,
	`email` text NOT NULL,
	`phone` text NOT NULL,
	`gender` text NOT NULL,
	`position` text NOT NULL,
	`employment_status` text NOT NULL,
	`join_date` integer NOT NULL,
	`leave_quota` integer DEFAULT 12 NOT NULL,
	`leave_used` integer DEFAULT 0 NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`branch_id`) REFERENCES `branches`(`id`) ON UPDATE no action ON DELETE no action
);
INSERT INTO "employees" ("id","branch_id","employee_code","full_name","email","phone","gender","position","employment_status","join_date","leave_quota","leave_used","is_active","created_at","updated_at") VALUES('f810566b-1a19-4612-9895-c8ffa03071c5','df7a3d39-d2b9-4515-8e32-cb75b2da1e3d','JKT001001','John Dick','jkt001001@neohris.com','080634273389','male','Manager','parttime',1779793430400,12,3,1,1788704469371,1788885227);
INSERT INTO "employees" ("id","branch_id","employee_code","full_name","email","phone","gender","position","employment_status","join_date","leave_quota","leave_used","is_active","created_at","updated_at") VALUES('7e4bf13e-871e-4525-a2b4-57b06b7711a0','55677212-eaa9-41bc-8aa8-5a1fe50ead6f','sig','andriawan','ada@gmail.com','123','male','hrd','pkwt',1788739200,12,0,1,1788755884,1788755884);
INSERT INTO "employees" ("id","branch_id","employee_code","full_name","email","phone","gender","position","employment_status","join_date","leave_quota","leave_used","is_active","created_at","updated_at") VALUES('1456fc28-ac8c-4821-a6a0-0fe8b180a43b','55677212-eaa9-41bc-8aa8-5a1fe50ead6f','SIG123','ANDRY','adnry1232@gmail.com','0823','male','STAFF','pkwt',1788739200,12,4,1,1788772569,1788885870);
INSERT INTO "employees" ("id","branch_id","employee_code","full_name","email","phone","gender","position","employment_status","join_date","leave_quota","leave_used","is_active","created_at","updated_at") VALUES('65f547d0-0e1e-4374-b9db-e6a4faab1f3b','df7a3d39-d2b9-4515-8e32-cb75b2da1e3d','asdasds','Jojo','testtiing21@gmail.com','087891872912','male','Chef','pkwtt',1771286400,12,0,1,1788835430,1788837227);
INSERT INTO "employees" ("id","branch_id","employee_code","full_name","email","phone","gender","position","employment_status","join_date","leave_quota","leave_used","is_active","created_at","updated_at") VALUES('6df2ee16-f742-42b7-905a-0ab13c62bdda','df7a3d39-d2b9-4515-8e32-cb75b2da1e3d','6561276','alex','alex1212@gmail.com','087991212','male','Kasir','pkwtt',1788825600,12,1,1,1788837313,1788844442);
INSERT INTO "employees" ("id","branch_id","employee_code","full_name","email","phone","gender","position","employment_status","join_date","leave_quota","leave_used","is_active","created_at","updated_at") VALUES('d80f5a09-f95d-4ee6-b99f-98d1880394ac','2ab7c902-d400-4928-96f7-5bddf52f6240','SIG123321','RIO','rio@gmail.com','123','male','leader','pkwtt',1788825600,12,3,1,1788879304,1788886215);
INSERT INTO "employees" ("id","branch_id","employee_code","full_name","email","phone","gender","position","employment_status","join_date","leave_quota","leave_used","is_active","created_at","updated_at") VALUES('15b15b88-8600-4c5d-9ee8-fcf50b6b0db5','f1c34fc6-802e-4afb-bdb6-4d356b348f08','ARA1123','ARA','andriawanwahid10@gmail.com','12345','female','kasir','pkwt',1788825600,0,0,1,1788880180,1788880180);
INSERT INTO "employees" ("id","branch_id","employee_code","full_name","email","phone","gender","position","employment_status","join_date","leave_quota","leave_used","is_active","created_at","updated_at") VALUES('62054caa-8670-41a2-95b3-fbff5cd1a007','2ab7c902-d400-4928-96f7-5bddf52f6240','sig123457','bran','andriawanwahid@gmail.com','890890','female','klo','trainee',1788825600,0,0,1,1788886002,1788886002);
INSERT INTO "employees" ("id","branch_id","employee_code","full_name","email","phone","gender","position","employment_status","join_date","leave_quota","leave_used","is_active","created_at","updated_at") VALUES('279bef76-3d2f-4398-9e10-27ddbc0ea675','2ab7c902-d400-4928-96f7-5bddf52f6240','111','a1','a1@gmail.com','123','male','ro','pkwtt',1788825600,12,0,1,1788886347,1788886347);
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`role` text NOT NULL,
	`branch_id` text,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`branch_id`) REFERENCES `branches`(`id`) ON UPDATE no action ON DELETE no action
);
INSERT INTO "users" ("id","email","password_hash","role","branch_id","is_active","created_at","updated_at") VALUES('2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef','superadmin@neohris.com','$2b$10$cOj8DVNPsEo610gx0HHQ9O39b.NBLnrrB8aM1M4Nvx8zu1r1Z1sgy','superadmin',NULL,1,1788704469301,1788704469301);
INSERT INTO "users" ("id","email","password_hash","role","branch_id","is_active","created_at","updated_at") VALUES('08708411-5e4c-4c64-8f1f-c615c47b14a7','admin.jkt001@neohris.com','pbkdf2:100000:21c502d2c88fd24796b9805d95df051f:b1570fd3e0997cc34afc7f713c6c04a14fd3f8d5cc5a4a79aa4b0197507b81de','admin','df7a3d39-d2b9-4515-8e32-cb75b2da1e3d',1,1788704469371,1788750495);
INSERT INTO "users" ("id","email","password_hash","role","branch_id","is_active","created_at","updated_at") VALUES('f0bbf603-3198-47e0-83e9-cbb030b6e52f','andriawanwahid10@gmail.com','pbkdf2:100000:c6221a9019a9cb87b1efb84a3716a6a8:af146f37920555cbf8344b2cce7fc3062d878c20942634b5e56bceeada6f8f16','admin','2ab7c902-d400-4928-96f7-5bddf52f6240',1,1788773211,1788886093);
INSERT INTO "users" ("id","email","password_hash","role","branch_id","is_active","created_at","updated_at") VALUES('cac2da5d-cb56-4c26-a4e6-5310fcbe6fea','andri@hris.com','pbkdf2:100000:0e6057eb5ea0a96043b2f11dd4eae8fa:2d9644f3c3f011c4ee0c2e173b69199846048244fc576a1ec3c2928e92fc5bd9','superadmin',NULL,1,1788879936,1788880529);
CREATE TABLE `leave_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`start_date` integer NOT NULL,
	`end_date` integer NOT NULL,
	`total_days` integer NOT NULL,
	`reason` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`submitted_at` integer NOT NULL,
	`reviewed_at` integer,
	`reviewed_by` text,
	`rejection_reason` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`branch_id`) REFERENCES `branches`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
INSERT INTO "leave_requests" ("id","employee_id","branch_id","start_date","end_date","total_days","reason","status","submitted_at","reviewed_at","reviewed_by","rejection_reason","created_at","updated_at") VALUES('e41fd85d-4113-4912-9c9f-69e01c053c55','f810566b-1a19-4612-9895-c8ffa03071c5','df7a3d39-d2b9-4515-8e32-cb75b2da1e3d',1788825600,1788825600,1,'acara keluarga','approved',1788751608,1788753655,'2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef',NULL,1788751608,1788753655);
INSERT INTO "leave_requests" ("id","employee_id","branch_id","start_date","end_date","total_days","reason","status","submitted_at","reviewed_at","reviewed_by","rejection_reason","created_at","updated_at") VALUES('2b45f843-8eb9-446a-a4d3-4f34082780da','6df2ee16-f742-42b7-905a-0ab13c62bdda','df7a3d39-d2b9-4515-8e32-cb75b2da1e3d',1788825600,1788825600,1,'ke mesir','rejected',1788837447,1788837461,'2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef','tidak manuk akal',1788837447,1788837461);
INSERT INTO "leave_requests" ("id","employee_id","branch_id","start_date","end_date","total_days","reason","status","submitted_at","reviewed_at","reviewed_by","rejection_reason","created_at","updated_at") VALUES('2ef71ba8-bab3-4363-a7a5-3369d5a890dd','6df2ee16-f742-42b7-905a-0ab13c62bdda','df7a3d39-d2b9-4515-8e32-cb75b2da1e3d',1788825600,1788825600,1,'ke mekkah','approved',1788839416,1788844442,'2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef',NULL,1788839416,1788844442);
INSERT INTO "leave_requests" ("id","employee_id","branch_id","start_date","end_date","total_days","reason","status","submitted_at","reviewed_at","reviewed_by","rejection_reason","created_at","updated_at") VALUES('b90c2935-0cb0-4f3c-95dd-49dc40a9ec7f','d80f5a09-f95d-4ee6-b99f-98d1880394ac','2ab7c902-d400-4928-96f7-5bddf52f6240',1788912000,1788912000,1,'rio','approved',1788879331,1788879337,'2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef',NULL,1788879331,1788879337);
INSERT INTO "leave_requests" ("id","employee_id","branch_id","start_date","end_date","total_days","reason","status","submitted_at","reviewed_at","reviewed_by","rejection_reason","created_at","updated_at") VALUES('a92e1b6b-e6f4-46d0-bedf-ec8958b1838e','f810566b-1a19-4612-9895-c8ffa03071c5','df7a3d39-d2b9-4515-8e32-cb75b2da1e3d',1788912000,1788998400,2,'acara keluarga','approved',1788883969,1788885227,'2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef',NULL,1788883969,1788885227);
INSERT INTO "leave_requests" ("id","employee_id","branch_id","start_date","end_date","total_days","reason","status","submitted_at","reviewed_at","reviewed_by","rejection_reason","created_at","updated_at") VALUES('a1c215ff-9b59-49f4-9330-372a499b663a','d80f5a09-f95d-4ee6-b99f-98d1880394ac','2ab7c902-d400-4928-96f7-5bddf52f6240',1788998400,1788998400,1,'test aja','approved',1788885780,1788885808,'2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef',NULL,1788885780,1788885808);
INSERT INTO "leave_requests" ("id","employee_id","branch_id","start_date","end_date","total_days","reason","status","submitted_at","reviewed_at","reviewed_by","rejection_reason","created_at","updated_at") VALUES('c1322c4b-8fc2-4166-9c4a-93b2e87cc6bb','1456fc28-ac8c-4821-a6a0-0fe8b180a43b','55677212-eaa9-41bc-8aa8-5a1fe50ead6f',1788998400,1788998400,1,'hi','approved',1788885797,1788885804,'2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef',NULL,1788885797,1788885804);
INSERT INTO "leave_requests" ("id","employee_id","branch_id","start_date","end_date","total_days","reason","status","submitted_at","reviewed_at","reviewed_by","rejection_reason","created_at","updated_at") VALUES('7f0a3cf1-40b4-4aec-a874-2281f762f377','1456fc28-ac8c-4821-a6a0-0fe8b180a43b','55677212-eaa9-41bc-8aa8-5a1fe50ead6f',1788998400,1789084800,2,'ko','approved',1788885835,1788885843,'2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef',NULL,1788885835,1788885843);
INSERT INTO "leave_requests" ("id","employee_id","branch_id","start_date","end_date","total_days","reason","status","submitted_at","reviewed_at","reviewed_by","rejection_reason","created_at","updated_at") VALUES('c080995d-3c0c-4e37-9c77-38d319678767','1456fc28-ac8c-4821-a6a0-0fe8b180a43b','55677212-eaa9-41bc-8aa8-5a1fe50ead6f',1788998400,1788998400,1,'ko','approved',1788885862,1788885870,'2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef',NULL,1788885862,1788885870);
INSERT INTO "leave_requests" ("id","employee_id","branch_id","start_date","end_date","total_days","reason","status","submitted_at","reviewed_at","reviewed_by","rejection_reason","created_at","updated_at") VALUES('50eabad8-b500-4fe7-97ee-c7e51110bf81','d80f5a09-f95d-4ee6-b99f-98d1880394ac','2ab7c902-d400-4928-96f7-5bddf52f6240',1788912000,1788912000,1,'tes','approved',1788886170,1788886215,'2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef',NULL,1788886170,1788886215);
CREATE TABLE `leave_history` (
	`id` text PRIMARY KEY NOT NULL,
	`leave_request_id` text NOT NULL,
	`status` text NOT NULL,
	`changed_by` text NOT NULL,
	`notes` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`leave_request_id`) REFERENCES `leave_requests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`changed_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('f38bd17e-cbaf-434b-8572-ad5a05ab1532','e41fd85d-4113-4912-9c9f-69e01c053c55','approved','2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef','Pengajuan cuti disetujui',1788753655);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('317b6514-ea13-4f76-977a-e75d57ff02ca','2b45f843-8eb9-446a-a4d3-4f34082780da','submitted','08708411-5e4c-4c64-8f1f-c615c47b14a7','Pengajuan cuti dibuat',1788837447);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('c637e4cc-1853-4617-bafa-3b42790c1e04','2b45f843-8eb9-446a-a4d3-4f34082780da','rejected','2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef','tidak manuk akal',1788837461);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('674b14ff-01ec-457c-9e76-0fba89cf02c6','2ef71ba8-bab3-4363-a7a5-3369d5a890dd','submitted','08708411-5e4c-4c64-8f1f-c615c47b14a7','Pengajuan cuti dibuat',1788839416);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('7c2a3efa-3eeb-4a3b-97da-eef043fa4c5d','2ef71ba8-bab3-4363-a7a5-3369d5a890dd','approved','2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef','Pengajuan cuti disetujui',1788844442);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('8e02c06a-5eca-41d9-9674-72f92ffe2f0b','b90c2935-0cb0-4f3c-95dd-49dc40a9ec7f','submitted','2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef','Pengajuan cuti dibuat',1788879331);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('9e3b3335-d78e-43be-b4d5-6c4453106a51','b90c2935-0cb0-4f3c-95dd-49dc40a9ec7f','approved','2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef','Pengajuan cuti disetujui',1788879337);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('facc566f-118f-48cc-adea-18cce5d23138','a92e1b6b-e6f4-46d0-bedf-ec8958b1838e','submitted','2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef','Pengajuan cuti dibuat',1788883969);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('9bab1011-161c-4af1-bfe2-f2f681285ad3','a92e1b6b-e6f4-46d0-bedf-ec8958b1838e','approved','2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef','Pengajuan cuti disetujui',1788885227);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('3373d009-1e44-4201-906a-3957651f69ed','a1c215ff-9b59-49f4-9330-372a499b663a','submitted','2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef','Pengajuan cuti dibuat',1788885780);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('2bbdc004-4804-41e4-963e-0beb22750370','c1322c4b-8fc2-4166-9c4a-93b2e87cc6bb','submitted','2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef','Pengajuan cuti dibuat',1788885797);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('5f284689-fb65-4c57-81e7-8ab29d22eacc','c1322c4b-8fc2-4166-9c4a-93b2e87cc6bb','approved','2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef','Pengajuan cuti disetujui',1788885804);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('68a34843-a058-470c-956b-401b45b1f583','a1c215ff-9b59-49f4-9330-372a499b663a','approved','2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef','Pengajuan cuti disetujui',1788885808);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('0bf817ba-36c9-40fb-b9a2-3cf9282d88f6','7f0a3cf1-40b4-4aec-a874-2281f762f377','submitted','2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef','Pengajuan cuti dibuat',1788885835);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('ea0df818-6638-4965-b0a8-0e7a36a432bc','7f0a3cf1-40b4-4aec-a874-2281f762f377','approved','2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef','ya',1788885843);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('26684db1-fbb6-4451-a92d-e5e0897d4b2a','c080995d-3c0c-4e37-9c77-38d319678767','submitted','2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef','Pengajuan cuti dibuat',1788885862);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('08932d4d-b7a2-4ba5-892c-dbcf9c57e28f','c080995d-3c0c-4e37-9c77-38d319678767','approved','2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef','Pengajuan cuti disetujui',1788885870);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('91f80526-25fa-4ee1-8879-06fcee2202a3','50eabad8-b500-4fe7-97ee-c7e51110bf81','submitted','f0bbf603-3198-47e0-83e9-cbb030b6e52f','Pengajuan cuti dibuat',1788886170);
INSERT INTO "leave_history" ("id","leave_request_id","status","changed_by","notes","created_at") VALUES('80088dca-d081-4e79-8911-b2f890d57b5f','50eabad8-b500-4fe7-97ee-c7e51110bf81','approved','2b5eb8dd-2d90-4cb1-b845-eed4c6a452ef','Pengajuan cuti disetujui',1788886215);
DELETE FROM sqlite_sequence;
INSERT INTO "sqlite_sequence" ("name","seq") VALUES('d1_migrations',5);
CREATE UNIQUE INDEX `branches_code_unique` ON `branches` (`code`);
CREATE UNIQUE INDEX `branches_code_idx` ON `branches` (`code`);
CREATE UNIQUE INDEX `employees_employee_code_unique` ON `employees` (`employee_code`);
CREATE UNIQUE INDEX `employees_employee_code_idx` ON `employees` (`employee_code`);
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);
CREATE UNIQUE INDEX `users_email_idx` ON `users` (`email`);
CREATE UNIQUE INDEX `users_branch_id_idx` ON `users` (`branch_id`);
CREATE INDEX `branches_is_active_idx` ON `branches` (`is_active`);
CREATE INDEX `employees_branch_id_idx` ON `employees` (`branch_id`);
CREATE INDEX `employees_is_active_idx` ON `employees` (`is_active`);
CREATE INDEX `employees_branch_id_is_active_idx` ON `employees` (`branch_id`,`is_active`);
CREATE INDEX `leave_requests_employee_id_idx` ON `leave_requests` (`employee_id`);
CREATE INDEX `leave_requests_branch_id_idx` ON `leave_requests` (`branch_id`);
CREATE INDEX `leave_requests_status_idx` ON `leave_requests` (`status`);
CREATE INDEX `leave_requests_submitted_at_idx` ON `leave_requests` (`submitted_at`);
CREATE INDEX `leave_history_leave_request_id_idx` ON `leave_history` (`leave_request_id`);
CREATE INDEX `leave_history_created_at_idx` ON `leave_history` (`created_at`);
CREATE UNIQUE INDEX employees_email_unique ON employees (email);
CREATE UNIQUE INDEX employees_email_idx ON employees (email);
