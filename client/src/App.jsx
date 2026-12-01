import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './auth/ProtectedRoute'
import PublicOnlyRoute from './auth/PublicOnlyRoute'
import AppLayout from './layouts/AppLayout'
import Login from './pages/Login'
import Drips from './pages/Drips'
import CreateDrip from './pages/CreateDrip'
import EditDrip from './pages/EditDrip'
import DripDetail from './pages/DripDetail'
import Logs from './pages/Logs'
import LogDetail from './pages/LogDetail'

const App = () => {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<Login />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Navigate to="/drips" replace />} />
          <Route path="/drips" element={<Drips />} />
          <Route path="/drips/new" element={<CreateDrip />} />
          <Route path="/drips/:id/edit" element={<EditDrip />} />
          <Route path="/drips/:id" element={<DripDetail />} />
          <Route path="/logs" element={<Logs />} />
          <Route path="/logs/:id" element={<LogDetail />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/drips" replace />} />
    </Routes>
  )
}

export default App
