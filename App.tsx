import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Leaf } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './context/ToastContext';
import { Layout } from './components/Layout';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { RestaurantsPage } from './pages/RestaurantsPage';
import { RestaurantDetailPage } from './pages/RestaurantDetailPage';
import { MenuPage } from './pages/MenuPage';
import { CustomizePage } from './pages/CustomizePage';
import { GenieChatPage } from './pages/GenieChatPage';
import { BudgetPlannerPage } from './pages/BudgetPlannerPage';
import { CartPage } from './pages/CartPage';
import { OrdersPage } from './pages/OrdersPage';
import { RewardsPage } from './pages/RewardsPage';
import { ReviewsPage } from './pages/ReviewsPage';
import { ProfilePage } from './pages/ProfilePage';
import { StaffDashboardPage } from './pages/StaffDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import type { User, UserRole } from './types';

function resolveRole(user: User | null): UserRole {
  if (!user) return 'customer';
  if (user.is_admin || user.role === 'admin') return 'admin';
  if (user.role === 'restaurant_staff') return 'restaurant_staff';
  return 'customer';
}

function defaultHomeFor(user: User | null): string {
  const role = resolveRole(user);
  if (role === 'admin') return '/admin';
  if (role === 'restaurant_staff') return '/staff';
  return '/';
}

const FullScreenLoader: React.FC = () => (
  <div className="min-h-screen flex flex-col items-center justify-center bg-cream text-charcoal gap-3">
    <div className="w-12 h-12 rounded-2xl bg-forest flex items-center justify-center shadow-forest animate-pulse">
      <Leaf className="w-6 h-6 text-white" />
    </div>
    <p className="text-sm font-medium text-charcoal-600">Loading Twiggy Genie...</p>
  </div>
);

const ProtectedRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  return user ? children : <Navigate to="/login" replace />;
};

const RoleRoute: React.FC<{ allow: UserRole[]; children: React.ReactElement }> = ({ allow, children }) => {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  const role = resolveRole(user);
  if (!allow.includes(role)) {
    return <Navigate to={defaultHomeFor(user)} replace />;
  }
  return children;
};

const PublicOnlyRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  return user ? <Navigate to={defaultHomeFor(user)} replace /> : children;
};

const RoleAwareHome: React.FC = () => {
  const { user } = useAuth();
  const role = resolveRole(user);
  if (role === 'admin') return <Navigate to="/admin" replace />;
  if (role === 'restaurant_staff') return <Navigate to="/staff" replace />;
  return <DashboardPage />;
};

export const App: React.FC = () => {
  return (
    <ToastProvider>
      <AuthProvider>
        <CartProvider>
          <BrowserRouter>
            <Routes>
              <Route
                path="/login"
                element={
                  <PublicOnlyRoute>
                    <AuthPage mode="login" />
                  </PublicOnlyRoute>
                }
              />
              <Route
                path="/register"
                element={
                  <PublicOnlyRoute>
                    <AuthPage mode="register" />
                  </PublicOnlyRoute>
                }
              />
              <Route
                element={
                  <ProtectedRoute>
                    <Layout />
                  </ProtectedRoute>
                }
              >
                <Route path="/" element={<RoleAwareHome />} />
                <Route path="/genie" element={<GenieChatPage />} />
                <Route path="/restaurants" element={<RestaurantsPage />} />
                <Route path="/restaurants/:id" element={<RestaurantDetailPage />} />
                <Route path="/menu" element={<MenuPage />} />
                <Route path="/customize/:dishId" element={<CustomizePage />} />
                <Route path="/budget" element={<BudgetPlannerPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/rewards" element={<RewardsPage />} />
                <Route path="/reviews" element={<ReviewsPage />} />
                <Route path="/profile" element={<ProfilePage />} />

                {/* Restaurant Staff Routes */}
                <Route
                  path="/staff"
                  element={
                    <RoleRoute allow={['restaurant_staff', 'admin']}>
                      <StaffDashboardPage initialTab="orders" />
                    </RoleRoute>
                  }
                />
                <Route
                  path="/staff/menu"
                  element={
                    <RoleRoute allow={['restaurant_staff', 'admin']}>
                      <StaffDashboardPage initialTab="menu" />
                    </RoleRoute>
                  }
                />

                {/* Admin Console Route */}
                <Route
                  path="/admin"
                  element={
                    <RoleRoute allow={['admin']}>
                      <AdminDashboardPage />
                    </RoleRoute>
                  }
                />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </CartProvider>
      </AuthProvider>
    </ToastProvider>
  );
};

export default App;
