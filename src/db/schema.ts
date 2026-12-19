import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  role: text('role').notNull().default('ADMIN'),
  seeded: boolean('seeded').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vehicles = pgTable(
  'vehicles',
  {
    id: serial('id').primaryKey(),
    ownerId: integer('owner_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    registrationNumber: text('registration_number').notNull(),
    model: text('model').notNull(),
    vehicleType: text('vehicle_type').notNull(), // Sedan | SUV | Van | Truck | Shuttle | Pickup
    manufacturer: text('manufacturer').notNull(),
    purchaseDate: text('purchase_date').notNull(), // YYYY-MM-DD
    fuelType: text('fuel_type').notNull(), // Petrol | Diesel | Electric | Hybrid
    insuranceExpiryDate: text('insurance_expiry_date').notNull(), // YYYY-MM-DD
    documentExpiryDate: text('document_expiry_date'), // YYYY-MM-DD
    insurancePolicyNumber: text('insurance_policy_number'),
    mileage: integer('mileage').notNull().default(0),
    status: text('status').notNull().default('Available'), // Available | Assigned | Maintenance | Retired
    imageKey: text('image_key').notNull().default('suv'),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('vehicles_owner_reg_idx').on(table.ownerId, table.registrationNumber),
  ],
);

export const drivers = pgTable(
  'drivers',
  {
    id: serial('id').primaryKey(),
    ownerId: integer('owner_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    fullName: text('full_name').notNull(),
    licenseNumber: text('license_number').notNull(),
    contactNumber: text('contact_number').notNull(),
    email: text('email').notNull(),
    address: text('address').notNull(),
    licenseExpiryDate: text('license_expiry_date').notNull(), // YYYY-MM-DD
    status: text('status').notNull().default('Active'), // Active | On Leave | Inactive
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('drivers_owner_license_idx').on(table.ownerId, table.licenseNumber),
  ],
);

export const assignments = pgTable('assignments', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  vehicleId: integer('vehicle_id')
    .references(() => vehicles.id, { onDelete: 'cascade' })
    .notNull(),
  driverId: integer('driver_id')
    .references(() => drivers.id, { onDelete: 'cascade' })
    .notNull(),
  assignedDate: text('assigned_date').notNull(), // YYYY-MM-DD
  returnDate: text('return_date'), // YYYY-MM-DD
  purpose: text('purpose'),
  status: text('status').notNull().default('Active'), // Active | Completed
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const serviceRecords = pgTable('service_records', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  vehicleId: integer('vehicle_id')
    .references(() => vehicles.id, { onDelete: 'cascade' })
    .notNull(),
  serviceDate: text('service_date').notNull(), // YYYY-MM-DD
  description: text('description').notNull(),
  serviceCenter: text('service_center'),
  cost: numeric('cost', { precision: 10, scale: 2 }).notNull().default('0'),
  nextServiceDate: text('next_service_date'), // YYYY-MM-DD
  odometerReading: integer('odometer_reading'),
  status: text('status').notNull().default('Completed'), // Completed | Scheduled | In Progress
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  vehicles: many(vehicles),
  drivers: many(drivers),
  assignments: many(assignments),
  serviceRecords: many(serviceRecords),
}));

export const vehiclesRelations = relations(vehicles, ({ one, many }) => ({
  owner: one(users, { fields: [vehicles.ownerId], references: [users.id] }),
  assignments: many(assignments),
  serviceRecords: many(serviceRecords),
}));

export const driversRelations = relations(drivers, ({ one, many }) => ({
  owner: one(users, { fields: [drivers.ownerId], references: [users.id] }),
  assignments: many(assignments),
}));

export const assignmentsRelations = relations(assignments, ({ one }) => ({
  owner: one(users, { fields: [assignments.ownerId], references: [users.id] }),
  vehicle: one(vehicles, { fields: [assignments.vehicleId], references: [vehicles.id] }),
  driver: one(drivers, { fields: [assignments.driverId], references: [drivers.id] }),
}));

export const serviceRecordsRelations = relations(serviceRecords, ({ one }) => ({
  owner: one(users, { fields: [serviceRecords.ownerId], references: [users.id] }),
  vehicle: one(vehicles, { fields: [serviceRecords.vehicleId], references: [vehicles.id] }),
}));
