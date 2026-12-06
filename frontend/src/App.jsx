import { Route, Routes } from 'react-router-dom'
import { GuestOnly, RequireAuth, RoleHome } from './components/RouteGuards.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import OrdersPage from './pages/OrdersPage.jsx'
import CreateOrderPage from './pages/CreateOrderPage.jsx'
import OrderDetailsPage from './pages/OrderDetailsPage.jsx'
import CourierOrdersPage from './pages/CourierOrdersPage.jsx'
import ManageOrdersPage from './pages/ManageOrdersPage.jsx'
import CourierAssignmentsPage from './pages/CourierAssignmentsPage.jsx'

const guest = (page) => <GuestOnly>{page}</GuestOnly>
const only = (roles, page) => <RequireAuth roles={roles}>{page}</RequireAuth>

function App() {
  return (
    <Routes>
      <Route path="/" element={<RoleHome />} />
      <Route path="/register" element={guest(<RegisterPage />)} />
      <Route path="/login" element={guest(<LoginPage />)} />

      {/* Sellers (role "user") */}
      <Route path="/orders" element={only(['user'], <OrdersPage />)} />
      <Route path="/orders/new" element={only(['user'], <CreateOrderPage />)} />
      <Route path="/orders/:id" element={only(['user'], <OrderDetailsPage />)} />

      {/* Couriers */}
      <Route path="/courier" element={only(['courier'], <CourierOrdersPage />)} />

      {/* Admins */}
      <Route path="/admin" element={only(['admin'], <ManageOrdersPage />)} />
      <Route path="/admin/assignments" element={only(['admin'], <CourierAssignmentsPage />)} />

      <Route path="*" element={<RoleHome />} />
    </Routes>
  )
}

export default App
