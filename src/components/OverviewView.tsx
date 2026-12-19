import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Car,
  CheckCircle2,
  FileWarning,
  Users,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardSummary, Vehicle } from '../shared/types.ts';
import { formatCurrency, formatDate, formatDaysLabel } from '../lib/format.ts';
import { getVehicleImage } from '../lib/images.ts';

interface OverviewViewProps {
  summary: DashboardSummary | null;
  vehicles: Vehicle[];
  loading: boolean;
  onNavigate: (tab: 'vehicles' | 'drivers' | 'assignments' | 'maintenance' | 'reports' | 'java') => void;
  onOpenVehicle: (vehicle: Vehicle) => void;
  onAddVehicle: () => void;
}

const STATUS_TEXT_COLOR: Record<string, string> = {
  Available: 'text-emerald-700',
  Assigned: 'text-[#0B1F3A]',
  Maintenance: 'text-[#EA580C]',
  Retired: 'text-slate-500',
};

export function OverviewView({
  summary,
  vehicles,
  loading,
  onNavigate,
  onOpenVehicle,
  onAddVehicle,
}: OverviewViewProps) {
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});

  if (loading || !summary) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 h-72 bg-white border border-slate-200 rounded-xl" />
          <div className="lg:col-span-7 h-72 bg-white border border-slate-200 rounded-xl" />
        </div>
      </div>
    );
  }

  const { stats, statusDistribution, monthlyCosts, alerts, typeDistribution } = summary;

  const kpis = [
    {
      label: 'Total Vehicles',
      value: stats.totalVehicles,
      sub: `${typeDistribution.length} categories`,
      icon: Car,
      accent: 'text-[#0B1F3A]',
      onClick: () => onNavigate('vehicles'),
    },
    {
      label: 'Available',
      value: stats.availableVehicles,
      sub: 'Ready for dispatch',
      icon: CheckCircle2,
      accent: 'text-emerald-700',
      onClick: () => onNavigate('vehicles'),
    },
    {
      label: 'Assigned',
      value: stats.assignedVehicles,
      sub: 'Active on route',
      icon: ArrowRight,
      accent: 'text-blue-700',
      onClick: () => onNavigate('assignments'),
    },
    {
      label: 'In Maintenance',
      value: stats.maintenanceVehicles,
      sub: 'Service bay active',
      icon: Wrench,
      accent: 'text-[#EA580C]',
      onClick: () => onNavigate('maintenance'),
    },
    {
      label: 'Registered Drivers',
      value: stats.totalDrivers,
      sub: `${stats.activeDrivers} active`,
      icon: Users,
      accent: 'text-[#0B1F3A]',
      onClick: () => onNavigate('drivers'),
    },
    {
      label: 'Service & Expiry Alerts',
      value: stats.expiringAlertsCount,
      sub: `${stats.upcomingServiceCount} service due`,
      icon: AlertTriangle,
      accent: stats.expiringAlertsCount > 0 ? 'text-red-600' : 'text-emerald-700',
      onClick: () => onNavigate('maintenance'),
    },
  ];

  const featuredVehicles = vehicles.slice(0, 4);

  return (
    <div className="space-y-6 animate-view-enter">
      {/* KPI Statistics Row */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-[#0B1F3A]/40 transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 truncate">{item.label}</span>
                <Icon className={`w-4 h-4 shrink-0 ${item.accent}`} />
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-[#0B1F3A] tabular-nums">
                {item.value}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 truncate group-hover:text-slate-700">
                {item.sub}
              </p>
            </button>
          );
        })}
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Vehicle Status Donut */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-baseline justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0B1F3A]">
                Fleet Status Breakdown
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Current availability across {stats.totalVehicles} vehicles
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {stats.totalVehicles > 0
                ? `${Math.round(((stats.availableVehicles + stats.assignedVehicles) / stats.totalVehicles) * 100)}% operational`
                : '0%'}
            </span>
          </div>

          {statusDistribution.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <p className="text-sm text-slate-500">No vehicles registered yet.</p>
              <button
                type="button"
                onClick={onAddVehicle}
                className="mt-3 px-4 py-2 text-xs font-semibold text-white bg-[#EA580C] rounded-lg hover:bg-[#C2410C] transition-colors"
              >
                Add First Vehicle
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center flex-1">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                      dataKey="value"
                      stroke="none"
                    >
                      {statusDistribution.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B1F3A',
                        border: 'none',
                        borderRadius: '8px',
                        color: '#ffffff',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-3">
                {statusDistribution.map((entry) => (
                  <div key={entry.name} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-slate-700 font-medium">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: entry.color }}
                      />
                      {entry.name}
                    </span>
                    <span className="font-mono text-sm font-semibold text-[#0B1F3A] tabular-nums">
                      {entry.value}
                    </span>
                  </div>
                ))}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>Total maintenance spend</span>
                  <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                    {formatCurrency(stats.totalMaintenanceSpend)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Monthly Maintenance Spend Bar Chart */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-baseline justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0B1F3A]">
                Monthly Maintenance Expenditure
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Service and repair costs over the past 6 months
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('maintenance')}
              className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] whitespace-nowrap cursor-pointer"
            >
              View service log
            </button>
          </div>
          <div className="h-56 w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyCosts} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v}`}
                />
                <Tooltip
                  formatter={(value) => [formatCurrency(Number(value ?? 0)), 'Service Cost']}
                  contentStyle={{
                    backgroundColor: '#0B1F3A',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#ffffff',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="cost" fill="#0B1F3A" radius={[6, 6, 0, 0]} maxBarSize={42}>
                  {monthlyCosts.map((entry, idx) => (
                    <Cell
                      key={entry.month}
                      fill={idx === monthlyCosts.length - 1 ? '#EA580C' : '#0B1F3A'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Alerts + Fleet Type Distribution */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upcoming Service & Expiry Alerts */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0B1F3A]">
                Upcoming Service &amp; Expiry Alerts
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Insurance, fitness documents, driver licences, and scheduled maintenance
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
              {alerts.length} active
            </span>
          </div>

          {alerts.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              All vehicle insurance policies, documents, licences, and services are up to date.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {alerts.slice(0, 6).map((alert) => {
                const isOverdue = alert.severity === 'overdue';
                const isUrgent = alert.severity === 'urgent';
                const Icon =
                  alert.category === 'Upcoming Service' ? CalendarClock : FileWarning;
                return (
                  <div
                    key={alert.id}
                    className="py-3 flex items-start justify-between gap-4"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <Icon
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          isOverdue
                            ? 'text-red-600'
                            : isUrgent
                              ? 'text-[#EA580C]'
                              : 'text-[#0B1F3A]'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0B1F3A] truncate">
                          {alert.title}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {alert.category} · {alert.subtitle}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          isOverdue
                            ? 'text-red-600'
                            : isUrgent
                              ? 'text-[#EA580C]'
                              : 'text-slate-700'
                        }`}
                      >
                        {formatDaysLabel(alert.daysRemaining)}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatDate(alert.dueDate)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Fleet Composition by Vehicle Type */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-[#0B1F3A]">
              Fleet Composition by Type
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribution of registered vehicles across body classes
            </p>
          </div>
          {typeDistribution.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No vehicle data available.</p>
          ) : (
            <div className="h-56 w-full flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={typeDistribution}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fill: '#64748B', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={64}
                    tick={{ fill: '#0B1F3A', fontSize: 12, fontWeight: 500 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value) => [Number(value ?? 0), 'Vehicles']}
                    contentStyle={{
                      backgroundColor: '#0B1F3A',
                      border: 'none',
                      borderRadius: '8px',
                      color: '#ffffff',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#EA580C" radius={[0, 6, 6, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Featured Vehicle Cards */}
      <section>
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0B1F3A]">
              Active Fleet Showcase
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select any vehicle card to inspect documents, driver assignment, and service history
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('vehicles')}
            className="text-xs font-semibold text-[#0B1F3A] hover:text-[#EA580C] whitespace-nowrap cursor-pointer"
          >
            View all {vehicles.length} vehicles
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {featuredVehicles.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => onOpenVehicle(v)}
              className="text-left bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-[#0B1F3A]/40 transition-colors group cursor-pointer"
            >
              <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                {!brokenImages[v.id] ? (
                  <img
                    src={getVehicleImage(v.imageKey)}
                    alt={`${v.manufacturer} ${v.model}`}
                    referrerPolicy="no-referrer"
                    onError={() => setBrokenImages((p) => ({ ...p, [v.id]: true }))}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400">
                    <Car className="w-10 h-10" />
                  </div>
                )}
              </div>
              <div className="p-4">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                    {v.registrationNumber}
                  </span>
                  <span className={`font-semibold ${STATUS_TEXT_COLOR[v.status] ?? 'text-slate-600'}`}>
                    {v.status}
                  </span>
                </div>
                <h3 className="mt-1 font-display text-sm font-semibold text-[#0B1F3A] truncate">
                  {v.manufacturer} {v.model}
                </h3>
                <p className="mt-1 text-xs text-slate-500 truncate">
                  {v.vehicleType} · {v.fuelType} · {v.mileage.toLocaleString()} km
                </p>
                <p className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-600 truncate">
                  Driver: {v.assignedDriverName ?? 'Unassigned'}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
