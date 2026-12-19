export type VehicleType = 'SUV' | 'Sedan' | 'Van' | 'Truck' | 'Shuttle' | 'Pickup';
export type FuelType = 'Petrol' | 'Diesel' | 'Electric' | 'Hybrid';
export type VehicleStatus = 'Available' | 'Assigned' | 'Maintenance' | 'Retired';
export type DriverStatus = 'Active' | 'On Leave' | 'Inactive';
export type AssignmentStatus = 'Active' | 'Completed';
export type ServiceStatus = 'Completed' | 'Scheduled' | 'In Progress';
export type ImageKey = 'suv' | 'sedan' | 'van' | 'truck' | 'shuttle';

export interface UserProfile {
  id: number;
  email: string;
  displayName: string | null;
  role: string;
}

export interface Vehicle {
  id: number;
  registrationNumber: string;
  model: string;
  vehicleType: VehicleType;
  manufacturer: string;
  purchaseDate: string;
  fuelType: FuelType;
  insuranceExpiryDate: string;
  documentExpiryDate: string | null;
  insurancePolicyNumber: string | null;
  mileage: number;
  status: VehicleStatus;
  imageKey: ImageKey;
  notes: string | null;
  createdAt: string;
  assignedDriverId?: number | null;
  assignedDriverName?: string | null;
  assignedDriverLicense?: string | null;
  activeAssignmentId?: number | null;
  totalServiceCost?: number;
  serviceCount?: number;
}

export interface Driver {
  id: number;
  fullName: string;
  licenseNumber: string;
  contactNumber: string;
  email: string;
  address: string;
  licenseExpiryDate: string;
  status: DriverStatus;
  createdAt: string;
  assignedVehicleId?: number | null;
  assignedVehicleReg?: string | null;
  assignedVehicleModel?: string | null;
  activeAssignmentId?: number | null;
}

export interface Assignment {
  id: number;
  vehicleId: number;
  driverId: number;
  assignedDate: string;
  returnDate: string | null;
  purpose: string | null;
  status: AssignmentStatus;
  createdAt: string;
  vehicleReg: string;
  vehicleModel: string;
  vehicleType: VehicleType;
  driverName: string;
  driverLicense: string;
  driverContact: string;
}

export interface ServiceRecord {
  id: number;
  vehicleId: number;
  serviceDate: string;
  description: string;
  serviceCenter: string | null;
  cost: number;
  nextServiceDate: string | null;
  odometerReading: number | null;
  status: ServiceStatus;
  createdAt: string;
  vehicleReg: string;
  vehicleModel: string;
  vehicleManufacturer: string;
}

export interface ExpiryAlert {
  id: string;
  category: 'Insurance' | 'Document' | 'Driver Licence' | 'Upcoming Service';
  severity: 'overdue' | 'urgent' | 'upcoming';
  title: string;
  subtitle: string;
  dueDate: string;
  daysRemaining: number;
  entityType: 'vehicle' | 'driver' | 'service';
  entityId: number;
}

export interface DashboardSummary {
  stats: {
    totalVehicles: number;
    availableVehicles: number;
    assignedVehicles: number;
    maintenanceVehicles: number;
    retiredVehicles: number;
    totalDrivers: number;
    activeDrivers: number;
    upcomingServiceCount: number;
    expiringAlertsCount: number;
    totalMaintenanceSpend: number;
  };
  statusDistribution: { name: string; value: number; color: string }[];
  typeDistribution: { name: string; count: number }[];
  fuelDistribution: { name: string; count: number }[];
  monthlyCosts: { month: string; cost: number; count: number }[];
  alerts: ExpiryAlert[];
}
