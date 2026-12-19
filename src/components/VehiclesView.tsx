import { useState } from 'react';
import {
  Car,
  Edit2,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import type {
  FuelType,
  ImageKey,
  ServiceRecord,
  Vehicle,
  VehicleStatus,
  VehicleType,
} from '../shared/types.ts';
import {
  daysUntil,
  formatCurrency,
  formatDate,
  formatDaysLabel,
  todayIso,
} from '../lib/format.ts';
import { getVehicleImage } from '../lib/images.ts';
import { ConfirmDialog, Modal } from './Modal.tsx';

const VEHICLE_TYPES: VehicleType[] = ['SUV', 'Sedan', 'Van', 'Truck', 'Shuttle', 'Pickup'];
const FUEL_TYPES: FuelType[] = ['Petrol', 'Diesel', 'Electric', 'Hybrid'];
const VEHICLE_STATUSES: VehicleStatus[] = ['Available', 'Assigned', 'Maintenance', 'Retired'];

const STATUS_COLOR: Record<VehicleStatus, string> = {
  Available: 'text-emerald-700',
  Assigned: 'text-blue-700',
  Maintenance: 'text-[#EA580C]',
  Retired: 'text-slate-500',
};

interface VehiclesViewProps {
  vehicles: Vehicle[];
  services: ServiceRecord[];
  selectedVehicle: Vehicle | null;
  onSelectVehicle: (v: Vehicle | null) => void;
  showAddModal: boolean;
  onSetShowAddModal: (open: boolean) => void;
  onCreateVehicle: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateVehicle: (id: number, payload: Record<string, unknown>) => Promise<void>;
  onDeleteVehicle: (id: number) => Promise<void>;
  onLogServiceForVehicle: (vehicleId: number) => void;
}

const emptyForm = () => ({
  registrationNumber: '',
  manufacturer: '',
  model: '',
  vehicleType: 'SUV' as VehicleType,
  purchaseDate: todayIso(),
  fuelType: 'Petrol' as FuelType,
  insuranceExpiryDate: '',
  documentExpiryDate: '',
  insurancePolicyNumber: '',
  mileage: '0',
  status: 'Available' as VehicleStatus,
  imageKey: 'suv' as ImageKey,
  notes: '',
});

export function VehiclesView({
  vehicles,
  services,
  selectedVehicle,
  onSelectVehicle,
  showAddModal,
  onSetShowAddModal,
  onCreateVehicle,
  onUpdateVehicle,
  onDeleteVehicle,
  onLogServiceForVehicle,
}: VehiclesViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Vehicle | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});

  const filtered = vehicles.filter((v) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      v.registrationNumber.toLowerCase().includes(q) ||
      v.model.toLowerCase().includes(q) ||
      v.manufacturer.toLowerCase().includes(q);
    const matchesType = typeFilter === 'All' || v.vehicleType === typeFilter;
    const matchesStatus = statusFilter === 'All' || v.status === statusFilter;
    return matchesSearch && matchesType && matchesStatus;
  });

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError(null);
    onSetShowAddModal(true);
  };

  const openEdit = (v: Vehicle) => {
    setEditing(v);
    setForm({
      registrationNumber: v.registrationNumber,
      manufacturer: v.manufacturer,
      model: v.model,
      vehicleType: v.vehicleType,
      purchaseDate: v.purchaseDate,
      fuelType: v.fuelType,
      insuranceExpiryDate: v.insuranceExpiryDate,
      documentExpiryDate: v.documentExpiryDate ?? '',
      insurancePolicyNumber: v.insurancePolicyNumber ?? '',
      mileage: String(v.mileage),
      status: v.status,
      imageKey: v.imageKey,
      notes: v.notes ?? '',
    });
    setFormError(null);
    onSetShowAddModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (form.registrationNumber.trim().length < 3) {
      setFormError('Enter a valid registration number (minimum 3 characters).');
      return;
    }
    if (!form.manufacturer.trim() || !form.model.trim()) {
      setFormError('Manufacturer and model are required.');
      return;
    }
    if (!form.purchaseDate || !form.insuranceExpiryDate) {
      setFormError('Purchase date and insurance expiry date are required.');
      return;
    }
    const mileageNum = Number(form.mileage);
    if (Number.isNaN(mileageNum) || mileageNum < 0) {
      setFormError('Mileage must be a valid non-negative number.');
      return;
    }

    const payload = {
      registrationNumber: form.registrationNumber.trim().toUpperCase(),
      manufacturer: form.manufacturer.trim(),
      model: form.model.trim(),
      vehicleType: form.vehicleType,
      purchaseDate: form.purchaseDate,
      fuelType: form.fuelType,
      insuranceExpiryDate: form.insuranceExpiryDate,
      documentExpiryDate: form.documentExpiryDate || null,
      insurancePolicyNumber: form.insurancePolicyNumber.trim() || null,
      mileage: Math.round(mileageNum),
      status: form.status,
      imageKey: form.imageKey,
      notes: form.notes.trim() || null,
    };

    setSaving(true);
    try {
      if (editing) {
        await onUpdateVehicle(editing.id, payload);
      } else {
        await onCreateVehicle(payload);
      }
      onSetShowAddModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save vehicle.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await onDeleteVehicle(confirmDelete.id);
      if (selectedVehicle?.id === confirmDelete.id) onSelectVehicle(null);
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const selectedServices = selectedVehicle
    ? services.filter((s) => s.vehicleId === selectedVehicle.id)
    : [];

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search registration number or model..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#0B1F3A] focus:ring-1 focus:ring-[#0B1F3A]"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by vehicle type"
            className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#0B1F3A]"
          >
            <option value="All">All Types</option>
            {VEHICLE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by vehicle status"
            className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#0B1F3A]"
          >
            <option value="All">All Statuses</option>
            {VEHICLE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Card grid view"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'grid' ? 'bg-white text-[#0B1F3A] shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'table' ? 'bg-white text-[#0B1F3A] shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Vehicle
          </button>
        </div>
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between text-xs text-slate-500 px-1">
        <span className="tabular-nums">
          Showing {filtered.length} of {vehicles.length} vehicles
        </span>
        {(search || typeFilter !== 'All' || statusFilter !== 'All') && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setTypeFilter('All');
              setStatusFilter('All');
            }}
            className="text-[#EA580C] font-medium hover:underline cursor-pointer"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Empty state */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Car className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="font-display text-base font-semibold text-[#0B1F3A]">
            No matching vehicles found
          </h3>
          <p className="text-sm text-slate-500 mt-1">
            Try adjusting your search or filter criteria, or add a new vehicle to the fleet.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B1F3A] rounded-lg hover:bg-[#132E52] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Vehicle
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((v) => {
            const insDays = daysUntil(v.insuranceExpiryDate);
            const insWarning = insDays !== null && insDays <= 30;
            return (
              <div
                key={v.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-[#0B1F3A]/40 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectVehicle(v)}
                  className="aspect-[4/3] w-full bg-slate-100 overflow-hidden cursor-pointer group"
                >
                  {!brokenImages[v.id] ? (
                    <img
                      src={getVehicleImage(v.imageKey)}
                      alt={`${v.manufacturer} ${v.model}`}
                      referrerPolicy="no-referrer"
                      onError={() => setBrokenImages((p) => ({ ...p, [v.id]: true }))}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <Car className="w-10 h-10" />
                    </div>
                  )}
                </button>
                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                      {v.registrationNumber}
                    </span>
                    <span className={`font-semibold ${STATUS_COLOR[v.status]}`}>{v.status}</span>
                  </div>
                  <h3 className="mt-1 font-display text-base font-semibold text-[#0B1F3A] truncate">
                    {v.manufacturer} {v.model}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {v.vehicleType} · {v.fuelType} · {v.mileage.toLocaleString()} km
                  </p>
                  <div className="mt-3 pt-3 border-t border-slate-100 space-y-1 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Driver</span>
                      <span className="font-medium text-slate-800 truncate">
                        {v.assignedDriverName ?? 'Unassigned'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Insurance exp.</span>
                      <span
                        className={`font-mono tabular-nums ${
                          insDays !== null && insDays < 0
                            ? 'text-red-600 font-semibold'
                            : insWarning
                              ? 'text-[#EA580C] font-semibold'
                              : 'text-slate-700'
                        }`}
                      >
                        {formatDate(v.insuranceExpiryDate)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectVehicle(v)}
                      className="text-xs font-semibold text-[#0B1F3A] hover:text-[#EA580C] cursor-pointer"
                    >
                      Details &amp; History
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(v)}
                        aria-label={`Edit ${v.registrationNumber}`}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#0B1F3A] hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(v)}
                        aria-label={`Delete ${v.registrationNumber}`}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Registration</th>
                  <th className="py-3 px-4">Vehicle</th>
                  <th className="py-3 px-4">Type / Fuel</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Assigned Driver</th>
                  <th className="py-3 px-4">Insurance Expiry</th>
                  <th className="py-3 px-4 text-right">Mileage</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((v) => {
                  const insDays = daysUntil(v.insuranceExpiryDate);
                  return (
                    <tr key={v.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0B1F3A] whitespace-nowrap tabular-nums">
                        <button
                          type="button"
                          onClick={() => onSelectVehicle(v)}
                          className="hover:text-[#EA580C] cursor-pointer"
                        >
                          {v.registrationNumber}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#0B1F3A] whitespace-nowrap">
                          {v.manufacturer} {v.model}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {v.vehicleType} · {v.fuelType}
                      </td>
                      <td className={`py-3 px-4 text-xs font-semibold whitespace-nowrap ${STATUS_COLOR[v.status]}`}>
                        {v.status}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {v.assignedDriverName ?? 'Unassigned'}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs whitespace-nowrap tabular-nums">
                        <span
                          className={
                            insDays !== null && insDays < 0
                              ? 'text-red-600 font-semibold'
                              : insDays !== null && insDays <= 30
                                ? 'text-[#EA580C] font-semibold'
                                : 'text-slate-600'
                          }
                        >
                          {formatDate(v.insuranceExpiryDate)}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-right text-slate-700 whitespace-nowrap tabular-nums">
                        {v.mileage.toLocaleString()} km
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(v)}
                            className="p-1.5 text-slate-500 hover:text-[#0B1F3A] hover:bg-slate-100 rounded-lg cursor-pointer"
                            aria-label={`Edit ${v.registrationNumber}`}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(v)}
                            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                            aria-label={`Delete ${v.registrationNumber}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Vehicle Detail Slide-Over Drawer */}
      {selectedVehicle && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#061326]/50 backdrop-blur-[2px]"
          onClick={() => onSelectVehicle(null)}
        >
          <div
            className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden animate-view-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 px-6 py-4 bg-[#0B1F3A] text-white">
              <div>
                <p className="font-mono text-xs text-[#F97316] font-semibold">
                  {selectedVehicle.registrationNumber}
                </p>
                <h2 className="font-display text-xl font-bold mt-0.5">
                  {selectedVehicle.manufacturer} {selectedVehicle.model}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onSelectVehicle(null)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Close drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              <div className="aspect-[16/9] bg-slate-100 overflow-hidden">
                <img
                  src={getVehicleImage(selectedVehicle.imageKey)}
                  alt={`${selectedVehicle.manufacturer} ${selectedVehicle.model}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="p-6 space-y-6">
                {/* Specs */}
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Status</p>
                    <p className={`font-semibold mt-0.5 ${STATUS_COLOR[selectedVehicle.status]}`}>
                      {selectedVehicle.status}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Type · Fuel</p>
                    <p className="font-medium text-[#0B1F3A] mt-0.5">
                      {selectedVehicle.vehicleType} · {selectedVehicle.fuelType}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Purchase Date</p>
                    <p className="font-mono text-xs font-medium text-[#0B1F3A] mt-0.5 tabular-nums">
                      {formatDate(selectedVehicle.purchaseDate)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Odometer</p>
                    <p className="font-mono text-xs font-medium text-[#0B1F3A] mt-0.5 tabular-nums">
                      {selectedVehicle.mileage.toLocaleString()} km
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Insurance Expiry</p>
                    <p className="font-mono text-xs font-medium text-[#0B1F3A] mt-0.5 tabular-nums">
                      {formatDate(selectedVehicle.insuranceExpiryDate)}{' '}
                      <span className="text-slate-500">
                        ({formatDaysLabel(daysUntil(selectedVehicle.insuranceExpiryDate))})
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Fitness Document</p>
                    <p className="font-mono text-xs font-medium text-[#0B1F3A] mt-0.5 tabular-nums">
                      {formatDate(selectedVehicle.documentExpiryDate)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Policy Number</p>
                    <p className="font-mono text-xs text-slate-700 mt-0.5">
                      {selectedVehicle.insurancePolicyNumber ?? '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Assigned Driver</p>
                    <p className="font-medium text-[#0B1F3A] mt-0.5">
                      {selectedVehicle.assignedDriverName ?? 'Unassigned'}
                    </p>
                  </div>
                </div>

                {selectedVehicle.notes && (
                  <div className="pt-4 border-t border-slate-100">
                    <p className="text-xs text-slate-500 mb-1">Operational Notes</p>
                    <p className="text-sm text-slate-700 leading-relaxed">{selectedVehicle.notes}</p>
                  </div>
                )}

                {/* Maintenance History */}
                <div className="pt-4 border-t border-slate-200">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-[#0B1F3A]">
                        Maintenance History
                      </h3>
                      <p className="text-xs text-slate-500">
                        Total logged spend:{' '}
                        <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                          {formatCurrency(selectedVehicle.totalServiceCost ?? 0)}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onLogServiceForVehicle(selectedVehicle.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] rounded-lg transition-colors cursor-pointer"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      Log Service
                    </button>
                  </div>

                  {selectedServices.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4">
                      No maintenance records logged for this vehicle yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {selectedServices.map((s) => (
                        <div key={s.id} className="py-3">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-mono text-xs text-slate-500 tabular-nums">
                              {formatDate(s.serviceDate)} · {s.status}
                            </span>
                            <span className="font-mono text-xs font-semibold text-[#0B1F3A] tabular-nums">
                              {formatCurrency(s.cost)}
                            </span>
                          </div>
                          <p className="text-sm text-slate-800 mt-1">{s.description}</p>
                          {s.nextServiceDate && (
                            <p className="text-xs text-[#EA580C] mt-1 font-mono tabular-nums">
                              Next service due: {formatDate(s.nextServiceDate)}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  const v = selectedVehicle;
                  onSelectVehicle(null);
                  openEdit(v);
                }}
                className="px-4 py-2 text-sm font-semibold text-[#0B1F3A] bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Edit Vehicle
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(selectedVehicle)}
                className="px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={showAddModal}
        onClose={() => onSetShowAddModal(false)}
        title={editing ? 'Update Vehicle Details' : 'Register New Vehicle'}
        subtitle="All required vehicle and insurance document fields are validated before saving."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Registration Number *
              </label>
              <input
                type="text"
                required
                value={form.registrationNumber}
                onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                placeholder="e.g. KA-01-FP-9012"
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Manufacturer *
              </label>
              <input
                type="text"
                required
                value={form.manufacturer}
                onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                placeholder="e.g. Toyota, Ford, Volvo"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Vehicle Model *
              </label>
              <input
                type="text"
                required
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                placeholder="e.g. E-Transit Cargo"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Vehicle Type *
              </label>
              <select
                value={form.vehicleType}
                onChange={(e) => {
                  const vt = e.target.value as VehicleType;
                  const mapped: ImageKey =
                    vt === 'Sedan'
                      ? 'sedan'
                      : vt === 'Van'
                        ? 'van'
                        : vt === 'Truck' || vt === 'Pickup'
                          ? 'truck'
                          : vt === 'Shuttle'
                            ? 'shuttle'
                            : 'suv';
                  setForm({ ...form, vehicleType: vt, imageKey: mapped });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              >
                {VEHICLE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fuel Type *
              </label>
              <select
                value={form.fuelType}
                onChange={(e) => setForm({ ...form, fuelType: e.target.value as FuelType })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              >
                {FUEL_TYPES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status *
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as VehicleStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              >
                {VEHICLE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Purchase Date *
              </label>
              <input
                type="date"
                required
                value={form.purchaseDate}
                onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Odometer Mileage (km)
              </label>
              <input
                type="number"
                min={0}
                value={form.mileage}
                onChange={(e) => setForm({ ...form, mileage: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Insurance Expiry Date *
              </label>
              <input
                type="date"
                required
                value={form.insuranceExpiryDate}
                onChange={(e) => setForm({ ...form, insuranceExpiryDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fitness / Document Expiry Date
              </label>
              <input
                type="date"
                value={form.documentExpiryDate}
                onChange={(e) => setForm({ ...form, documentExpiryDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Insurance Policy Number
              </label>
              <input
                type="text"
                value={form.insurancePolicyNumber}
                onChange={(e) => setForm({ ...form, insurancePolicyNumber: e.target.value })}
                placeholder="e.g. POL-COM-48219"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Equipment, depot bay, or usage notes..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onSetShowAddModal(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#132E52] rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Register Vehicle'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Vehicle"
        message={
          confirmDelete
            ? `Permanently delete ${confirmDelete.registrationNumber} (${confirmDelete.manufacturer} ${confirmDelete.model}) along with its assignment and service history?`
            : ''
        }
        confirmLabel="Delete Vehicle"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
