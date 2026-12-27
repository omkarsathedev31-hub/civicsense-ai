import { LoaderCircle } from 'lucide-react';
import { Component, lazy, Suspense } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { DashboardLayout, PublicLayout } from './components/layouts.jsx';
import { Button, Notice } from './components/ui.jsx';
import { homeFor, useAuth } from './context/Auth.jsx';
import { Login, Register } from './pages/public/AuthPages.jsx';
import { About, Contact } from './pages/public/InfoPages.jsx';
import Landing from './pages/public/Landing.jsx';

const pick = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));
const citizen = () => import('./pages/citizen/CitizenPages.jsx');
const shared = () => import('./pages/SharedPages.jsx');
const staff = () => import('./pages/staff/StaffPages.jsx');
const admin = () => import('./pages/admin/AdminPages.jsx');
const CitizenOverview = pick(citizen, 'CitizenOverview');
const MyComplaints = pick(citizen, 'MyComplaints');
const ReportProblem = lazy(() => import('./pages/citizen/ReportProblem.jsx'));
const ComplaintDetails = lazy(() => import('./pages/ComplaintDetails.jsx'));
const IssueMap = lazy(() => import('./pages/IssueMap.jsx'));
const Notifications = pick(shared, 'Notifications');
const Profile = pick(shared, 'Profile');
const OfficerOverview = pick(staff, 'OfficerOverview');
const AssignedComplaints = pick(staff, 'AssignedComplaints');
const FieldWorkers = pick(staff, 'FieldWorkers');
const Analytics = pick(staff, 'Analytics');
const UpdateResolution = lazy(() => import('./pages/staff/UpdateResolution.jsx'));
const AdminOverview = pick(admin, 'AdminOverview');
const UserManagement = pick(admin, 'UserManagement');
const Departments = pick(admin, 'Departments');
const AllComplaints = pick(admin, 'AllComplaints');
const SlaMonitoring = pick(admin, 'SlaMonitoring');
const SystemSettings = lazy(() => import('./pages/admin/SystemSettings.jsx'));

const Loading = () => <div role="status" className="grid min-h-60 place-items-center text-muted"><LoaderCircle className="animate-spin" aria-label="Loading" /></div>;

/** This guard is for convenience only. The backend checks every request again. */
function Protected({ role }) {
  const { user, status, error, reload } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <Loading />;
  if (status === 'error') return <div className="mx-auto max-w-md p-6"><Notice tone="danger">{error}</Notice><Button className="mt-4" onClick={reload}>Try again</Button></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return user.role === role ? <Outlet /> : <Navigate to={homeFor(user)} replace />;
}
const NotFound = () => <div className="mx-auto max-w-md px-4 py-24 text-center"><h1 className="text-2xl font-bold">Page not found</h1><p className="my-3 text-muted">The address may be wrong, or the page may have moved.</p><Link to="/" className="btn btn-primary">Go to the home page</Link></div>;

class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <div className="mx-auto max-w-md p-8"><Notice tone="danger">This page stopped working because of an unexpected error.</Notice><Button className="mt-4" onClick={() => window.location.reload()}>Reload the page</Button></div>;
  }
}

const common = (
  <>
    <Route path="complaints/:id" element={<ComplaintDetails />} />
    <Route path="map" element={<IssueMap />} />
    <Route path="notifications" element={<Notifications />} />
    <Route path="profile" element={<Profile />} />
  </>
);

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route index element={<Landing />} />
            <Route path="about" element={<About />} />
            <Route path="contact" element={<Contact />} />
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="citizen" element={<Protected role="CITIZEN" />}>
            <Route element={<DashboardLayout />}>
              <Route index element={<CitizenOverview />} />
              <Route path="report" element={<ReportProblem />} />
              <Route path="complaints" element={<MyComplaints />} />
              {common}
              <Route path="*" element={<NotFound />} />
            </Route>
          </Route>
          <Route path="officer" element={<Protected role="OFFICER" />}>
            <Route element={<DashboardLayout />}>
              <Route index element={<OfficerOverview />} />
              <Route path="complaints" element={<AssignedComplaints />} />
              <Route path="complaints/:id/resolution" element={<UpdateResolution />} />
              <Route path="workers" element={<FieldWorkers />} />
              <Route path="analytics" element={<Analytics />} />
              {common}
              <Route path="*" element={<NotFound />} />
            </Route>
          </Route>
          <Route path="admin" element={<Protected role="ADMIN" />}>
            <Route element={<DashboardLayout />}>
              <Route index element={<AdminOverview />} />
              <Route path="complaints" element={<AllComplaints />} />
              <Route path="complaints/:id/resolution" element={<UpdateResolution />} />
              <Route path="users" element={<UserManagement />} />
              <Route path="departments" element={<Departments />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="sla" element={<SlaMonitoring />} />
              <Route path="settings" element={<SystemSettings />} />
              {common}
              <Route path="*" element={<NotFound />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
