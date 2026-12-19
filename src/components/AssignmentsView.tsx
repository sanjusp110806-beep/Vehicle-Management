import { useState, useEffect } from 'react';
import { CheckCircle2, Link2, Plus, Trash2 } from 'lucide-react';
import type { Assignment, Driver, Vehicle } from '../shared/types.ts';
import { formatDate, todayIso } from '../lib/format.ts';
import { ConfirmDialog, Modal } from './Modal.tsx';

interface AssignmentsViewProps {
  assignments: Assignment[];
  vehicles: Vehicle[];
  drivers: Driver[];
  preselectedDriverId?: number | null;
  onClearPreselectedDriver: () => void;
  onCreateAssignment: (payload: {
    vehicleId: number;
    driverId: number;
    assignedDate: string;
    purpose?: string | null;
  }) => Promise<void>;
  onCompleteAssignment: (id: number) => Promise<void>;
  onDeleteAssignment: (id: number) => Promise<void>;
}

export function AssignmentsView({
  assignments,
  vehicles,
  drivers,
  preselectedDriverId,
  onClearPreselectedDriver,
  onCreateAssignment,
  onCompleteAssignment,
  onDeleteAssignment,
}: AssignmentsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [vehicleId, setVehicleId] = useState('');
  const [driverId, setDriverId] = useState('');
  const [assignedDate, setAssignedDate] = useState(todayIso());
  const [purpose, setPurpose] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [completingId, setCompletingId] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Assignment | null>(null);
  const [deleting, setDeleting] = useState(false);

  const assignableVehicles = vehicles.filter(
    (v) => v.status !== 'Maintenance' && v.status !== 'Retired',
  );

  useEffect(() => {
    if (preselectedDriverId) {
      setDriverId(String(preselectedDriverId));
      const available = vehicles.find((v) => v.status === 'Available');
      setVehicleId(available ? String(available.id) : '');
      setAssignedDate(todayIso());
      setPurpose('');
      setFormError(null);
      setModalOpen(true);
      onClearPreselectedDriver();
    }
  }, [preselectedDriverId, vehicles, onClearPreselectedDriver]);

  const activeAssignments = assignments.filter((a) => a.status === 'Active');
  const pastAssignments = assignments.filter((a) => a.status === 'Completed');

  const openModal = () => {
    const firstAvail = vehicles.find((v) => v.status === 'Available');
    const firstUnassignedDriver = drivers.find((d) => !d.assignedVehicleId && d.status === 'Active');
    setVehicleId(firstAvail ? String(firstAvail.id) : assignableVehicles[0] ? String(assignableVehicles[0].id) : '');
    setDriverId(firstUnassignedDriver ? String(firstUnassignedDriver.id) : drivers[0] ? String(drivers[0].id) : '');
    setAssignedDate(todayIso());
    setPurpose('');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!vehicleId || !driverId || !assignedDate) {
      setFormError('Select a vehicle, a driver, and an assignment date.');
      return;
    }
    setSaving(true);
    try {
      await onCreateAssignment({
        vehicleId: Number(vehicleId),
        driverId: Number(driverId),
        assignedDate,
        purpose: purpose.trim() || null,
      });
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create assignment.');
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = async (id: number) => {
    setCompletingId(id);
    try {
      await onCompleteAssignment(id);
    } finally {
      setCompletingId(null);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await onDeleteAssignment(confirmDelete.id);
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Header Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-[#0B1F3A]">
            Driver &amp; Vehicle Assignments
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {activeAssignments.length} active assignments · {pastAssignments.length} completed records
          </p>
        </div>
        <button
          type="button"
          onClick={openModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Assign Driver
        </button>
      </div>

      {/* Active Assignments */}
      <section className="space-y-3">
        <h3 className="font-display text-sm font-semibold text-[#0B1F3A]">Active Assignments</h3>
        {activeAssignments.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <Link2 className="w-9 h-9 text-slate-300 mx-auto mb-2" />
            <p className="text-sm text-slate-600 font-medium">No active vehicle assignments</p>
            <p className="text-xs text-slate-500 mt-1">
              Assign a licensed driver to any available vehicle to track utilization.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeAssignments.map((a) => (
              <div
                key={a.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-[#EA580C] tabular-nums">
                      {a.vehicleReg} · {a.vehicleType}
                    </p>
                    <h4 className="font-display text-base font-semibold text-[#0B1F3A] mt-0.5 truncate">
                      {a.vehicleModel}
                    </h4>
                  </div>
                  <span className="text-xs font-semibold text-emerald-700 shrink-0">Active</span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs pt-3 border-t border-slate-100">
                  <div>
                    <p className="text-slate-500">Assigned Driver</p>
                    <p className="font-semibold text-[#0B1F3A] mt-0.5">{a.driverName}</p>
                    <p className="font-mono text-[11px] text-slate-500">{a.driverContact}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Assigned Date</p>
                    <p className="font-mono font-medium text-[#0B1F3A] mt-0.5 tabular-nums">
                      {formatDate(a.assignedDate)}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">{a.driverLicense}</p>
                  </div>
                </div>

                {a.purpose && (
                  <p className="text-xs text-slate-600">Route / Purpose: {a.purpose}</p>
                )}

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleComplete(a.id)}
                    disabled={completingId === a.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#132E52] rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {completingId === a.id ? 'Updating...' : 'Mark Returned'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(a)}
                    aria-label="Delete assignment"
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Assignment History Table */}
      <section className="space-y-3">
        <h3 className="font-display text-sm font-semibold text-[#0B1F3A]">Assignment History</h3>
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Vehicle</th>
                  <th className="py-3 px-4">Driver</th>
                  <th className="py-3 px-4">Assigned Date</th>
                  <th className="py-3 px-4">Return Date</th>
                  <th className="py-3 px-4">Purpose</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {assignments.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-mono text-xs font-semibold text-[#0B1F3A]">
                        {a.vehicleReg}
                      </span>
                      <span className="block text-xs text-slate-500">{a.vehicleModel}</span>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-800 whitespace-nowrap">
                      {a.driverName}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDate(a.assignedDate)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDate(a.returnDate)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-[220px] truncate">
                      {a.purpose ?? '—'}
                    </td>
                    <td
                      className={`py-3 px-4 text-xs font-semibold whitespace-nowrap ${
                        a.status === 'Active' ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {a.status}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(a)}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                        aria-label="Delete assignment record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Assign Driver to Vehicle"
        subtitle="Automatically updates vehicle availability status to Assigned."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Vehicle *</label>
            <select
              required
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
            >
              <option value="">Select a vehicle...</option>
              {assignableVehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.registrationNumber} — {v.manufacturer} {v.model} ({v.status})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 mt-1">
              Vehicles under Maintenance or Retired are excluded from dispatch.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Driver *</label>
            <select
              required
              value={driverId}
              onChange={(e) => setDriverId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
            >
              <option value="">Select a driver...</option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.fullName} — {d.licenseNumber}
                  {d.assignedVehicleReg ? ` (Currently on ${d.assignedVehicleReg})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Assignment Date *
            </label>
            <input
              type="date"
              required
              value={assignedDate}
              onChange={(e) => setAssignedDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Route / Purpose
            </label>
            <input
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g. Regional depot shuttle or client transfer"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
            />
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
              {saving ? 'Assigning...' : 'Confirm Assignment'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Assignment Record"
        message="Remove this assignment entry from the history? If it is active, the vehicle will return to Available status."
        confirmLabel="Delete"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
