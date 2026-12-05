import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Login from './pages/Login'
import Register from './pages/Register'
import Home from './pages/Home'
import Account from './pages/Account'
import Inbox from './pages/Inbox'
import Discover from './pages/Discover'
import TutorSetup from './pages/TutorSetup'
import TutorAvailabilityPage from './pages/TutorAvailabilityPage'
import TutorProfilePage from './pages/TutorProfilePage'
import MyBookingsPage from './pages/MyBookingsPage'
import AdminAccounts from './pages/AdminAccounts'
import BecomeTeacher from './pages/BecomeTeacher'
import AdminTeacherApplications from './pages/AdminTeacherApplications'
import NotFound from './pages/NotFound'
import DemoTutorProfile from './pages/DemoTutorProfile'
import { RequireAuth } from './components/RequireAuth'
import { CallProvider } from './components/CallProvider'

function LegacyDemoRedirect() {
  const { search } = useLocation()
  return <Navigate replace to={`/discover${search}`} />
}

function App() {
  return (
    <CallProvider><Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/discover" element={<Discover key="live" />} />
      <Route path="/demo/tutors" element={<LegacyDemoRedirect />} />
      <Route path="/demo/tutors/:userId" element={<DemoTutorProfile />} />
      <Route path="/tutors/:userId" element={<TutorProfilePage />} />
      <Route element={<RequireAuth />}>
      <Route path="/become-teacher" element={<BecomeTeacher />} />
      <Route path="/admin/teacher-applications" element={<AdminTeacherApplications />} />
      <Route path="/tutor/setup" element={<TutorSetup />} />
      <Route path="/tutor/availability" element={<TutorAvailabilityPage />} />
      <Route path="/bookings" element={<MyBookingsPage />} />
      <Route path="/account" element={<Account />} />
      <Route path="/admin/accounts" element={<AdminAccounts />} />
      <Route path="/inbox" element={<Inbox />} />
      </Route>
      <Route path="/" element={<Home />} />
      <Route path="*" element={<NotFound />} />
    </Routes></CallProvider>
  )
}

export default App
