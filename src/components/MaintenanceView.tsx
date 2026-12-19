import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Edit2,
  Plus,
  Trash2,
  Wrench,
} from 'lucide-react';
import type { ExpiryAlert, ServiceRecord, ServiceStatus, Vehicle } from '../shared/types.ts';
import { formatCurrency, formatDate, formatDaysLabel, todayIso } from '../lib/format.ts';
import { ConfirmDialog, Modal } from './Modal.tsx';

interface MaintenanceViewProps {
  services: ServiceRecord[];
  vehicles: Vehicle[];
  alerts: ExpiryAlert[];
  preselectedVehicleId?: number | null;
  onClearPreselectedVehicle: () => void;
  onCreateService: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateService: (id: number, payload: Record<string, unknown>) => Promise<void>;
  onDeleteService: (id: number) => Promise<void>;
}

const emptyServiceForm = (vehicleId = '') => ({
  vehicleId,
  serviceDate: todayIso(),
  description: '',
  serviceCenter: '',
  cost: '',
  nextServiceDate: '',
  odometerReading: '',
  status: 'Completed' as ServiceStatus,
});

const STATUS_COLOR: Record<ServiceStatus, string> = {
  Completed: 'text-emerald-700',
  'In Progress': 'text-[#EA580C]',
  Scheduled: 'text-blue-700',
};

export function MaintenanceView({
  services,
  vehicles,
  alerts,
  preselectedVehicleId,
  onClearPreselectedVehicle,
  onCreateService,
  onUpdateService,
  onDeleteService,
}: MaintenanceViewProps) {
  const [subTab, setSubTab] = useState<'records' | 'alerts'>('records');
  const [vehicleFilter, setVehicleFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceRecord | null>(null);
  const [form, setForm] = useState(emptyServiceForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<ServiceRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (preselectedVehicleId) {
      setEditing(null);
      setForm(emptyServiceForm(String(preselectedVehicleId)));
      setFormError(null);
      setModalOpen(true);
      onClearPreselectedVehicle();
    }
  }, [preselectedVehicleId, onClearPreselectedVehicle]);

  const filtered = services.filter((s) =>
    vehicleFilter === 'All' ? true : String(s.vehicleId) === vehicleFilter,
  );

  const totalCost = filtered.reduce((acc, s) => acc + s.cost, 0);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyServiceForm(vehicles[0] ? String(vehicles[0].id) : ''));
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (s: ServiceRecord) => {
    setEditing(s);
    setForm({
      vehicleId: String(s.vehicleId),
      serviceDate: s.serviceDate,
      description: s.description,
      serviceCenter: s.serviceCenter ?? '',
      cost: String(s.cost),
      nextServiceDate: s.nextServiceDate ?? '',
      odometerReading: s.odometerReading !== null ? String(s.odometerReading) : '',
      status: s.status,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!form.vehicleId || !form.serviceDate) {
      setFormError('Select a vehicle and service date.');
      return;
    }
    if (form.description.trim().length < 3) {
      setFormError('Provide a short maintenance description.');
      return;
    }
    const costNum = Number(form.cost);
    if (Number.isNaN(costNum) || costNum < 0) {
      setFormError('Service cost must be a valid non-negative amount.');
      return;
    }

    const payload = {
      vehicleId: Number(form.vehicleId),
      serviceDate: form.serviceDate,
      description: form.description.trim(),
      serviceCenter: form.serviceCenter.trim() || null,
      cost: costNum,
      nextServiceDate: form.nextServiceDate || null,
      odometerReading: form.odometerReading ? Math.round(Number(form.odometerReading)) : null,
      status: form.status,
    };

    setSaving(true);
    try {
      if (editing) {
        await onUpdateService(editing.id, payload);
      } else {
        await onCreateService(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save service record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await onDeleteService(confirmDelete.id);
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5 animate-view-enter">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setSubTab('records')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'records'
                  ? 'bg-white text-[#0B1F3A] shadow-xs'
                  : 'text-slate-600 hover:text-[#0B1F3A]'
              }`}
            >
              Service Records ({services.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('alerts')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'alerts'
                  ? 'bg-white text-[#0B1F3A] shadow-xs'
                  : 'text-slate-600 hover:text-[#0B1F3A]'
              }`}
            >
              Reminders &amp; Expiries ({alerts.length})
            </button>
          </div>

          {subTab === 'records' && (
            <select
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              aria-label="Filter service records by vehicle"
              className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#0B1F3A]"
            >
              <option value="All">All Vehicles</option>
              {vehicles.map((v) => (
                <option key={v.id} value={String(v.id)}>
                  {v.registrationNumber} — {v.model}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-4 shrink-0">
          {subTab === 'records' && (
            <div className="text-right hidden sm:block">
              <p className="text-[11px] text-slate-500">Filtered Spend</p>
              <p className="font-mono text-sm font-bold text-[#0B1F3A] tabular-nums">
                {formatCurrency(totalCost)}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Service Record
          </button>
        </div>
      </div>

      {subTab === 'records' ? (
        filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <Wrench className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="font-display text-base font-semibold text-[#0B1F3A]">
              No service records found
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              Log inspections, repairs, and scheduled preventive services with cost tracking.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Vehicle</th>
                    <th className="py-3 px-4">Service Date</th>
                    <th className="py-3 px-4">Maintenance Description</th>
                    <th className="py-3 px-4">Workshop</th>
                    <th className="py-3 px-4">Next Service</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Cost</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-mono text-xs font-semibold text-[#0B1F3A]">
                          {s.vehicleReg}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {s.vehicleManufacturer} {s.vehicleModel}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                        {formatDate(s.serviceDate)}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-800 max-w-xs">
                        {s.description}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {s.serviceCenter ?? '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                        {formatDate(s.nextServiceDate)}
                      </td>
                      <td className={`py-3 px-4 text-xs font-semibold whitespace-nowrap ${STATUS_COLOR[s.status]}`}>
                        {s.status}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-right text-[#0B1F3A] whitespace-nowrap tabular-nums">
                        {formatCurrency(s.cost)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            aria-label="Edit service record"
                            className="p-1.5 text-slate-500 hover:text-[#0B1F3A] hover:bg-slate-100 rounded-lg cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(s)}
                            aria-label="Delete service record"
                            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {alerts.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              No overdue or upcoming reminders within the next 45 days.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {alerts.map((a) => {
                const isOverdue = a.severity === 'overdue';
                const isUrgent = a.severity === 'urgent';
                const Icon =
                  a.category === 'Upcoming Service' ? CalendarClock : AlertTriangle;
                return (
                  <div
                    key={a.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <Icon
                        className={`w-5 h-5 mt-0.5 shrink-0 ${
                          isOverdue
                            ? 'text-red-600'
                            : isUrgent
                              ? 'text-[#EA580C]'
                              : 'text-[#0B1F3A]'
                        }`}
                      />
                      <div>
                        <p className="text-sm font-semibold text-[#0B1F3A]">{a.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {a.category} · {a.subtitle}
                        </p>
                      </div>
                    </div>
                    <div className="sm:text-right shrink-0 pl-8 sm:pl-0">
                      <p
                        className={`font-mono text-xs font-bold tabular-nums ${
                          isOverdue
                            ? 'text-red-600'
                            : isUrgent
                              ? 'text-[#EA580C]'
                              : 'text-slate-700'
                        }`}
                      >
                        {formatDaysLabel(a.daysRemaining)}
                      </p>
                      <p className="font-mono text-xs text-slate-500 tabular-nums">
                        Due {formatDate(a.dueDate)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Update Service Record' : 'Log Maintenance / Service Record'}
        subtitle="Marking a record In Progress automatically sets the vehicle status to Maintenance."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Vehicle *</label>
              <select
                required
                disabled={Boolean(editing)}
                value={form.vehicleId}
                onChange={(e) => setForm({ ...form, vehicleId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A] disabled:bg-slate-100"
              >
                <option value="">Select vehicle...</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.registrationNumber} — {v.manufacturer} {v.model}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Service Date *
              </label>
              <input
                type="date"
                required
                value={form.serviceDate}
                onChange={(e) => setForm({ ...form, serviceDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status *</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as ServiceStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              >
                <option value="Completed">Completed</option>
                <option value="In Progress">In Progress</option>
                <option value="Scheduled">Scheduled</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Service Cost ($) *
              </label>
              <input
                type="number"
                required
                min={0}
                step="0.01"
                value={form.cost}
                onChange={(e) => setForm({ ...form, cost: e.target.value })}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Next Service Due Date
              </label>
              <input
                type="date"
                value={form.nextServiceDate}
                onChange={(e) => setForm({ ...form, nextServiceDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Service Center / Workshop
              </label>
              <input
                type="text"
                value={form.serviceCenter}
                onChange={(e) => setForm({ ...form, serviceCenter: e.target.value })}
                placeholder="e.g. Metro Fleet Workshop"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Odometer Reading (km)
              </label>
              <input
                type="number"
                min={0}
                value={form.odometerReading}
                onChange={(e) => setForm({ ...form, odometerReading: e.target.value })}
                placeholder="Optional"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Maintenance Description *
              </label>
              <textarea
                rows={3}
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe inspections, parts replaced, or repair work..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#132E52] rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Service Record'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Service Record"
        message="Permanently delete this maintenance entry from the vehicle history?"
        confirmLabel="Delete Record"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
