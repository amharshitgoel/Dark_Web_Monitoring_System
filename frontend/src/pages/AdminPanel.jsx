import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  Users, 
  AlertTriangle, 
  Activity, 
  Settings, 
  Trash2, 
  Edit3, 
  Plus,
  Shield,
  Database,
  Server,
  Eye,
  Search,
  RefreshCw
} from 'lucide-react';
import api from '../utils/api';

const AdminPanel = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [stats, setStats] = useState({});
  const [users, setUsers] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [systemHealth, setSystemHealth] = useState({});
  const [loading, setLoading] = useState(true);
  const [editingUser, setEditingUser] = useState(null);
  const [editingAlert, setEditingAlert] = useState(null);
  const [accessDenied, setAccessDenied] = useState(false);

  useEffect(() => {
    checkAccess();
  }, []);

  const checkAccess = async () => {
    try {
      const response = await api.get('/auth/me');
      if (response.data.role !== 'Admin') {
        setAccessDenied(true);
        setTimeout(() => navigate('/dashboard'), 2000);
        return;
      }
      loadData();
      // Refresh data every 30 seconds
      const interval = setInterval(loadData, 30000);
      return () => clearInterval(interval);
    } catch (error) {
      console.error('Access check failed:', error);
      navigate('/login');
    }
  };

  const loadData = async () => {
    try {
      const [statsRes, usersRes, alertsRes, healthRes, torRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/users'),
        api.get('/alerts'),
        api.get('/admin/system-health'),
        api.get('/tor-status')
      ]);
      
      setStats(statsRes.data);
      setUsers(usersRes.data);
      setAlerts(alertsRes.data);
      setSystemHealth({...healthRes.data, tor_details: torRes.data});
    } catch (error) {
      console.error('Failed to load admin data:', error);
      setSystemHealth(prev => ({...prev, tor_details: {tor_running: false, error: 'Connection failed'}}));
    } finally {
      setLoading(false);
    }
  };

  const deleteUser = async (userId) => {
    if (window.confirm('Are you sure you want to delete this user?')) {
      try {
        await api.delete(`/admin/users/${userId}`);
        loadData();
      } catch (error) {
        alert('Failed to delete user');
      }
    }
  };

  const deleteAlert = async (alertId) => {
    if (window.confirm('Are you sure you want to delete this alert?')) {
      try {
        await api.delete(`/admin/alerts/${alertId}`);
        loadData();
      } catch (error) {
        alert('Failed to delete alert');
      }
    }
  };

  const updateUser = async (userId, userData) => {
    try {
      await api.put(`/admin/users/${userId}`, userData);
      setEditingUser(null);
      loadData();
    } catch (error) {
      alert('Failed to update user');
    }
  };

  const updateAlert = async (alertId, alertData) => {
    try {
      await api.put(`/admin/alerts/${alertId}`, alertData);
      setEditingAlert(null);
      loadData();
    } catch (error) {
      alert('Failed to update alert');
    }
  };

  const StatCard = ({ title, value, icon: Icon, color }) => (
    <motion.div
      whileHover={{ scale: 1.02 }}
      className={`bg-dark-800 p-6 rounded-xl border border-dark-700 ${color}`}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-400 text-sm">{title}</p>
          <p className="text-2xl font-bold text-white mt-1">{value}</p>
        </div>
        <Icon className="h-8 w-8 text-blue-400" />
      </div>
    </motion.div>
  );

  const UserEditModal = ({ user, onClose, onSave }) => {
    const [formData, setFormData] = useState({
      username: user?.username || '',
      role: user?.role || 'Officer',
      password: ''
    });

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-dark-800 p-6 rounded-xl border border-dark-700 w-96"
        >
          <h3 className="text-xl font-bold text-white mb-4">
            {user ? 'Edit User' : 'Add User'}
          </h3>
          
          <div className="space-y-4">
            <input
              type="text"
              placeholder="Username"
              value={formData.username}
              onChange={(e) => setFormData({...formData, username: e.target.value})}
              className="w-full px-3 py-2 bg-dark-700 border border-dark-600 rounded-lg text-white"
            />
            
            <select
              value={formData.role}
              onChange={(e) => setFormData({...formData, role: e.target.value})}
              className="w-full px-3 py-2 bg-dark-700 border border-dark-600 rounded-lg text-white"
            >
              <option value="Officer">Officer</option>
              <option value="Analyst">Analyst</option>
              <option value="Admin">Admin</option>
            </select>
            
            <input
              type="password"
              placeholder="New Password (optional)"
              value={formData.password}
              onChange={(e) => setFormData({...formData, password: e.target.value})}
              className="w-full px-3 py-2 bg-dark-700 border border-dark-600 rounded-lg text-white"
            />
          </div>
          
          <div className="flex gap-3 mt-6">
            <button
              onClick={() => onSave(user?.id, formData)}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg"
            >
              Save
            </button>
            <button
              onClick={onClose}
              className="flex-1 bg-gray-600 hover:bg-gray-700 text-white py-2 rounded-lg"
            >
              Cancel
            </button>
          </div>
        </motion.div>
      </div>
    );
  };

  if (accessDenied) {
    return (
      <div className="min-h-screen bg-dark-900 flex items-center justify-center">
        <div className="text-center">
          <Shield className="h-16 w-16 text-red-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">Access Denied</h2>
          <p className="text-gray-400">You don't have permission to access the Admin Panel.</p>
          <p className="text-gray-500 text-sm mt-2">Redirecting to dashboard...</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-dark-900 flex items-center justify-center">
        <div className="text-white">Loading admin panel...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-dark-900 text-white">
      {/* Header */}
      <div className="bg-dark-800 border-b border-dark-700 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield className="h-8 w-8 text-blue-400" />
            <h1 className="text-2xl font-bold">Admin Panel</h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${systemHealth.tor_details?.tor_running ? 'bg-green-400' : 'bg-red-400'}`}></div>
              <span className="text-sm text-gray-400">
                Tor: {systemHealth.tor_details?.tor_running ? 'Connected' : 'Disconnected'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${systemHealth.status === 'healthy' ? 'bg-green-400' : 'bg-red-400'}`}></div>
              <span className="text-sm text-gray-400">System {systemHealth.status}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex">
        {/* Sidebar */}
        <div className="w-64 bg-dark-800 border-r border-dark-700 min-h-screen">
          <nav className="p-4 space-y-2">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: Activity },
              { id: 'users', label: 'User Management', icon: Users },
              { id: 'alerts', label: 'Alert Management', icon: AlertTriangle },
              { id: 'system', label: 'System Health', icon: Server }
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                  activeTab === item.id 
                    ? 'bg-blue-600 text-white' 
                    : 'text-gray-400 hover:bg-dark-700 hover:text-white'
                }`}
              >
                <item.icon className="h-5 w-5" />
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Main Content */}
        <div className="flex-1 p-6">
          {activeTab === 'dashboard' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <h2 className="text-3xl font-bold">Dashboard Overview</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard
                  title="Total Users"
                  value={stats.total_users}
                  icon={Users}
                  color="border-l-4 border-l-blue-500"
                />
                <StatCard
                  title="Total Alerts"
                  value={stats.total_alerts}
                  icon={AlertTriangle}
                  color="border-l-4 border-l-yellow-500"
                />
                <StatCard
                  title="High Risk Alerts"
                  value={stats.high_risk_alerts}
                  icon={Shield}
                  color="border-l-4 border-l-red-500"
                />
                <StatCard
                  title="Recent Activity"
                  value={stats.recent_activity}
                  icon={Activity}
                  color="border-l-4 border-l-green-500"
                />
              </div>

              <div className="bg-dark-800 p-6 rounded-xl border border-dark-700">
                <h3 className="text-xl font-bold mb-4">System Status</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="flex items-center gap-3">
                    <Database className="h-5 w-5 text-green-400" />
                    <span>Database: Connected</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Server className="h-5 w-5 text-green-400" />
                    <span>API: Running</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full ${systemHealth.tor_details?.tor_running ? 'bg-green-400' : 'bg-red-400'}`}></div>
                    <Shield className={`h-5 w-5 ${systemHealth.tor_details?.tor_running ? 'text-green-400' : 'text-red-400'}`} />
                    <span>Tor: {systemHealth.tor_details?.tor_running ? 'Connected' : 'Disconnected'}</span>
                  </div>
                </div>
                {systemHealth.tor_details?.tor_running && (
                  <div className="mt-4 p-3 bg-dark-700 rounded-lg">
                    <p className="text-sm text-gray-300">Tor IP: {systemHealth.tor_details.tor_ip}</p>
                    <p className="text-sm text-gray-300">Using Tor: {systemHealth.tor_details.using_tor ? 'Yes' : 'No'}</p>
                  </div>
                )}
                {!systemHealth.tor_details?.tor_running && (
                  <div className="mt-4 p-3 bg-red-900/20 border border-red-800 rounded-lg">
                    <p className="text-sm text-red-300">{systemHealth.tor_details?.message || 'Tor connection failed'}</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'users' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <div className="flex justify-between items-center">
                <h2 className="text-3xl font-bold">User Management</h2>
                <button
                  onClick={() => setEditingUser({})}
                  className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg flex items-center gap-2"
                >
                  <Plus className="h-4 w-4" />
                  Add User
                </button>
              </div>

              <div className="bg-dark-800 rounded-xl border border-dark-700 overflow-hidden">
                <table className="w-full">
                  <thead className="bg-dark-700">
                    <tr>
                      <th className="px-6 py-3 text-left">ID</th>
                      <th className="px-6 py-3 text-left">Username</th>
                      <th className="px-6 py-3 text-left">Role</th>
                      <th className="px-6 py-3 text-left">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => (
                      <tr key={user.id} className="border-t border-dark-700">
                        <td className="px-6 py-4">{user.id}</td>
                        <td className="px-6 py-4">{user.username}</td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 rounded-full text-xs ${
                            user.role === 'Admin' ? 'bg-red-900 text-red-200' :
                            user.role === 'Analyst' ? 'bg-blue-900 text-blue-200' :
                            'bg-green-900 text-green-200'
                          }`}>
                            {user.role}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex gap-2">
                            <button
                              onClick={() => setEditingUser(user)}
                              className="p-2 text-blue-400 hover:bg-dark-700 rounded"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => deleteUser(user.id)}
                              className="p-2 text-red-400 hover:bg-dark-700 rounded"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {activeTab === 'alerts' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <h2 className="text-3xl font-bold">Alert Management</h2>

              <div className="bg-dark-800 rounded-xl border border-dark-700 overflow-hidden">
                <table className="w-full">
                  <thead className="bg-dark-700">
                    <tr>
                      <th className="px-6 py-3 text-left">ID</th>
                      <th className="px-6 py-3 text-left">Content</th>
                      <th className="px-6 py-3 text-left">Category</th>
                      <th className="px-6 py-3 text-left">Score</th>
                      <th className="px-6 py-3 text-left">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {alerts.slice(0, 10).map((alert) => (
                      <tr key={alert.id} className="border-t border-dark-700">
                        <td className="px-6 py-4">{alert.id}</td>
                        <td className="px-6 py-4 max-w-xs truncate">{alert.content}</td>
                        <td className="px-6 py-4">
                          <span className="px-2 py-1 rounded-full text-xs bg-yellow-900 text-yellow-200">
                            {alert.category}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`font-bold ${
                            alert.score >= 80 ? 'text-red-400' :
                            alert.score >= 60 ? 'text-yellow-400' :
                            'text-green-400'
                          }`}>
                            {alert.score}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex gap-2">
                            <button
                              onClick={() => setEditingAlert(alert)}
                              className="p-2 text-blue-400 hover:bg-dark-700 rounded"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => deleteAlert(alert.id)}
                              className="p-2 text-red-400 hover:bg-dark-700 rounded"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {activeTab === 'system' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <h2 className="text-3xl font-bold">System Health</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-dark-800 p-6 rounded-xl border border-dark-700">
                  <h3 className="text-xl font-bold mb-4">Service Status</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span>Database</span>
                      <span className="text-green-400">Connected</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>API Server</span>
                      <span className="text-green-400">Running</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <span>Tor Network</span>
                        <div className={`w-2 h-2 rounded-full ${systemHealth.tor_details?.tor_running ? 'bg-green-400' : 'bg-red-400'}`}></div>
                      </div>
                      <span className={systemHealth.tor_details?.tor_running ? 'text-green-400' : 'text-red-400'}>
                        {systemHealth.tor_details?.tor_running ? 'Connected' : 'Disconnected'}
                      </span>
                    </div>
                    {systemHealth.tor_details?.tor_running && (
                      <div className="text-xs text-gray-400 pl-4">
                        <p>IP: {systemHealth.tor_details.tor_ip}</p>
                        <p>Routing: {systemHealth.tor_details.using_tor ? 'Through Tor' : 'Direct'}</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-dark-800 p-6 rounded-xl border border-dark-700">
                  <h3 className="text-xl font-bold mb-4">Quick Actions</h3>
                  <div className="space-y-3">
                    <button
                      onClick={loadData}
                      className="w-full bg-blue-600 hover:bg-blue-700 py-2 rounded-lg flex items-center justify-center gap-2"
                    >
                      <RefreshCw className="h-4 w-4" />
                      Refresh Data
                    </button>
                    <button className="w-full bg-yellow-600 hover:bg-yellow-700 py-2 rounded-lg">
                      Export Logs
                    </button>
                    <button className="w-full bg-red-600 hover:bg-red-700 py-2 rounded-lg">
                      Clear Cache
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* Modals */}
      {editingUser && (
        <UserEditModal
          user={editingUser.id ? editingUser : null}
          onClose={() => setEditingUser(null)}
          onSave={updateUser}
        />
      )}
    </div>
  );
};

export default AdminPanel;