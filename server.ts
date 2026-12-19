import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  completeAssignment,
  createAssignment,
  createDriver,
  createServiceRecord,
  createVehicle,
  deleteAssignment,
  deleteDriver,
  deleteServiceRecord,
  deleteVehicle,
  getDashboardSummary,
  getOrCreateUser,
  inferImageKey,
  listAssignments,
  listDrivers,
  listServiceRecords,
  listVehicles,
  updateDriver,
  updateServiceRecord,
  updateVehicle,
} from './src/db/fleet.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

// Validation Schemas
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format');
const vehicleTypeEnum = z.enum(['SUV', 'Sedan', 'Van', 'Truck', 'Shuttle', 'Pickup']);
const fuelTypeEnum = z.enum(['Petrol', 'Diesel', 'Electric', 'Hybrid']);
const vehicleStatusEnum = z.enum(['Available', 'Assigned', 'Maintenance', 'Retired']);
const imageKeyEnum = z.enum(['suv', 'sedan', 'van', 'truck', 'shuttle']);

const vehicleSchema = z.object({
  registrationNumber: z.string().trim().min(3, 'Registration number is required').max(30),
  model: z.string().trim().min(1, 'Model is required').max(80),
  vehicleType: vehicleTypeEnum,
  manufacturer: z.string().trim().min(1, 'Manufacturer is required').max(60),
  purchaseDate: dateStr,
  fuelType: fuelTypeEnum,
  insuranceExpiryDate: dateStr,
  documentExpiryDate: dateStr.optional().nullable().or(z.literal('')),
  insurancePolicyNumber: z.string().trim().max(60).optional().nullable(),
  mileage: z.coerce.number().int().min(0).max(2_000_000).default(0),
  status: vehicleStatusEnum.default('Available'),
  imageKey: imageKeyEnum.optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

const driverSchema = z.object({
  fullName: z.string().trim().min(2, 'Driver name is required').max(100),
  licenseNumber: z.string().trim().min(4, 'Licence number is required').max(40),
  contactNumber: z.string().trim().min(6, 'Contact number is required').max(30),
  email: z.string().trim().email('Valid email address is required').max(120),
  address: z.string().trim().min(4, 'Address is required').max(300),
  licenseExpiryDate: dateStr,
  status: z.enum(['Active', 'On Leave', 'Inactive']).default('Active'),
});

const assignmentSchema = z.object({
  vehicleId: z.coerce.number().int().positive(),
  driverId: z.coerce.number().int().positive(),
  assignedDate: dateStr,
  purpose: z.string().trim().max(240).optional().nullable(),
});

const serviceSchema = z.object({
  vehicleId: z.coerce.number().int().positive(),
  serviceDate: dateStr,
  description: z.string().trim().min(3, 'Maintenance description is required').max(600),
  serviceCenter: z.string().trim().max(120).optional().nullable(),
  cost: z.coerce.number().min(0, 'Cost cannot be negative').max(1_000_000),
  nextServiceDate: dateStr.optional().nullable().or(z.literal('')),
  odometerReading: z.coerce.number().int().min(0).max(2_000_000).optional().nullable(),
  status: z.enum(['Completed', 'Scheduled', 'In Progress']).default('Completed'),
});

function parseId(raw: string): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

function sendError(res: Response, error: unknown) {
  const status = (error as { status?: number })?.status ?? 500;
  const message = error instanceof Error ? error.message : 'An unexpected server error occurred.';
  res.status(status).json({ error: message });
}

async function resolveOwner(req: AuthRequest) {
  const uid = req.user!.uid;
  const email = req.user!.email ?? '';
  const displayName = (req.user!.name as string | undefined) ?? null;
  return getOrCreateUser(uid, email, displayName);
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

// Current authenticated user profile
app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveOwner(req);
    res.json({
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
      },
    });
  } catch (error) {
    sendError(res, error);
  }
});

// Dashboard summary & charts
app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveOwner(req);
    const summary = await getDashboardSummary(user.id);
    res.json(summary);
  } catch (error) {
    sendError(res, error);
  }
});

// Vehicles CRUD
app.get('/api/vehicles', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveOwner(req);
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const type = typeof req.query.type === 'string' ? req.query.type : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const rows = await listVehicles(user.id, { search, type, status });
    res.json({ vehicles: rows });
  } catch (error) {
    sendError(res, error);
  }
});

app.post('/api/vehicles', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = vehicleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid vehicle details.' });
      return;
    }
    const user = await resolveOwner(req);
    const created = await createVehicle(user.id, {
      ...parsed.data,
      documentExpiryDate: parsed.data.documentExpiryDate || null,
      imageKey: parsed.data.imageKey ?? inferImageKey(parsed.data.vehicleType),
    });
    res.status(201).json({ vehicle: created });
  } catch (error) {
    sendError(res, error);
  }
});

app.put('/api/vehicles/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid vehicle ID.' });
      return;
    }
    const parsed = vehicleSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid vehicle details.' });
      return;
    }
    const user = await resolveOwner(req);
    const updated = await updateVehicle(user.id, id, {
      ...parsed.data,
      documentExpiryDate:
        parsed.data.documentExpiryDate === '' ? null : parsed.data.documentExpiryDate,
    });
    if (!updated) {
      res.status(404).json({ error: 'Vehicle not found.' });
      return;
    }
    res.json({ vehicle: updated });
  } catch (error) {
    sendError(res, error);
  }
});

app.delete('/api/vehicles/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid vehicle ID.' });
      return;
    }
    const user = await resolveOwner(req);
    const deleted = await deleteVehicle(user.id, id);
    if (!deleted) {
      res.status(404).json({ error: 'Vehicle not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    sendError(res, error);
  }
});

// Drivers CRUD
app.get('/api/drivers', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveOwner(req);
    const rows = await listDrivers(user.id);
    res.json({ drivers: rows });
  } catch (error) {
    sendError(res, error);
  }
});

app.post('/api/drivers', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = driverSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid driver details.' });
      return;
    }
    const user = await resolveOwner(req);
    const created = await createDriver(user.id, parsed.data);
    res.status(201).json({ driver: created });
  } catch (error) {
    sendError(res, error);
  }
});

app.put('/api/drivers/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid driver ID.' });
      return;
    }
    const parsed = driverSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid driver details.' });
      return;
    }
    const user = await resolveOwner(req);
    const updated = await updateDriver(user.id, id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Driver not found.' });
      return;
    }
    res.json({ driver: updated });
  } catch (error) {
    sendError(res, error);
  }
});

app.delete('/api/drivers/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid driver ID.' });
      return;
    }
    const user = await resolveOwner(req);
    const deleted = await deleteDriver(user.id, id);
    if (!deleted) {
      res.status(404).json({ error: 'Driver not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    sendError(res, error);
  }
});

// Assignments CRUD
app.get('/api/assignments', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveOwner(req);
    const rows = await listAssignments(user.id);
    res.json({ assignments: rows });
  } catch (error) {
    sendError(res, error);
  }
});

app.post('/api/assignments', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = assignmentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid assignment details.' });
      return;
    }
    const user = await resolveOwner(req);
    const created = await createAssignment(user.id, parsed.data);
    res.status(201).json({ assignment: created });
  } catch (error) {
    sendError(res, error);
  }
});

app.post('/api/assignments/:id/complete', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid assignment ID.' });
      return;
    }
    const user = await resolveOwner(req);
    const returnDate =
      typeof req.body?.returnDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.returnDate)
        ? req.body.returnDate
        : undefined;
    const updated = await completeAssignment(user.id, id, returnDate);
    if (!updated) {
      res.status(404).json({ error: 'Assignment not found.' });
      return;
    }
    res.json({ assignment: updated });
  } catch (error) {
    sendError(res, error);
  }
});

app.delete('/api/assignments/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid assignment ID.' });
      return;
    }
    const user = await resolveOwner(req);
    const deleted = await deleteAssignment(user.id, id);
    if (!deleted) {
      res.status(404).json({ error: 'Assignment not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    sendError(res, error);
  }
});

// Service & Maintenance CRUD
app.get('/api/services', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveOwner(req);
    const vehicleIdRaw = typeof req.query.vehicleId === 'string' ? req.query.vehicleId : undefined;
    const vehicleId = vehicleIdRaw ? (parseId(vehicleIdRaw) ?? undefined) : undefined;
    const rows = await listServiceRecords(user.id, vehicleId);
    res.json({ services: rows });
  } catch (error) {
    sendError(res, error);
  }
});

app.post('/api/services', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = serviceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid service record.' });
      return;
    }
    const user = await resolveOwner(req);
    const created = await createServiceRecord(user.id, {
      ...parsed.data,
      nextServiceDate: parsed.data.nextServiceDate || null,
    });
    res.status(201).json({ service: created });
  } catch (error) {
    sendError(res, error);
  }
});

app.put('/api/services/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid service record ID.' });
      return;
    }
    const parsed = serviceSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid service record.' });
      return;
    }
    const user = await resolveOwner(req);
    const updated = await updateServiceRecord(user.id, id, {
      ...parsed.data,
      nextServiceDate: parsed.data.nextServiceDate === '' ? null : parsed.data.nextServiceDate,
    });
    if (!updated) {
      res.status(404).json({ error: 'Service record not found.' });
      return;
    }
    res.json({ service: updated });
  } catch (error) {
    sendError(res, error);
  }
});

app.delete('/api/services/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid service record ID.' });
      return;
    }
    const user = await resolveOwner(req);
    const deleted = await deleteServiceRecord(user.id, id);
    if (!deleted) {
      res.status(404).json({ error: 'Service record not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    sendError(res, error);
  }
});

const port = Number(process.env.PORT ?? 3000);
const isProd = process.env.NODE_ENV === 'production';

async function start() {
  if (!isProd) {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`FleetPulse server running on http://0.0.0.0:${port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
