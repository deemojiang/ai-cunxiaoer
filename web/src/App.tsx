import { Navigate, Route, Routes } from 'react-router-dom';

import ChatPage from './pages/user/ChatPage';
import MyPage from './pages/user/MyPage';
import AdminLayout from './pages/admin/AdminLayout';
import LoginPage from './pages/admin/LoginPage';
import Dashboard from './pages/admin/Dashboard';
import OrdersPage from './pages/admin/OrdersPage';
import VillagePage from './pages/admin/VillagePage';
import ServicesPage from './pages/admin/ServicesPage';
import KnowledgePage from './pages/admin/KnowledgePage';

import Resources from './pages/admin/Resources';
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<ChatPage />} />
      <Route path="/my" element={<MyPage />} />
      <Route path="/my/:id" element={<MyPage />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route path="login" element={<LoginPage />} />
        <Route index element={<Dashboard />} />
        <Route path="resources" element={<Resources />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="village" element={<VillagePage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="knowledge" element={<KnowledgePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
