import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import type { Driver, ServiceRecord, Vehicle } from '../shared/types.ts';
import { csvEscape, downloadTextFile, formatCurrency, formatDate, todayIso } from '../lib/format.ts';

interface ReportsViewProps {
  vehicles: Vehicle[];
  drivers: Driver[];
  services: ServiceRecord[];
  adminEmail: string;
}

type ReportType = 'fleet' | 'maintenance' | 'drivers';

export function ReportsView({ vehicles, drivers, services, adminEmail }: ReportsViewProps) {
  const [reportType, setReportType] = useState<ReportType>('fleet');

  const totalSpend = services.reduce((acc, s) => acc + s.cost, 0);
  const availableCount = vehicles.filter((v) => v.status === 'Available').length;
  const assignedCount = vehicles.filter((v) => v.status === 'Assigned').length;
  const maintenanceCount = vehicles.filter((v) => v.status === 'Maintenance').length;

  const handleExportCsv = () => {
    const dateStamp = todayIso();
    if (reportType === 'fleet') {
      const header = [
        'Registration',
        'Manufacturer',
        'Model',
        'Type',
        'Fuel',
        'Purchase Date',
        'Insurance Expiry',
        'Document Expiry',
        'Mileage (km)',
        'Status',
        'Assigned Driver',
        'Total Service Cost',
      ].join(',');
      const rows = vehicles.map((v) =>
        [
          v.registrationNumber,
          v.manufacturer,
          v.model,
          v.vehicleType,
          v.fuelType,
          v.purchaseDate,
          v.insuranceExpiryDate,
          v.documentExpiryDate ?? '',
          v.mileage,
          v.status,
          v.assignedDriverName ?? 'Unassigned',
          (v.totalServiceCost ?? 0).toFixed(2),
        ]
          .map(csvEscape)
          .join(','),
      );
      downloadTextFile(`fleetpulse-vehicle-report-${dateStamp}.csv`, [header, ...rows].join('\n'), 'text/csv;charset=utf-8');
    } else if (reportType === 'maintenance') {
      const header = [
        'Service Date',
        'Vehicle Reg',
        'Model',
        'Description',
        'Service Center',
        'Next Service Date',
        'Odometer (km)',
        'Status',
        'Cost ($)',
      ].join(',');
      const rows = services.map((s) =>
        [
          s.serviceDate,
          s.vehicleReg,
          `${s.vehicleManufacturer} ${s.vehicleModel}`,
          s.description,
          s.serviceCenter ?? '',
          s.nextServiceDate ?? '',
          s.odometerReading ?? '',
          s.status,
          s.cost.toFixed(2),
        ]
          .map(csvEscape)
          .join(','),
      );
      downloadTextFile(`fleetpulse-maintenance-report-${dateStamp}.csv`, [header, ...rows].join('\n'), 'text/csv;charset=utf-8');
    } else {
      const header = [
        'Full Name',
        'Licence Number',
        'Contact Number',
        'Email',
        'Address',
        'Licence Expiry',
        'Status',
        'Assigned Vehicle',
      ].join(',');
      const rows = drivers.map((d) =>
        [
          d.fullName,
          d.licenseNumber,
          d.contactNumber,
          d.email,
          d.address,
          d.licenseExpiryDate,
          d.status,
          d.assignedVehicleReg ?? 'Unassigned',
        ]
          .map(csvEscape)
          .join(','),
      );
      downloadTextFile(`fleetpulse-driver-report-${dateStamp}.csv`, [header, ...rows].join('\n'), 'text/csv;charset=utf-8');
    }
  };

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Controls bar (hidden on print) */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
          {(
            [
              ['fleet', 'Fleet Inventory'],
              ['maintenance', 'Maintenance History'],
              ['drivers', 'Driver Roster'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setReportType(key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                reportType === key
                  ? 'bg-white text-[#0B1F3A] shadow-xs'
                  : 'text-slate-600 hover:text-[#0B1F3A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#0B1F3A] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#132E52] rounded-lg transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print Report
          </button>
        </div>
      </div>

      {/* Printable Report Sheet */}
      <div className="print-container bg-white border border-slate-200 rounded-xl p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b-2 border-[#0B1F3A]">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#EA580C] uppercase">
              FleetPulse · Official Management Report
            </p>
            <h2 className="font-display text-2xl font-bold text-[#0B1F3A] mt-1">
              {reportType === 'fleet'
                ? 'Vehicle Fleet Inventory Report'
                : reportType === 'maintenance'
                  ? 'Maintenance & Service Expenditure Report'
                  : 'Registered Driver Roster Report'}
            </h2>
          </div>
          <div className="sm:text-right text-xs text-slate-600 font-mono">
            <p>Generated: {formatDate(todayIso())}</p>
            <p>Prepared by: {adminEmail}</p>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-b border-slate-200 print-break-avoid">
          <div>
            <p className="text-xs text-slate-500">Total Vehicles</p>
            <p className="font-display text-xl font-bold text-[#0B1F3A] tabular-nums">
              {vehicles.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Available / Assigned</p>
            <p className="font-display text-xl font-bold text-[#0B1F3A] tabular-nums">
              {availableCount} / {assignedCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Under Maintenance</p>
            <p className="font-display text-xl font-bold text-[#EA580C] tabular-nums">
              {maintenanceCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Total Service Spend</p>
            <p className="font-display text-xl font-bold text-[#0B1F3A] tabular-nums">
              {formatCurrency(totalSpend)}
            </p>
          </div>
        </div>

        {/* Report Table */}
        <div className="overflow-x-auto">
          {reportType === 'fleet' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-300 text-slate-700 font-semibold">
                  <th className="py-2.5 pr-3">Reg. No.</th>
                  <th className="py-2.5 pr-3">Make &amp; Model</th>
                  <th className="py-2.5 pr-3">Type</th>
                  <th className="py-2.5 pr-3">Fuel</th>
                  <th className="py-2.5 pr-3">Insurance Exp.</th>
                  <th className="py-2.5 pr-3">Driver</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Service Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {vehicles.map((v) => (
                  <tr key={v.id} className="print-break-avoid">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-[#0B1F3A] tabular-nums">
                      {v.registrationNumber}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-800">
                      {v.manufacturer} {v.model}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">{v.vehicleType}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{v.fuelType}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-600 tabular-nums">
                      {formatDate(v.insuranceExpiryDate)}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">
                      {v.assignedDriverName ?? 'Unassigned'}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-slate-800">{v.status}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#0B1F3A]">
                      {formatCurrency(v.totalServiceCost ?? 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'maintenance' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-300 text-slate-700 font-semibold">
                  <th className="py-2.5 pr-3">Date</th>
                  <th className="py-2.5 pr-3">Vehicle</th>
                  <th className="py-2.5 pr-3">Description</th>
                  <th className="py-2.5 pr-3">Workshop</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {services.map((s) => (
                  <tr key={s.id} className="print-break-avoid">
                    <td className="py-2.5 pr-3 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDate(s.serviceDate)}
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-[#0B1F3A] whitespace-nowrap">
                      {s.vehicleReg}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-800">{s.description}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{s.serviceCenter ?? '—'}</td>
                    <td className="py-2.5 pr-3 font-semibold text-slate-800">{s.status}</td>
                    <td className="py-2.5 text-right font-mono font-semibold tabular-nums text-[#0B1F3A]">
                      {formatCurrency(s.cost)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#0B1F3A] font-semibold">
                  <td colSpan={5} className="py-3 text-right pr-3 text-[#0B1F3A]">
                    Total Recorded Maintenance Expenditure
                  </td>
                  <td className="py-3 text-right font-mono tabular-nums text-[#0B1F3A]">
                    {formatCurrency(totalSpend)}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}

          {reportType === 'drivers' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-300 text-slate-700 font-semibold">
                  <th className="py-2.5 pr-3">Driver Name</th>
                  <th className="py-2.5 pr-3">Licence No.</th>
                  <th className="py-2.5 pr-3">Contact</th>
                  <th className="py-2.5 pr-3">Licence Exp.</th>
                  <th className="py-2.5 pr-3">Assigned Vehicle</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {drivers.map((d) => (
                  <tr key={d.id} className="print-break-avoid">
                    <td className="py-2.5 pr-3 font-semibold text-[#0B1F3A]">{d.fullName}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-600 tabular-nums">
                      {d.licenseNumber}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">{d.contactNumber}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-600 tabular-nums">
                      {formatDate(d.licenseExpiryDate)}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[#0B1F3A]">
                      {d.assignedVehicleReg ?? 'Unassigned'}
                    </td>
                    <td className="py-2.5 font-semibold text-slate-800">{d.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
