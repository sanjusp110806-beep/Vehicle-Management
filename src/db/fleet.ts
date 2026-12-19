import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { assignments, drivers, serviceRecords, users, vehicles } from './schema.ts';
import type {
  Assignment,
  DashboardSummary,
  Driver,
  ExpiryAlert,
  FuelType,
  ImageKey,
  ServiceRecord,
  ServiceStatus,
  Vehicle,
  VehicleStatus,
  VehicleType,
} from '../shared/types.ts';

function isoOffsetDays(daysFromToday: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromToday);
  return d.toISOString().slice(0, 10);
}

function isoMonthsAgo(monthsAgo: number, dayOfMonth = 15): string {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - monthsAgo);
  d.setUTCDate(Math.min(dayOfMonth, 28));
  return d.toISOString().slice(0, 10);
}

function diffDaysFromToday(dateStr: string): number {
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return 9999;
  const targetUtc = Date.UTC(y, m - 1, d);
  return Math.round((targetUtc - todayUtc) / 86_400_000);
}

function monthLabel(dateStr: string): string {
  const [y, m] = dateStr.split('-').map(Number);
  if (!y || !m) return dateStr;
  const d = new Date(Date.UTC(y, m - 1, 1));
  return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
}

function sanitizeDbError(context: string, error: unknown): Error {
  console.error(`[DB] ${context}:`, error);
  const pgCode =
    (error as { code?: string; cause?: { code?: string } })?.code ??
    (error as { cause?: { code?: string } })?.cause?.code;
  if (pgCode === '23505') {
    const err = new Error('A record with that unique identifier already exists.', { cause: error });
    (err as Error & { status?: number }).status = 409;
    return err;
  }
  const err = new Error('Database operation failed. Please try again later.', { cause: error });
  (err as Error & { status?: number }).status = 500;
  return err;
}

export async function getOrCreateUser(uid: string, email: string, displayName?: string | null) {
  try {
    const [user] = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
        role: 'ADMIN',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: displayName ?? null,
        },
      })
      .returning();

    if (user && !user.seeded) {
      await seedInitialFleetIfClaimed(user.id);
    }

    return user;
  } catch (error) {
    throw sanitizeDbError('getOrCreateUser', error);
  }
}

async function seedInitialFleetIfClaimed(ownerId: number): Promise<void> {
  try {
    // Atomically claim seeding flag so concurrent first requests never duplicate sample records
    const claimed = await db
      .update(users)
      .set({ seeded: true })
      .where(and(eq(users.id, ownerId), eq(users.seeded, false)))
      .returning({ id: users.id });

    if (claimed.length === 0) return;

    const existingVehicles = await db
      .select({ id: vehicles.id })
      .from(vehicles)
      .where(eq(vehicles.ownerId, ownerId))
      .limit(1);

    if (existingVehicles.length > 0) return;

    const insertedVehicles = await db
      .insert(vehicles)
      .values([
        {
          ownerId,
          registrationNumber: 'KA-01-FP-1024',
          model: 'Model S Dual Motor',
          vehicleType: 'Sedan',
          manufacturer: 'Tesla',
          purchaseDate: '2024-03-14',
          fuelType: 'Electric',
          insuranceExpiryDate: isoOffsetDays(18),
          documentExpiryDate: isoOffsetDays(190),
          insurancePolicyNumber: 'POL-EV-88410',
          mileage: 24800,
          status: 'Assigned',
          imageKey: 'sedan',
          notes: 'Executive client transfers. Equipped with Level-2 fast charging adapter.',
        },
        {
          ownerId,
          registrationNumber: 'MH-12-FP-2048',
          model: 'Q5 Quattro Premium',
          vehicleType: 'SUV',
          manufacturer: 'Audi',
          purchaseDate: '2023-08-22',
          fuelType: 'Hybrid',
          insuranceExpiryDate: isoOffsetDays(142),
          documentExpiryDate: isoOffsetDays(26),
          insurancePolicyNumber: 'POL-SUV-54219',
          mileage: 38450,
          status: 'Assigned',
          imageKey: 'suv',
          notes: 'Regional operations supervisor vehicle.',
        },
        {
          ownerId,
          registrationNumber: 'DL-04-FP-3190',
          model: 'E-Transit Cargo High Roof',
          vehicleType: 'Van',
          manufacturer: 'Ford',
          purchaseDate: '2024-01-10',
          fuelType: 'Electric',
          insuranceExpiryDate: isoOffsetDays(215),
          documentExpiryDate: isoOffsetDays(280),
          insurancePolicyNumber: 'POL-VAN-11092',
          mileage: 41200,
          status: 'Assigned',
          imageKey: 'van',
          notes: 'Primary urban parcel and spare-parts delivery van.',
        },
        {
          ownerId,
          registrationNumber: 'TN-09-FP-4402',
          model: 'Sprinter 18-Seat Shuttle',
          vehicleType: 'Shuttle',
          manufacturer: 'Mercedes-Benz',
          purchaseDate: '2022-11-05',
          fuelType: 'Diesel',
          insuranceExpiryDate: isoOffsetDays(-6),
          documentExpiryDate: isoOffsetDays(95),
          insurancePolicyNumber: 'POL-SHU-33814',
          mileage: 86300,
          status: 'Maintenance',
          imageKey: 'shuttle',
          notes: 'Campus employee shuttle. Undergoing brake caliper & suspension overhaul.',
        },
        {
          ownerId,
          registrationNumber: 'MH-04-FP-5518',
          model: 'Hilux Utility Box',
          vehicleType: 'Truck',
          manufacturer: 'Toyota',
          purchaseDate: '2023-04-19',
          fuelType: 'Diesel',
          insuranceExpiryDate: isoOffsetDays(84),
          documentExpiryDate: isoOffsetDays(160),
          insurancePolicyNumber: 'POL-TRK-77201',
          mileage: 59120,
          status: 'Available',
          imageKey: 'truck',
          notes: 'Field engineering service truck with locking tool compartments.',
        },
        {
          ownerId,
          registrationNumber: 'KA-05-FP-6609',
          model: 'XC60 Recharge',
          vehicleType: 'SUV',
          manufacturer: 'Volvo',
          purchaseDate: '2024-06-02',
          fuelType: 'Hybrid',
          insuranceExpiryDate: isoOffsetDays(290),
          documentExpiryDate: isoOffsetDays(310),
          insurancePolicyNumber: 'POL-SUV-99210',
          mileage: 14950,
          status: 'Available',
          imageKey: 'suv',
          notes: 'Standby pool SUV for leadership travel.',
        },
        {
          ownerId,
          registrationNumber: 'GJ-01-FP-7741',
          model: 'Transporter Cargo T6',
          vehicleType: 'Van',
          manufacturer: 'Volkswagen',
          purchaseDate: '2022-05-11',
          fuelType: 'Diesel',
          insuranceExpiryDate: isoOffsetDays(45),
          documentExpiryDate: isoOffsetDays(130),
          insurancePolicyNumber: 'POL-VAN-60215',
          mileage: 72600,
          status: 'Maintenance',
          imageKey: 'van',
          notes: 'Awaiting rear door latch assembly and seasonal tire rotation.',
        },
        {
          ownerId,
          registrationNumber: 'KA-03-FP-8835',
          model: 'Tacoma Fleet Utility',
          vehicleType: 'Pickup',
          manufacturer: 'Toyota',
          purchaseDate: '2024-09-18',
          fuelType: 'Petrol',
          insuranceExpiryDate: isoOffsetDays(250),
          documentExpiryDate: isoOffsetDays(340),
          insurancePolicyNumber: 'POL-PKP-41908',
          mileage: 9800,
          status: 'Assigned',
          imageKey: 'truck',
          notes: 'Site inspection and equipment hauling pickup.',
        },
      ])
      .returning();

    const insertedDrivers = await db
      .insert(drivers)
      .values([
        {
          ownerId,
          fullName: 'Arjun Menon',
          licenseNumber: 'KA01-2019-0048219',
          contactNumber: '+91 98450 22104',
          email: 'arjun.menon@fleetops.example',
          address: '42 Indiranagar 100ft Rd, Bengaluru 560038',
          licenseExpiryDate: isoOffsetDays(420),
          status: 'Active',
        },
        {
          ownerId,
          fullName: 'Priya Nair',
          licenseNumber: 'MH12-2020-0083145',
          contactNumber: '+91 98221 77419',
          email: 'priya.nair@fleetops.example',
          address: '18 Baner Road, Pune 411045',
          licenseExpiryDate: isoOffsetDays(22),
          status: 'Active',
        },
        {
          ownerId,
          fullName: 'Rohan Kulkarni',
          licenseNumber: 'DL04-2018-0019284',
          contactNumber: '+91 98110 66230',
          email: 'rohan.k@fleetops.example',
          address: '214 Dwarka Sector 12, New Delhi 110078',
          licenseExpiryDate: isoOffsetDays(310),
          status: 'Active',
        },
        {
          ownerId,
          fullName: 'Kavitha Subramanian',
          licenseNumber: 'TN09-2021-0055612',
          contactNumber: '+91 98400 39811',
          email: 'kavitha.s@fleetops.example',
          address: '79 Anna Nagar West, Chennai 600040',
          licenseExpiryDate: isoOffsetDays(590),
          status: 'Active',
        },
        {
          ownerId,
          fullName: 'Vikram Deshmukh',
          licenseNumber: 'MH04-2017-0071923',
          contactNumber: '+91 97654 11890',
          email: 'vikram.d@fleetops.example',
          address: '11 Hiranandani Estate, Thane 400607',
          licenseExpiryDate: isoOffsetDays(180),
          status: 'On Leave',
        },
        {
          ownerId,
          fullName: 'Deepak Verma',
          licenseNumber: 'KA03-2022-0033417',
          contactNumber: '+91 99001 44582',
          email: 'deepak.v@fleetops.example',
          address: '63 HSR Layout Sector 2, Bengaluru 560102',
          licenseExpiryDate: isoOffsetDays(680),
          status: 'Active',
        },
      ])
      .returning();

    const [v0, v1, v2, v3, v4, v5, v6, v7] = insertedVehicles;
    const [d0, d1, d2, d3, d4, d5] = insertedDrivers;

    await db.insert(assignments).values([
      {
        ownerId,
        vehicleId: v0.id,
        driverId: d0.id,
        assignedDate: isoOffsetDays(-35),
        purpose: 'Executive airport & client corridor',
        status: 'Active',
      },
      {
        ownerId,
        vehicleId: v1.id,
        driverId: d1.id,
        assignedDate: isoOffsetDays(-22),
        purpose: 'Western region operations route',
        status: 'Active',
      },
      {
        ownerId,
        vehicleId: v2.id,
        driverId: d2.id,
        assignedDate: isoOffsetDays(-14),
        purpose: 'Daily NCR logistics & depot shuttle',
        status: 'Active',
      },
      {
        ownerId,
        vehicleId: v7.id,
        driverId: d5.id,
        assignedDate: isoOffsetDays(-9),
        purpose: 'Field installation support',
        status: 'Active',
      },
      {
        ownerId,
        vehicleId: v4.id,
        driverId: d4.id,
        assignedDate: isoOffsetDays(-95),
        returnDate: isoOffsetDays(-40),
        purpose: 'Warehouse expansion phase 1',
        status: 'Completed',
      },
      {
        ownerId,
        vehicleId: v5.id,
        driverId: d3.id,
        assignedDate: isoOffsetDays(-60),
        returnDate: isoOffsetDays(-18),
        purpose: 'Quarterly branch audit tour',
        status: 'Completed',
      },
    ]);

    await db.insert(serviceRecords).values([
      {
        ownerId,
        vehicleId: v3.id,
        serviceDate: isoOffsetDays(-2),
        description: 'Brake caliper rebuild, front rotor replacement, and air suspension check',
        serviceCenter: 'Starline Commercial Workshop',
        cost: '1840.00',
        nextServiceDate: isoOffsetDays(14),
        odometerReading: 86300,
        status: 'In Progress',
      },
      {
        ownerId,
        vehicleId: v6.id,
        serviceDate: isoOffsetDays(0),
        description: 'Rear door latch replacement and four-wheel alignment',
        serviceCenter: 'Metro Fleet Service Bay',
        cost: '620.00',
        nextServiceDate: isoOffsetDays(90),
        odometerReading: 72600,
        status: 'In Progress',
      },
      {
        ownerId,
        vehicleId: v0.id,
        serviceDate: isoMonthsAgo(1, 12),
        description: 'High-voltage battery thermal inspection and cabin HEPA filter replacement',
        serviceCenter: 'VoltCare Certified Center',
        cost: '410.00',
        nextServiceDate: isoOffsetDays(16),
        odometerReading: 22100,
        status: 'Completed',
      },
      {
        ownerId,
        vehicleId: v1.id,
        serviceDate: isoMonthsAgo(1, 24),
        description: 'Hybrid drivetrain fluid flush and wiper blade kit',
        serviceCenter: 'AutoPrime Service Hub',
        cost: '540.00',
        nextServiceDate: isoOffsetDays(120),
        odometerReading: 36900,
        status: 'Completed',
      },
      {
        ownerId,
        vehicleId: v2.id,
        serviceDate: isoMonthsAgo(2, 10),
        description: 'Tire rotation, brake fluid test, and charge port diagnostics',
        serviceCenter: 'VoltCare Certified Center',
        cost: '325.00',
        nextServiceDate: isoOffsetDays(65),
        odometerReading: 38100,
        status: 'Completed',
      },
      {
        ownerId,
        vehicleId: v4.id,
        serviceDate: isoMonthsAgo(2, 19),
        description: 'Diesel particulate filter regeneration and synthetic oil change',
        serviceCenter: 'Apex Heavy Duty Garage',
        cost: '890.00',
        nextServiceDate: isoOffsetDays(28),
        odometerReading: 55400,
        status: 'Completed',
      },
      {
        ownerId,
        vehicleId: v3.id,
        serviceDate: isoMonthsAgo(3, 8),
        description: 'Full 80,000 km scheduled preventive service and A/C compressor refill',
        serviceCenter: 'Starline Commercial Workshop',
        cost: '1420.00',
        nextServiceDate: null,
        odometerReading: 80120,
        status: 'Completed',
      },
      {
        ownerId,
        vehicleId: v5.id,
        serviceDate: isoMonthsAgo(4, 15),
        description: 'Initial warranty inspection and software calibration',
        serviceCenter: 'Nordic Fleet Care',
        cost: '295.00',
        nextServiceDate: isoOffsetDays(180),
        odometerReading: 10200,
        status: 'Completed',
      },
      {
        ownerId,
        vehicleId: v7.id,
        serviceDate: isoMonthsAgo(5, 20),
        description: 'Underbody rust protection coat and cargo tie-down reinforcement',
        serviceCenter: 'Apex Heavy Duty Garage',
        cost: '760.00',
        nextServiceDate: isoOffsetDays(21),
        odometerReading: 5100,
        status: 'Scheduled',
      },
    ]);
  } catch (error) {
    console.error('[DB] seedInitialFleetIfClaimed failed:', error);
    // Reset seeded flag on failure so user can recover on next attempt
    await db.update(users).set({ seeded: false }).where(eq(users.id, ownerId)).catch(() => {});
  }
}

export async function listVehicles(
  ownerId: number,
  filters?: { search?: string; type?: string; status?: string },
): Promise<Vehicle[]> {
  try {
    const [vehicleRows, activeAssignmentRows, serviceRows] = await Promise.all([
      db
        .select()
        .from(vehicles)
        .where(eq(vehicles.ownerId, ownerId))
        .orderBy(desc(vehicles.createdAt)),
      db
        .select({
          assignmentId: assignments.id,
          vehicleId: assignments.vehicleId,
          driverId: drivers.id,
          driverName: drivers.fullName,
          driverLicense: drivers.licenseNumber,
        })
        .from(assignments)
        .innerJoin(drivers, eq(assignments.driverId, drivers.id))
        .where(and(eq(assignments.ownerId, ownerId), eq(assignments.status, 'Active'))),
      db
        .select({
          vehicleId: serviceRecords.vehicleId,
          cost: serviceRecords.cost,
        })
        .from(serviceRecords)
        .where(eq(serviceRecords.ownerId, ownerId)),
    ]);

    const activeByVehicle = new Map(activeAssignmentRows.map((a) => [a.vehicleId, a]));
    const costByVehicle = new Map<number, { total: number; count: number }>();
    for (const s of serviceRows) {
      const prev = costByVehicle.get(s.vehicleId) ?? { total: 0, count: 0 };
      prev.total += Number(s.cost) || 0;
      prev.count += 1;
      costByVehicle.set(s.vehicleId, prev);
    }

    let list: Vehicle[] = vehicleRows.map((v) => {
      const active = activeByVehicle.get(v.id);
      const spend = costByVehicle.get(v.id);
      return {
        id: v.id,
        registrationNumber: v.registrationNumber,
        model: v.model,
        vehicleType: v.vehicleType as VehicleType,
        manufacturer: v.manufacturer,
        purchaseDate: v.purchaseDate,
        fuelType: v.fuelType as FuelType,
        insuranceExpiryDate: v.insuranceExpiryDate,
        documentExpiryDate: v.documentExpiryDate,
        insurancePolicyNumber: v.insurancePolicyNumber,
        mileage: v.mileage,
        status: v.status as VehicleStatus,
        imageKey: v.imageKey as ImageKey,
        notes: v.notes,
        createdAt: v.createdAt.toISOString(),
        assignedDriverId: active?.driverId ?? null,
        assignedDriverName: active?.driverName ?? null,
        assignedDriverLicense: active?.driverLicense ?? null,
        activeAssignmentId: active?.assignmentId ?? null,
        totalServiceCost: spend?.total ?? 0,
        serviceCount: spend?.count ?? 0,
      };
    });

    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (v) =>
          v.registrationNumber.toLowerCase().includes(q) ||
          v.model.toLowerCase().includes(q) ||
          v.manufacturer.toLowerCase().includes(q),
      );
    }
    if (filters?.type && filters.type !== 'All') {
      list = list.filter((v) => v.vehicleType === filters.type);
    }
    if (filters?.status && filters.status !== 'All') {
      list = list.filter((v) => v.status === filters.status);
    }
    return list;
  } catch (error) {
    throw sanitizeDbError('listVehicles', error);
  }
}

export interface VehicleInput {
  registrationNumber: string;
  model: string;
  vehicleType: VehicleType;
  manufacturer: string;
  purchaseDate: string;
  fuelType: FuelType;
  insuranceExpiryDate: string;
  documentExpiryDate?: string | null;
  insurancePolicyNumber?: string | null;
  mileage?: number;
  status: VehicleStatus;
  imageKey: ImageKey;
  notes?: string | null;
}

export function inferImageKey(type: VehicleType): ImageKey {
  if (type === 'Sedan') return 'sedan';
  if (type === 'Van') return 'van';
  if (type === 'Truck' || type === 'Pickup') return 'truck';
  if (type === 'Shuttle') return 'shuttle';
  return 'suv';
}

export async function createVehicle(ownerId: number, input: VehicleInput) {
  try {
    const [row] = await db
      .insert(vehicles)
      .values({
        ownerId,
        registrationNumber: input.registrationNumber.trim().toUpperCase(),
        model: input.model.trim(),
        vehicleType: input.vehicleType,
        manufacturer: input.manufacturer.trim(),
        purchaseDate: input.purchaseDate,
        fuelType: input.fuelType,
        insuranceExpiryDate: input.insuranceExpiryDate,
        documentExpiryDate: input.documentExpiryDate || null,
        insurancePolicyNumber: input.insurancePolicyNumber?.trim() || null,
        mileage: input.mileage ?? 0,
        status: input.status,
        imageKey: input.imageKey || inferImageKey(input.vehicleType),
        notes: input.notes?.trim() || null,
      })
      .returning();
    return row;
  } catch (error) {
    throw sanitizeDbError('createVehicle', error);
  }
}

export async function updateVehicle(ownerId: number, id: number, input: Partial<VehicleInput>) {
  try {
    const updateData: Record<string, unknown> = {};
    if (input.registrationNumber !== undefined)
      updateData.registrationNumber = input.registrationNumber.trim().toUpperCase();
    if (input.model !== undefined) updateData.model = input.model.trim();
    if (input.vehicleType !== undefined) {
      updateData.vehicleType = input.vehicleType;
      if (!input.imageKey) updateData.imageKey = inferImageKey(input.vehicleType);
    }
    if (input.manufacturer !== undefined) updateData.manufacturer = input.manufacturer.trim();
    if (input.purchaseDate !== undefined) updateData.purchaseDate = input.purchaseDate;
    if (input.fuelType !== undefined) updateData.fuelType = input.fuelType;
    if (input.insuranceExpiryDate !== undefined)
      updateData.insuranceExpiryDate = input.insuranceExpiryDate;
    if (input.documentExpiryDate !== undefined)
      updateData.documentExpiryDate = input.documentExpiryDate || null;
    if (input.insurancePolicyNumber !== undefined)
      updateData.insurancePolicyNumber = input.insurancePolicyNumber?.trim() || null;
    if (input.mileage !== undefined) updateData.mileage = input.mileage;
    if (input.status !== undefined) updateData.status = input.status;
    if (input.imageKey !== undefined) updateData.imageKey = input.imageKey;
    if (input.notes !== undefined) updateData.notes = input.notes?.trim() || null;

    const [row] = await db
      .update(vehicles)
      .set(updateData)
      .where(and(eq(vehicles.id, id), eq(vehicles.ownerId, ownerId)))
      .returning();
    return row ?? null;
  } catch (error) {
    throw sanitizeDbError('updateVehicle', error);
  }
}

export async function deleteVehicle(ownerId: number, id: number): Promise<boolean> {
  try {
    const deleted = await db
      .delete(vehicles)
      .where(and(eq(vehicles.id, id), eq(vehicles.ownerId, ownerId)))
      .returning({ id: vehicles.id });
    return deleted.length > 0;
  } catch (error) {
    throw sanitizeDbError('deleteVehicle', error);
  }
}

export async function listDrivers(ownerId: number): Promise<Driver[]> {
  try {
    const [driverRows, activeAssignmentRows] = await Promise.all([
      db
        .select()
        .from(drivers)
        .where(eq(drivers.ownerId, ownerId))
        .orderBy(desc(drivers.createdAt)),
      db
        .select({
          assignmentId: assignments.id,
          driverId: assignments.driverId,
          vehicleId: vehicles.id,
          vehicleReg: vehicles.registrationNumber,
          vehicleModel: vehicles.model,
        })
        .from(assignments)
        .innerJoin(vehicles, eq(assignments.vehicleId, vehicles.id))
        .where(and(eq(assignments.ownerId, ownerId), eq(assignments.status, 'Active'))),
    ]);

    const activeByDriver = new Map(activeAssignmentRows.map((a) => [a.driverId, a]));

    return driverRows.map((d) => {
      const active = activeByDriver.get(d.id);
      return {
        id: d.id,
        fullName: d.fullName,
        licenseNumber: d.licenseNumber,
        contactNumber: d.contactNumber,
        email: d.email,
        address: d.address,
        licenseExpiryDate: d.licenseExpiryDate,
        status: d.status as Driver['status'],
        createdAt: d.createdAt.toISOString(),
        assignedVehicleId: active?.vehicleId ?? null,
        assignedVehicleReg: active?.vehicleReg ?? null,
        assignedVehicleModel: active?.vehicleModel ?? null,
        activeAssignmentId: active?.assignmentId ?? null,
      };
    });
  } catch (error) {
    throw sanitizeDbError('listDrivers', error);
  }
}

export interface DriverInput {
  fullName: string;
  licenseNumber: string;
  contactNumber: string;
  email: string;
  address: string;
  licenseExpiryDate: string;
  status: 'Active' | 'On Leave' | 'Inactive';
}

export async function createDriver(ownerId: number, input: DriverInput) {
  try {
    const [row] = await db
      .insert(drivers)
      .values({
        ownerId,
        fullName: input.fullName.trim(),
        licenseNumber: input.licenseNumber.trim().toUpperCase(),
        contactNumber: input.contactNumber.trim(),
        email: input.email.trim().toLowerCase(),
        address: input.address.trim(),
        licenseExpiryDate: input.licenseExpiryDate,
        status: input.status,
      })
      .returning();
    return row;
  } catch (error) {
    throw sanitizeDbError('createDriver', error);
  }
}

export async function updateDriver(ownerId: number, id: number, input: Partial<DriverInput>) {
  try {
    const updateData: Record<string, unknown> = {};
    if (input.fullName !== undefined) updateData.fullName = input.fullName.trim();
    if (input.licenseNumber !== undefined)
      updateData.licenseNumber = input.licenseNumber.trim().toUpperCase();
    if (input.contactNumber !== undefined) updateData.contactNumber = input.contactNumber.trim();
    if (input.email !== undefined) updateData.email = input.email.trim().toLowerCase();
    if (input.address !== undefined) updateData.address = input.address.trim();
    if (input.licenseExpiryDate !== undefined)
      updateData.licenseExpiryDate = input.licenseExpiryDate;
    if (input.status !== undefined) updateData.status = input.status;

    const [row] = await db
      .update(drivers)
      .set(updateData)
      .where(and(eq(drivers.id, id), eq(drivers.ownerId, ownerId)))
      .returning();
    return row ?? null;
  } catch (error) {
    throw sanitizeDbError('updateDriver', error);
  }
}

export async function deleteDriver(ownerId: number, id: number): Promise<boolean> {
  try {
    const active = await db
      .select({ vehicleId: assignments.vehicleId })
      .from(assignments)
      .where(
        and(
          eq(assignments.ownerId, ownerId),
          eq(assignments.driverId, id),
          eq(assignments.status, 'Active'),
        ),
      );

    const deleted = await db
      .delete(drivers)
      .where(and(eq(drivers.id, id), eq(drivers.ownerId, ownerId)))
      .returning({ id: drivers.id });

    if (deleted.length === 0) return false;

    for (const row of active) {
      await db
        .update(vehicles)
        .set({ status: 'Available' })
        .where(
          and(
            eq(vehicles.id, row.vehicleId),
            eq(vehicles.ownerId, ownerId),
            eq(vehicles.status, 'Assigned'),
          ),
        );
    }
    return true;
  } catch (error) {
    throw sanitizeDbError('deleteDriver', error);
  }
}

export async function listAssignments(ownerId: number): Promise<Assignment[]> {
  try {
    const rows = await db
      .select({
        id: assignments.id,
        vehicleId: assignments.vehicleId,
        driverId: assignments.driverId,
        assignedDate: assignments.assignedDate,
        returnDate: assignments.returnDate,
        purpose: assignments.purpose,
        status: assignments.status,
        createdAt: assignments.createdAt,
        vehicleReg: vehicles.registrationNumber,
        vehicleModel: vehicles.model,
        vehicleType: vehicles.vehicleType,
        driverName: drivers.fullName,
        driverLicense: drivers.licenseNumber,
        driverContact: drivers.contactNumber,
      })
      .from(assignments)
      .innerJoin(vehicles, eq(assignments.vehicleId, vehicles.id))
      .innerJoin(drivers, eq(assignments.driverId, drivers.id))
      .where(eq(assignments.ownerId, ownerId))
      .orderBy(desc(assignments.assignedDate), desc(assignments.id));

    return rows.map((r) => ({
      ...r,
      status: r.status as Assignment['status'],
      vehicleType: r.vehicleType as VehicleType,
      createdAt: r.createdAt.toISOString(),
    }));
  } catch (error) {
    throw sanitizeDbError('listAssignments', error);
  }
}

export async function createAssignment(
  ownerId: number,
  input: { vehicleId: number; driverId: number; assignedDate: string; purpose?: string | null },
) {
  try {
    const [vehicle] = await db
      .select()
      .from(vehicles)
      .where(and(eq(vehicles.id, input.vehicleId), eq(vehicles.ownerId, ownerId)));
    if (!vehicle) {
      const err = new Error('Selected vehicle not found.');
      (err as Error & { status?: number }).status = 404;
      throw err;
    }
    if (vehicle.status === 'Maintenance' || vehicle.status === 'Retired') {
      const err = new Error(`Cannot assign a vehicle currently marked as ${vehicle.status}.`);
      (err as Error & { status?: number }).status = 400;
      throw err;
    }

    const [driver] = await db
      .select()
      .from(drivers)
      .where(and(eq(drivers.id, input.driverId), eq(drivers.ownerId, ownerId)));
    if (!driver) {
      const err = new Error('Selected driver not found.');
      (err as Error & { status?: number }).status = 404;
      throw err;
    }

    const today = new Date().toISOString().slice(0, 10);

    // Close any prior active assignment for this vehicle so one vehicle has one active driver
    await db
      .update(assignments)
      .set({ status: 'Completed', returnDate: today })
      .where(
        and(
          eq(assignments.ownerId, ownerId),
          eq(assignments.vehicleId, input.vehicleId),
          eq(assignments.status, 'Active'),
        ),
      );

    // Also close any prior active assignment for this driver and release their old vehicle
    const prevDriverAssignments = await db
      .select({ id: assignments.id, vehicleId: assignments.vehicleId })
      .from(assignments)
      .where(
        and(
          eq(assignments.ownerId, ownerId),
          eq(assignments.driverId, input.driverId),
          eq(assignments.status, 'Active'),
        ),
      );
    for (const prev of prevDriverAssignments) {
      await db
        .update(assignments)
        .set({ status: 'Completed', returnDate: today })
        .where(eq(assignments.id, prev.id));
      await db
        .update(vehicles)
        .set({ status: 'Available' })
        .where(and(eq(vehicles.id, prev.vehicleId), eq(vehicles.status, 'Assigned')));
    }

    const [created] = await db
      .insert(assignments)
      .values({
        ownerId,
        vehicleId: input.vehicleId,
        driverId: input.driverId,
        assignedDate: input.assignedDate,
        purpose: input.purpose?.trim() || null,
        status: 'Active',
      })
      .returning();

    await db
      .update(vehicles)
      .set({ status: 'Assigned' })
      .where(and(eq(vehicles.id, input.vehicleId), eq(vehicles.ownerId, ownerId)));

    return created;
  } catch (error) {
    if ((error as Error & { status?: number })?.status) throw error;
    throw sanitizeDbError('createAssignment', error);
  }
}

export async function completeAssignment(ownerId: number, id: number, returnDate?: string) {
  try {
    const [existing] = await db
      .select()
      .from(assignments)
      .where(and(eq(assignments.id, id), eq(assignments.ownerId, ownerId)));
    if (!existing) return null;

    const effectiveReturn = returnDate || new Date().toISOString().slice(0, 10);
    const [updated] = await db
      .update(assignments)
      .set({ status: 'Completed', returnDate: effectiveReturn })
      .where(and(eq(assignments.id, id), eq(assignments.ownerId, ownerId)))
      .returning();

    await db
      .update(vehicles)
      .set({ status: 'Available' })
      .where(
        and(
          eq(vehicles.id, existing.vehicleId),
          eq(vehicles.ownerId, ownerId),
          eq(vehicles.status, 'Assigned'),
        ),
      );

    return updated;
  } catch (error) {
    throw sanitizeDbError('completeAssignment', error);
  }
}

export async function deleteAssignment(ownerId: number, id: number): Promise<boolean> {
  try {
    const [existing] = await db
      .select()
      .from(assignments)
      .where(and(eq(assignments.id, id), eq(assignments.ownerId, ownerId)));
    if (!existing) return false;

    await db
      .delete(assignments)
      .where(and(eq(assignments.id, id), eq(assignments.ownerId, ownerId)));

    if (existing.status === 'Active') {
      await db
        .update(vehicles)
        .set({ status: 'Available' })
        .where(
          and(
            eq(vehicles.id, existing.vehicleId),
            eq(vehicles.ownerId, ownerId),
            eq(vehicles.status, 'Assigned'),
          ),
        );
    }
    return true;
  } catch (error) {
    throw sanitizeDbError('deleteAssignment', error);
  }
}

export async function listServiceRecords(
  ownerId: number,
  vehicleId?: number,
): Promise<ServiceRecord[]> {
  try {
    const conditions = [eq(serviceRecords.ownerId, ownerId)];
    if (vehicleId) conditions.push(eq(serviceRecords.vehicleId, vehicleId));

    const rows = await db
      .select({
        id: serviceRecords.id,
        vehicleId: serviceRecords.vehicleId,
        serviceDate: serviceRecords.serviceDate,
        description: serviceRecords.description,
        serviceCenter: serviceRecords.serviceCenter,
        cost: serviceRecords.cost,
        nextServiceDate: serviceRecords.nextServiceDate,
        odometerReading: serviceRecords.odometerReading,
        status: serviceRecords.status,
        createdAt: serviceRecords.createdAt,
        vehicleReg: vehicles.registrationNumber,
        vehicleModel: vehicles.model,
        vehicleManufacturer: vehicles.manufacturer,
      })
      .from(serviceRecords)
      .innerJoin(vehicles, eq(serviceRecords.vehicleId, vehicles.id))
      .where(and(...conditions))
      .orderBy(desc(serviceRecords.serviceDate), desc(serviceRecords.id));

    return rows.map((r) => ({
      ...r,
      cost: Number(r.cost) || 0,
      status: r.status as ServiceStatus,
      createdAt: r.createdAt.toISOString(),
    }));
  } catch (error) {
    throw sanitizeDbError('listServiceRecords', error);
  }
}

export interface ServiceRecordInput {
  vehicleId: number;
  serviceDate: string;
  description: string;
  serviceCenter?: string | null;
  cost: number;
  nextServiceDate?: string | null;
  odometerReading?: number | null;
  status: ServiceStatus;
}

export async function createServiceRecord(ownerId: number, input: ServiceRecordInput) {
  try {
    const [vehicle] = await db
      .select()
      .from(vehicles)
      .where(and(eq(vehicles.id, input.vehicleId), eq(vehicles.ownerId, ownerId)));
    if (!vehicle) {
      const err = new Error('Selected vehicle not found.');
      (err as Error & { status?: number }).status = 404;
      throw err;
    }

    const [created] = await db
      .insert(serviceRecords)
      .values({
        ownerId,
        vehicleId: input.vehicleId,
        serviceDate: input.serviceDate,
        description: input.description.trim(),
        serviceCenter: input.serviceCenter?.trim() || null,
        cost: input.cost.toFixed(2),
        nextServiceDate: input.nextServiceDate || null,
        odometerReading: input.odometerReading ?? null,
        status: input.status,
      })
      .returning();

    if (input.status === 'In Progress') {
      await db
        .update(vehicles)
        .set({ status: 'Maintenance' })
        .where(and(eq(vehicles.id, input.vehicleId), eq(vehicles.ownerId, ownerId)));
    }
    if (input.odometerReading && input.odometerReading > vehicle.mileage) {
      await db
        .update(vehicles)
        .set({ mileage: input.odometerReading })
        .where(and(eq(vehicles.id, input.vehicleId), eq(vehicles.ownerId, ownerId)));
    }

    return created;
  } catch (error) {
    if ((error as Error & { status?: number })?.status) throw error;
    throw sanitizeDbError('createServiceRecord', error);
  }
}

export async function updateServiceRecord(
  ownerId: number,
  id: number,
  input: Partial<ServiceRecordInput>,
) {
  try {
    const [existing] = await db
      .select()
      .from(serviceRecords)
      .where(and(eq(serviceRecords.id, id), eq(serviceRecords.ownerId, ownerId)));
    if (!existing) return null;

    const updateData: Record<string, unknown> = {};
    if (input.serviceDate !== undefined) updateData.serviceDate = input.serviceDate;
    if (input.description !== undefined) updateData.description = input.description.trim();
    if (input.serviceCenter !== undefined)
      updateData.serviceCenter = input.serviceCenter?.trim() || null;
    if (input.cost !== undefined) updateData.cost = input.cost.toFixed(2);
    if (input.nextServiceDate !== undefined)
      updateData.nextServiceDate = input.nextServiceDate || null;
    if (input.odometerReading !== undefined)
      updateData.odometerReading = input.odometerReading ?? null;
    if (input.status !== undefined) updateData.status = input.status;

    const [updated] = await db
      .update(serviceRecords)
      .set(updateData)
      .where(and(eq(serviceRecords.id, id), eq(serviceRecords.ownerId, ownerId)))
      .returning();

    if (input.status === 'In Progress') {
      await db
        .update(vehicles)
        .set({ status: 'Maintenance' })
        .where(and(eq(vehicles.id, existing.vehicleId), eq(vehicles.ownerId, ownerId)));
    } else if (input.status === 'Completed' && existing.status === 'In Progress') {
      const activeAssignment = await db
        .select({ id: assignments.id })
        .from(assignments)
        .where(
          and(
            eq(assignments.ownerId, ownerId),
            eq(assignments.vehicleId, existing.vehicleId),
            eq(assignments.status, 'Active'),
          ),
        )
        .limit(1);
      await db
        .update(vehicles)
        .set({ status: activeAssignment.length > 0 ? 'Assigned' : 'Available' })
        .where(and(eq(vehicles.id, existing.vehicleId), eq(vehicles.ownerId, ownerId)));
    }

    return updated;
  } catch (error) {
    throw sanitizeDbError('updateServiceRecord', error);
  }
}

export async function deleteServiceRecord(ownerId: number, id: number): Promise<boolean> {
  try {
    const deleted = await db
      .delete(serviceRecords)
      .where(and(eq(serviceRecords.id, id), eq(serviceRecords.ownerId, ownerId)))
      .returning({ id: serviceRecords.id });
    return deleted.length > 0;
  } catch (error) {
    throw sanitizeDbError('deleteServiceRecord', error);
  }
}

export async function getDashboardSummary(ownerId: number): Promise<DashboardSummary> {
  const [vehicleList, driverList, serviceList] = await Promise.all([
    listVehicles(ownerId),
    listDrivers(ownerId),
    listServiceRecords(ownerId),
  ]);

  const availableVehicles = vehicleList.filter((v) => v.status === 'Available').length;
  const assignedVehicles = vehicleList.filter((v) => v.status === 'Assigned').length;
  const maintenanceVehicles = vehicleList.filter((v) => v.status === 'Maintenance').length;
  const retiredVehicles = vehicleList.filter((v) => v.status === 'Retired').length;

  const alerts: ExpiryAlert[] = [];

  for (const v of vehicleList) {
    const insDays = diffDaysFromToday(v.insuranceExpiryDate);
    if (insDays <= 45) {
      alerts.push({
        id: `ins-${v.id}`,
        category: 'Insurance',
        severity: insDays < 0 ? 'overdue' : insDays <= 14 ? 'urgent' : 'upcoming',
        title: `${v.registrationNumber} — Insurance ${insDays < 0 ? 'expired' : 'renewal due'}`,
        subtitle: `${v.manufacturer} ${v.model}${v.insurancePolicyNumber ? ` · Policy ${v.insurancePolicyNumber}` : ''}`,
        dueDate: v.insuranceExpiryDate,
        daysRemaining: insDays,
        entityType: 'vehicle',
        entityId: v.id,
      });
    }
    if (v.documentExpiryDate) {
      const docDays = diffDaysFromToday(v.documentExpiryDate);
      if (docDays <= 45) {
        alerts.push({
          id: `doc-${v.id}`,
          category: 'Document',
          severity: docDays < 0 ? 'overdue' : docDays <= 14 ? 'urgent' : 'upcoming',
          title: `${v.registrationNumber} — Fitness / Registration document`,
          subtitle: `${v.manufacturer} ${v.model}`,
          dueDate: v.documentExpiryDate,
          daysRemaining: docDays,
          entityType: 'vehicle',
          entityId: v.id,
        });
      }
    }
  }

  for (const d of driverList) {
    const licDays = diffDaysFromToday(d.licenseExpiryDate);
    if (licDays <= 45) {
      alerts.push({
        id: `lic-${d.id}`,
        category: 'Driver Licence',
        severity: licDays < 0 ? 'overdue' : licDays <= 14 ? 'urgent' : 'upcoming',
        title: `${d.fullName} — Licence renewal`,
        subtitle: d.licenseNumber,
        dueDate: d.licenseExpiryDate,
        daysRemaining: licDays,
        entityType: 'driver',
        entityId: d.id,
      });
    }
  }

  for (const s of serviceList) {
    if (s.nextServiceDate) {
      const srvDays = diffDaysFromToday(s.nextServiceDate);
      if (srvDays <= 30) {
        alerts.push({
          id: `srv-${s.id}`,
          category: 'Upcoming Service',
          severity: srvDays < 0 ? 'overdue' : srvDays <= 10 ? 'urgent' : 'upcoming',
          title: `${s.vehicleReg} — Scheduled maintenance`,
          subtitle: s.description.slice(0, 70),
          dueDate: s.nextServiceDate,
          daysRemaining: srvDays,
          entityType: 'service',
          entityId: s.id,
        });
      }
    }
  }

  alerts.sort((a, b) => a.daysRemaining - b.daysRemaining);

  const typeCounts = new Map<string, number>();
  const fuelCounts = new Map<string, number>();
  for (const v of vehicleList) {
    typeCounts.set(v.vehicleType, (typeCounts.get(v.vehicleType) ?? 0) + 1);
    fuelCounts.set(v.fuelType, (fuelCounts.get(v.fuelType) ?? 0) + 1);
  }

  const monthBuckets = new Map<string, { sortKey: string; cost: number; count: number }>();
  for (let i = 5; i >= 0; i--) {
    const iso = isoMonthsAgo(i, 1);
    const key = iso.slice(0, 7);
    monthBuckets.set(key, { sortKey: key, cost: 0, count: 0 });
  }
  let totalMaintenanceSpend = 0;
  for (const s of serviceList) {
    totalMaintenanceSpend += s.cost;
    const key = s.serviceDate.slice(0, 7);
    const bucket = monthBuckets.get(key);
    if (bucket) {
      bucket.cost += s.cost;
      bucket.count += 1;
    }
  }

  return {
    stats: {
      totalVehicles: vehicleList.length,
      availableVehicles,
      assignedVehicles,
      maintenanceVehicles,
      retiredVehicles,
      totalDrivers: driverList.length,
      activeDrivers: driverList.filter((d) => d.status === 'Active').length,
      upcomingServiceCount: alerts.filter((a) => a.category === 'Upcoming Service').length,
      expiringAlertsCount: alerts.length,
      totalMaintenanceSpend,
    },
    statusDistribution: [
      { name: 'Available', value: availableVehicles, color: '#059669' },
      { name: 'Assigned', value: assignedVehicles, color: '#0B1F3A' },
      { name: 'Maintenance', value: maintenanceVehicles, color: '#EA580C' },
      { name: 'Retired', value: retiredVehicles, color: '#94A3B8' },
    ].filter((s) => s.value > 0),
    typeDistribution: Array.from(typeCounts.entries()).map(([name, count]) => ({ name, count })),
    fuelDistribution: Array.from(fuelCounts.entries()).map(([name, count]) => ({ name, count })),
    monthlyCosts: Array.from(monthBuckets.values()).map((b) => ({
      month: monthLabel(`${b.sortKey}-01`),
      cost: Math.round(b.cost * 100) / 100,
      count: b.count,
    })),
    alerts,
  };
}
