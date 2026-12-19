import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Car,
  Code2,
  FileSpreadsheet,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Plus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut } from './lib/firebase.ts';
import type {
  Assignment,
  DashboardSummary,
  Driver,
  ServiceRecord,
  Vehicle,
} from './shared/types.ts';
import { AuthScreen } from './components/AuthScreen.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import { VehiclesView } from './components/VehiclesView.tsx';
import { DriversView } from './components/DriversView.tsx';
import { AssignmentsView } from './components/AssignmentsView.tsx';
import { MaintenanceView } from './components/MaintenanceView.tsx';
import { ReportsView } from './components/ReportsView.tsx';
import { JavaExportView } from './components/JavaExportView.tsx';

type NavTab =
  | 'overview'
  | 'vehicles'
  | 'drivers'
  | 'assignments'
  | 'maintenance'
  | 'reports'
  | 'java';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'vehicles', label: 'Vehicles', icon: Car },
  { id: 'drivers', label: 'Drivers', icon: Users },
  { id: 'assignments', label: 'Assignments', icon: Link2 },
  { id: 'maintenance', label: 'Maintenance', icon: Wrench },
  { id: 'reports', label: 'Reports', icon: FileSpreadsheet },
  { id: 'java', label: 'Java & SQL', icon: Code2 },
];

const TAB_TITLES: Record<NavTab, { title: string; subtitle: string }> = {
  overview: {
    title: 'Fleet Overview',
    subtitle: 'Live fleet utilization, status analytics, maintenance spend, and upcoming alerts',
  },
  vehicles: {
    title: 'Vehicle Fleet',
    subtitle: 'Search by registration, filter by type or status, and inspect full maintenance logs',
  },
  drivers: {
    title: 'Driver Directory',
    subtitle: 'Manage driver profiles, licence expiry renewals, and assigned vehicles',
  },
  assignments: {
    title: 'Assignments',
    subtitle: 'Dispatch drivers to available vehicles and review assignment history',
  },
  maintenance: {
    title: 'Service & Maintenance',
    subtitle: 'Log repairs, track costs, and monitor insurance and document reminders',
  },
  reports: {
    title: 'Printable Reports',
    subtitle: 'Generate print-ready fleet summaries and download CSV exports',
  },
  java: {
    title: 'Java 21 Spring Boot & MySQL Blueprint',
    subtitle: 'Download schema.sql, Maven configuration, and follow VS Code setup steps',
  },
};

export default function App() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [showAddVehicleModal, setShowAddVehicleModal] = useState(false);
  const [preselectedDriverId, setPreselectedDriverId] = useState<number | null>(null);
  const [preselectedVehicleId, setPreselectedVehicleId] = useState<number | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3200);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const refreshAll = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoadingData(true);
    setDataError(null);
    try {
      const [sumRes, vehRes, drvRes, asgRes, srvRes] = await Promise.all([
        authFetch('/api/dashboard'),
        authFetch('/api/vehicles'),
        authFetch('/api/drivers'),
        authFetch('/api/assignments'),
        authFetch('/api/services'),
      ]);

      const responses = [sumRes, vehRes, drvRes, asgRes, srvRes];
      const bad = responses.find((r) => !r.ok);
      if (bad) {
        const body = await bad.json().catch(() => ({}));
        throw new Error(body.error ?? 'Failed to load fleet records.');
      }

      const [sumJson, vehJson, drvJson, asgJson, srvJson] = await Promise.all([
        sumRes.json(),
        vehRes.json(),
        drvRes.json(),
        asgRes.json(),
        srvRes.json(),
      ]);

      setSummary(sumJson);
      setVehicles(vehJson.vehicles ?? []);
      setDrivers(drvJson.drivers ?? []);
      setAssignments(asgJson.assignments ?? []);
      setServices(srvJson.services ?? []);

      setSelectedVehicle((prev) =>
        prev ? (vehJson.vehicles ?? []).find((v: Vehicle) => v.id === prev.id) ?? null : null,
      );
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to connect to fleet database.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (authUser) {
      refreshAll(true);
    } else {
      setSummary(null);
      setVehicles([]);
      setDrivers([]);
      setAssignments([]);
      setServices([]);
    }
  }, [authUser, refreshAll]);

  const mutate = async (url: string, init: RequestInit, successMessage: string) => {
    const res = await authFetch(url, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error ?? 'Request failed. Please check your inputs.');
    }
    await refreshAll(false);
    notify(successMessage);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 rounded-lg bg-[#0B1F3A] flex items-center justify-center mx-auto">
            <Car className="w-5 h-5 text-[#F97316]" />
          </div>
          <p className="text-sm font-medium text-slate-600">Loading FleetPulse...</p>
        </div>
      </div>
    );
  }

  if (!authUser) {
    return <AuthScreen />;
  }

  const headerInfo = TAB_TITLES[activeTab];
  const alertCount = summary?.stats.expiringAlertsCount ?? 0;

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#061326]/60 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Navy Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-[248px] shrink-0 bg-[#0B1F3A] text-white flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col min-h-0">
          {/* Brand */}
          <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('overview');
                setMobileNavOpen(false);
              }}
              className="flex items-center gap-2.5 cursor-pointer"
            >
              <div className="w-8 h-8 rounded-lg bg-[#EA580C] flex items-center justify-center shrink-0">
                <Car className="w-4 h-4 text-white" />
              </div>
              <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap">
                FleetPulse
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden p-1 text-slate-300 hover:text-white"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Nav Links */}
          <nav className="p-3 space-y-1 overflow-y-auto" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#132E52] text-white'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[#F97316]' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'maintenance' && alertCount > 0 && (
                    <span className="font-mono text-[11px] font-semibold text-[#F97316] tabular-nums">
                      {alertCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account footer */}
        <div className="p-4 border-t border-white/10 space-y-3 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">
              {authUser.displayName ?? 'Fleet Administrator'}
            </p>
            <p className="text-[11px] text-slate-400 truncate">{authUser.email}</p>
          </div>
          <button
            type="button"
            onClick={() => logOut()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-[#0B1F3A] rounded-lg hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg font-bold text-[#0B1F3A] truncate">
                {headerInfo.title}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {headerInfo.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('vehicles');
                setShowAddVehicleModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Vehicle
            </button>
          </div>
        </header>

        {/* Workspace Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {dataError && (
            <div className="mb-5 bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-4">
              <span>{dataError}</span>
              <button
                type="button"
                onClick={() => refreshAll(true)}
                className="text-xs font-semibold underline shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewView
              summary={summary}
              vehicles={vehicles}
              loading={loadingData}
              onNavigate={(tab) => setActiveTab(tab)}
              onOpenVehicle={(v) => {
                setSelectedVehicle(v);
                setActiveTab('vehicles');
              }}
              onAddVehicle={() => {
                setActiveTab('vehicles');
                setShowAddVehicleModal(true);
              }}
            />
          )}

          {activeTab === 'vehicles' && (
            <VehiclesView
              vehicles={vehicles}
              services={services}
              selectedVehicle={selectedVehicle}
              onSelectVehicle={setSelectedVehicle}
              showAddModal={showAddVehicleModal}
              onSetShowAddModal={setShowAddVehicleModal}
              onCreateVehicle={(payload) =>
                mutate('/api/vehicles', { method: 'POST', body: JSON.stringify(payload) }, 'Vehicle registered successfully.')
              }
              onUpdateVehicle={(id, payload) =>
                mutate(`/api/vehicles/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, 'Vehicle details updated.')
              }
              onDeleteVehicle={(id) =>
                mutate(`/api/vehicles/${id}`, { method: 'DELETE' }, 'Vehicle removed from fleet.')
              }
              onLogServiceForVehicle={(vehicleId) => {
                setSelectedVehicle(null);
                setPreselectedVehicleId(vehicleId);
                setActiveTab('maintenance');
              }}
            />
          )}

          {activeTab === 'drivers' && (
            <DriversView
              drivers={drivers}
              onCreateDriver={(payload) =>
                mutate('/api/drivers', { method: 'POST', body: JSON.stringify(payload) }, 'Driver registered successfully.')
              }
              onUpdateDriver={(id, payload) =>
                mutate(`/api/drivers/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, 'Driver profile updated.')
              }
              onDeleteDriver={(id) =>
                mutate(`/api/drivers/${id}`, { method: 'DELETE' }, 'Driver removed from directory.')
              }
              onAssignDriver={(driverId) => {
                setPreselectedDriverId(driverId);
                setActiveTab('assignments');
              }}
            />
          )}

          {activeTab === 'assignments' && (
            <AssignmentsView
              assignments={assignments}
              vehicles={vehicles}
              drivers={drivers}
              preselectedDriverId={preselectedDriverId}
              onClearPreselectedDriver={() => setPreselectedDriverId(null)}
              onCreateAssignment={(payload) =>
                mutate('/api/assignments', { method: 'POST', body: JSON.stringify(payload) }, 'Driver assigned to vehicle.')
              }
              onCompleteAssignment={(id) =>
                mutate(`/api/assignments/${id}/complete`, { method: 'POST', body: JSON.stringify({}) }, 'Vehicle returned to Available status.')
              }
              onDeleteAssignment={(id) =>
                mutate(`/api/assignments/${id}`, { method: 'DELETE' }, 'Assignment record deleted.')
              }
            />
          )}

          {activeTab === 'maintenance' && (
            <MaintenanceView
              services={services}
              vehicles={vehicles}
              alerts={summary?.alerts ?? []}
              preselectedVehicleId={preselectedVehicleId}
              onClearPreselectedVehicle={() => setPreselectedVehicleId(null)}
              onCreateService={(payload) =>
                mutate('/api/services', { method: 'POST', body: JSON.stringify(payload) }, 'Service record saved.')
              }
              onUpdateService={(id, payload) =>
                mutate(`/api/services/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, 'Service record updated.')
              }
              onDeleteService={(id) =>
                mutate(`/api/services/${id}`, { method: 'DELETE' }, 'Service record deleted.')
              }
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              vehicles={vehicles}
              drivers={drivers}
              services={services}
              adminEmail={authUser.email ?? 'admin'}
            />
          )}

          {activeTab === 'java' && <JavaExportView />}
        </main>
      </div>

      {/* Transient toast notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 bg-[#0B1F3A] text-white text-sm font-medium px-4 py-3 rounded-lg shadow-lg border border-white/10 animate-view-enter"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
