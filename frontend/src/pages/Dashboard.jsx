import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, FileText, Users, TrendingUp } from 'lucide-react';
import { alertsAPI, casesAPI } from '../utils/api';
import api from '../utils/api';

const Dashboard = () => {
  const [stats, setStats] = useState({
    totalAlerts: 0,
    highRiskAlerts: 0,
    totalCases: 0,
    activeCases: 0
  });
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [torStatus, setTorStatus] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch alerts
        const alertsResponse = await alertsAPI.getAlerts(0, 100);
        const alerts = alertsResponse.data;
        
        // Fetch cases with error handling
        let cases = [];
        try {
          const casesResponse = await casesAPI.getCases();
          cases = casesResponse.data || [];
        } catch (error) {
          console.log('Cases endpoint not available:', error);
        }
        
        // Check Tor status
        try {
          const torResponse = await api.get('/tor-status');
          setTorStatus(torResponse.data);
        } catch (error) {
          console.error('Tor status check failed:', error);
          setTorStatus({ tor_running: false, error: 'Connection failed' });
        }

        setStats({
          totalAlerts: alerts.length,
          highRiskAlerts: alerts.filter(alert => alert.score >= 70).length,
          totalCases: cases.length,
          activeCases: cases.filter(case_ => case_.status === 'Open').length
        });

        setRecentAlerts(alerts.slice(0, 5));
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
    
    // Auto-refresh every 30 seconds
    const interval = setInterval(() => {
      fetchData();
    }, 30000);
    
    return () => clearInterval(interval);
  }, []);

  const statCards = [
    {
      title: 'Total Alerts',
      value: stats.totalAlerts,
      icon: AlertTriangle,
      color: 'text-yellow-400',
      bgColor: 'bg-yellow-400/10'
    },
    {
      title: 'High Risk Alerts',
      value: stats.highRiskAlerts,
      icon: TrendingUp,
      color: 'text-red-400',
      bgColor: 'bg-red-400/10'
    },
    {
      title: 'Total Cases',
      value: stats.totalCases,
      icon: FileText,
      color: 'text-blue-400',
      bgColor: 'bg-blue-400/10'
    },
    {
      title: 'Active Cases',
      value: stats.activeCases,
      icon: Users,
      color: 'text-green-400',
      bgColor: 'bg-green-400/10'
    }
  ];

  const getRiskColor = (score) => {
    if (score >= 80) return 'text-red-400';
    if (score >= 60) return 'text-yellow-400';
    return 'text-green-400';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Dashboard</h1>
        <p className="text-gray-400 mt-2">Monitor dark web activities and threats</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="bg-dark-800 rounded-lg p-6 border border-dark-700"
            >
              <div className="flex items-center">
                <div className={`p-3 rounded-lg ${stat.bgColor}`}>
                  <Icon className={`h-6 w-6 ${stat.color}`} />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-400">{stat.title}</p>
                  <p className="text-2xl font-bold text-white">{stat.value}</p>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Tor Status */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="bg-dark-800 rounded-lg border border-dark-700 p-6"
      >
        <h2 className="text-xl font-semibold text-white mb-4">Tor Network Status</h2>
        {torStatus ? (
          <div className="space-y-2">
            <div className={`flex items-center space-x-2 ${torStatus.tor_running ? 'text-green-400' : 'text-red-400'}`}>
              <div className={`w-3 h-3 rounded-full ${torStatus.tor_running ? 'bg-green-400' : 'bg-red-400'}`}></div>
              <span>{torStatus.tor_running ? 'Tor Connected' : 'Tor Disconnected'}</span>
            </div>
            {torStatus.tor_running && (
              <>
                <p className="text-sm text-gray-400">Tor IP: {torStatus.tor_ip}</p>
                <p className="text-sm text-gray-400">Regular IP: {torStatus.regular_ip}</p>
                <p className={`text-sm ${torStatus.using_tor ? 'text-green-400' : 'text-yellow-400'}`}>
                  {torStatus.using_tor ? '✓ Using Tor Network' : '⚠ Not routing through Tor'}
                </p>
              </>
            )}
            {!torStatus.tor_running && (
              <p className="text-sm text-red-400">{torStatus.message}</p>
            )}
          </div>
        ) : (
          <p className="text-gray-400">Checking Tor status...</p>
        )}
      </motion.div>

      {/* Recent Alerts */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="bg-dark-800 rounded-lg border border-dark-700"
      >
        <div className="p-6 border-b border-dark-700">
          <h2 className="text-xl font-semibold text-white">Recent Alerts</h2>
        </div>
        <div className="p-6">
          {recentAlerts.length === 0 ? (
            <p className="text-gray-400 text-center py-8">No alerts found</p>
          ) : (
            <div className="space-y-4">
              {recentAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="flex items-start space-x-4 p-4 bg-dark-700 rounded-lg"
                >
                  <div className="flex-shrink-0">
                    <AlertTriangle className={`h-5 w-5 ${getRiskColor(alert.score)}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white truncate">
                      {alert.content.substring(0, 100)}...
                    </p>
                    <div className="mt-2 flex items-center space-x-4 text-xs text-gray-400">
                      <span>Category: {alert.category}</span>
                      <span>Score: {alert.score}</span>
                      <span>Source: {alert.source}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default Dashboard;