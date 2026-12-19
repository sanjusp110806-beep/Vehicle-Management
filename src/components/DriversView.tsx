import { useState } from 'react';
import { Edit2, Plus, Search, Trash2, Users, Link2 } from 'lucide-react';
import type { Driver, DriverStatus } from '../shared/types.ts';
import { daysUntil, formatDate, formatDaysLabel } from '../lib/format.ts';
import { ConfirmDialog, Modal } from './Modal.tsx';

interface DriversViewProps {
  drivers: Driver[];
  onCreateDriver: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateDriver: (id: number, payload: Record<string, unknown>) => Promise<void>;
  onDeleteDriver: (id: number) => Promise<void>;
  onAssignDriver: (driverId: number) => void;
}

const emptyDriverForm = () => ({
  fullName: '',
  licenseNumber: '',
  contactNumber: '',
  email: '',
  address: '',
  licenseExpiryDate: '',
  status: 'Active' as DriverStatus,
});

const STATUS_COLOR: Record<DriverStatus, string> = {
  Active: 'text-emerald-700',
  'On Leave': 'text-[#EA580C]',
  Inactive: 'text-slate-500',
};

export function DriversView({
  drivers,
  onCreateDriver,
  onUpdateDriver,
  onDeleteDriver,
  onAssignDriver,
}: DriversViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Driver | null>(null);
  const [form, setForm] = useState(emptyDriverForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Driver | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = drivers.filter((d) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      d.fullName.toLowerCase().includes(q) ||
      d.licenseNumber.toLowerCase().includes(q) ||
      d.email.toLowerCase().includes(q) ||
      (d.assignedVehicleReg ?? '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'All' || d.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const openCreate = () => {
    setEditing(null);
    setForm(emptyDriverForm());
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (d: Driver) => {
    setEditing(d);
    setForm({
      fullName: d.fullName,
      licenseNumber: d.licenseNumber,
      contactNumber: d.contactNumber,
      email: d.email,
      address: d.address,
      licenseExpiryDate: d.licenseExpiryDate,
      status: d.status,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (form.fullName.trim().length < 2) {
      setFormError('Enter the driver full name.');
      return;
    }
    if (form.licenseNumber.trim().length < 4) {
      setFormError('Enter a valid driving licence number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setFormError('Enter a valid email address.');
      return;
    }
    if (!form.contactNumber.trim() || !form.address.trim() || !form.licenseExpiryDate) {
      setFormError('Contact number, address, and licence expiry date are required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        fullName: form.fullName.trim(),
        licenseNumber: form.licenseNumber.trim().toUpperCase(),
        contactNumber: form.contactNumber.trim(),
        email: form.email.trim().toLowerCase(),
        address: form.address.trim(),
        licenseExpiryDate: form.licenseExpiryDate,
        status: form.status,
      };
      if (editing) {
        await onUpdateDriver(editing.id, payload);
      } else {
        await onCreateDriver(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save driver.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await onDeleteDriver(confirmDelete.id);
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5 animate-view-enter">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, licence, or assigned vehicle..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#0B1F3A]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter drivers by status"
            className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#0B1F3A]"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="On Leave">On Leave</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Register Driver
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="font-display text-base font-semibold text-[#0B1F3A]">No drivers found</h3>
          <p className="text-sm text-slate-500 mt-1">
            Register licensed drivers to assign vehicles and track licence renewals.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B1F3A] rounded-lg hover:bg-[#132E52] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Register Driver
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Driver</th>
                  <th className="py-3 px-4">Driving Licence</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Licence Expiry</th>
                  <th className="py-3 px-4">Assigned Vehicle</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((d) => {
                  const days = daysUntil(d.licenseExpiryDate);
                  return (
                    <tr key={d.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#0B1F3A] whitespace-nowrap">
                          {d.fullName}
                        </p>
                        <p className="text-xs text-slate-500 max-w-[240px] truncate">{d.address}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                        {d.licenseNumber}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-mono text-xs text-slate-700 whitespace-nowrap">
                          {d.contactNumber}
                        </p>
                        <p className="text-xs text-slate-500">{d.email}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs whitespace-nowrap tabular-nums">
                        <span
                          className={
                            days !== null && days < 0
                              ? 'text-red-600 font-semibold'
                              : days !== null && days <= 30
                                ? 'text-[#EA580C] font-semibold'
                                : 'text-slate-700'
                          }
                        >
                          {formatDate(d.licenseExpiryDate)}
                        </span>
                        {days !== null && days <= 45 && (
                          <span className="block text-[11px] text-slate-500">
                            {formatDaysLabel(days)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        {d.assignedVehicleReg ? (
                          <div>
                            <p className="font-mono font-semibold text-[#0B1F3A]">
                              {d.assignedVehicleReg}
                            </p>
                            <p className="text-slate-500">{d.assignedVehicleModel}</p>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onAssignDriver(d.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] hover:underline cursor-pointer"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            Assign vehicle
                          </button>
                        )}
                      </td>
                      <td className={`py-3 px-4 text-xs font-semibold whitespace-nowrap ${STATUS_COLOR[d.status]}`}>
                        {d.status}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(d)}
                            aria-label={`Edit ${d.fullName}`}
                            className="p-1.5 text-slate-500 hover:text-[#0B1F3A] hover:bg-slate-100 rounded-lg cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(d)}
                            aria-label={`Delete ${d.fullName}`}
                            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Update Driver Profile' : 'Register New Driver'}
        subtitle="Track driving licence validity, contact details, and fleet eligibility."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="e.g. Arjun Menon"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Driving Licence Number *
              </label>
              <input
                type="text"
                required
                value={form.licenseNumber}
                onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
                placeholder="e.g. KA01-2021-0048219"
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contact Number *
              </label>
              <input
                type="tel"
                required
                value={form.contactNumber}
                onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                placeholder="+91 98450 22104"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="driver@company.com"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Licence Expiry Date *
              </label>
              <input
                type="date"
                required
                value={form.licenseExpiryDate}
                onChange={(e) => setForm({ ...form, licenseExpiryDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status *</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as DriverStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
              >
                <option value="Active">Active</option>
                <option value="On Leave">On Leave</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Address *</label>
              <textarea
                rows={2}
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Residential street address, city, postal code"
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
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Register Driver'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Driver"
        message={
          confirmDelete
            ? `Remove ${confirmDelete.fullName} from the driver directory? Any currently assigned vehicle will return to Available status.`
            : ''
        }
        confirmLabel="Delete Driver"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
