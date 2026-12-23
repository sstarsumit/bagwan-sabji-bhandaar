/**
 * CLI-only staff creation. There is no public admin registration page.
 *
 * Usage:
 *   npm run admin:create -- "Ravi Kumar" ravi@example.com "StrongPass123" order_manager
 *
 * Roles: owner | inventory_manager | order_manager | delivery_manager
 */
import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { createAdmin } from '../repositories/userRepo.js';
import { ADMIN_ROLE_KEYS } from '../config/roles.js';

const [name, email, password, adminRole] = process.argv.slice(2);

if (!name || !email || !password || !ADMIN_ROLE_KEYS.includes(adminRole)) {
  console.error('Usage: npm run admin:create -- "Full Name" email@example.com "Password123" <role>');
  console.error(`Roles: ${ADMIN_ROLE_KEYS.join(', ')}`);
  process.exit(1);
}
if (String(password).length < 8) {
  console.error('Password must be at least 8 characters.');
  process.exit(1);
}

const connection = await connectDatabase();
if (!connection.connected) {
  console.error(`MongoDB not available (${connection.reason}).`);
  process.exit(1);
}

const result = await createAdmin({ name, email, password, adminRole });
console.log(`${result.updated ? 'Updated' : 'Created'} ${result.adminRole} account: ${result.email}`);
await disconnectDatabase();
process.exit(0);
