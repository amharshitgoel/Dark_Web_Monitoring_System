import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FileText, Plus, Calendar, User, Trash2 } from 'lucide-react';
import { casesAPI, alertsAPI, authAPI } from '../utils/api';

const Cases = () => {
  const [cases, setCases] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [selectedCase, setSelectedCase] = useState(null);
  const [caseToClose, setCaseToClose] = useState(null);
  const [newCase, setNewCase] = useState({ title: '', alert_ids: [], notes: '', assigned_to: '' });
  const [selectedAlerts, setSelectedAlerts] = useState([]);
  const [userRole, setUserRole] = useState(null);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [closeReport, setCloseReport] = useState('');

  useEffect(() => {
    fetchData();
    fetchUserRole();
  }, []);

  const fetchUserRole = async () => {
    try {
      const response = await authAPI.getMe();
      setUserRole(response.data.role);
      const userResponse = await casesAPI.getUsers();
      const currentUser = userResponse.data.find(u => u.username === response.data.username);
      if (currentUser) setCurrentUserId(currentUser.id);
    } catch (error) {
      console.error('Failed to fetch user role:', error);
    }
  };

  const fetchData = async () => {
    try {
      const [casesResponse, alertsResponse, usersResponse] = await Promise.all([
        casesAPI.getCases(),
        alertsAPI.getAlerts(),
        casesAPI.getUsers()
      ]);
      setCases(casesResponse.data);
      setAlerts(alertsResponse.data);
      setUsers(usersResponse.data.filter(u => u.role === 'Analyst' || u.role === 'Officer'));
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCase = async (e) => {
    e.preventDefault();
    try {
      await casesAPI.createCase({
        title: newCase.title,
        description: newCase.notes,
        notes: newCase.notes,
        status: 'Open',
        alert_ids: selectedAlerts,
        assigned_to: newCase.assigned_to ? parseInt(newCase.assigned_to) : null
      });
      setNewCase({ title: '', alert_ids: [], notes: '', assigned_to: '' });
      setSelectedAlerts([]);
      setShowCreateModal(false);
      fetchData();
    } catch (error) {
      console.error('Failed to create case:', error);
      alert('Failed to create case. Please try again.');
    }
  };

  const handleViewDetails = async (caseId) => {
    try {
      const response = await casesAPI.getCaseDetails(caseId);
      setSelectedCase(response.data);
      setShowDetailsModal(true);
    } catch (error) {
      console.error('Failed to fetch case details:', error);
    }
  };

  const handleAlertSelection = (alertId) => {
    setSelectedAlerts(prev =>
      prev.includes(alertId)
        ? prev.filter(id => id !== alertId)
        : [...prev, alertId]
    );
  };

  const handleDeleteCase = async (caseId) => {
    if (!window.confirm('Are you sure you want to delete this case?')) return;
    try {
      await casesAPI.deleteCase(caseId);
      fetchData();
    } catch (error) {
      console.error('Failed to delete case:', error);
      alert('Failed to delete case. Admin access required.');
    }
  };

  const handleCloseCase = async (e) => {
    e.preventDefault();
    try {
      await casesAPI.closeCase(caseToClose.id, closeReport);
      setShowCloseModal(false);
      setCloseReport('');
      setCaseToClose(null);
      fetchData();
    } catch (error) {
      console.error('Failed to close case:', error);
      alert('Failed to close case. You can only close cases assigned to you.');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Open':
        return 'text-green-400 bg-green-400/10';
      case 'In Progress':
        return 'text-yellow-400 bg-yellow-400/10';
      case 'Closed':
        return 'text-gray-400 bg-gray-400/10';
      default:
        return 'text-blue-400 bg-blue-400/10';
    }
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
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Cases</h1>
          <p className="text-gray-400 mt-2">Manage investigation cases</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <Plus className="h-5 w-5 mr-2" />
          Create Case
        </button>
      </div>

      {/* Cases Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {cases.length === 0 ? (
          <div className="col-span-full bg-dark-800 rounded-lg p-8 text-center border border-dark-700">
            <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-400">No cases found</p>
          </div>
        ) : (
          cases.map((case_, index) => (
            <motion.div
              key={case_.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="bg-dark-800 rounded-lg p-6 border border-dark-700 hover:border-dark-600 transition-colors"
            >
              <div className="flex items-start justify-between mb-4">
                <h3 className="text-lg font-semibold text-white">{case_.title}</h3>
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(case_.status)}`}>
                  {case_.status}
                </span>
              </div>
              
              <div className="space-y-3 text-sm text-gray-400">
                <div className="flex items-center">
                  <Calendar className="h-4 w-4 mr-2" />
                  Created: {new Date(case_.created_at).toLocaleDateString()}
                </div>
                <div className="flex items-center">
                  <User className="h-4 w-4 mr-2" />
                  Assigned to: Officer #{case_.assigned_to}
                </div>
                <div className="flex items-center">
                  <FileText className="h-4 w-4 mr-2" />
                  Alerts: {case_.alert_count}
                </div>
              </div>

              {case_.notes && (
                <div className="mt-4 p-3 bg-dark-700 rounded-lg">
                  <p className="text-sm text-gray-300">{case_.notes}</p>
                </div>
              )}

              <div className="mt-4 flex justify-between items-center">
                <div className="flex space-x-2">
                  {userRole === 'Admin' && (
                    <button
                      onClick={() => handleDeleteCase(case_.id)}
                      className="text-red-400 hover:text-red-300 text-sm font-medium flex items-center"
                    >
                      <Trash2 className="h-4 w-4 mr-1" />
                      Delete
                    </button>
                  )}
                  {(userRole === 'Analyst' || userRole === 'Admin') && case_.status !== 'Closed' && case_.assigned_to === currentUserId && (
                    <button
                      onClick={() => { setCaseToClose(case_); setShowCloseModal(true); }}
                      className="text-green-400 hover:text-green-300 text-sm font-medium flex items-center"
                    >
                      Close Case
                    </button>
                  )}
                </div>
                <button 
                  onClick={() => handleViewDetails(case_.id)}
                  className="text-blue-400 hover:text-blue-300 text-sm font-medium"
                >
                  View Details
                </button>
              </div>
            </motion.div>
          ))
        )}
      </div>

      {/* Create Case Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-dark-800 rounded-lg p-6 w-full max-w-2xl mx-4 border border-dark-700 max-h-[90vh] overflow-y-auto"
          >
            <h2 className="text-xl font-bold text-white mb-4">Create New Case</h2>
            <form onSubmit={handleCreateCase} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Case Title
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-dark-700 border border-dark-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter case title"
                  value={newCase.title}
                  onChange={(e) => setNewCase({ ...newCase, title: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Select Alerts ({selectedAlerts.length} selected)
                </label>
                <div className="max-h-48 overflow-y-auto space-y-2 border border-dark-600 rounded-lg p-3">
                  {alerts.map(alert => (
                    <div key={alert.id} className="flex items-start space-x-3">
                      <input
                        type="checkbox"
                        id={`alert-${alert.id}`}
                        checked={selectedAlerts.includes(alert.id)}
                        onChange={() => handleAlertSelection(alert.id)}
                        className="mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                      />
                      <label htmlFor={`alert-${alert.id}`} className="flex-1 text-sm">
                        <div className="text-white">{alert.content.substring(0, 100)}...</div>
                        <div className="text-gray-400 text-xs mt-1">
                          Score: {alert.score} | Category: {alert.category}
                        </div>
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Assign to Analyst (Optional)
                </label>
                <select
                  className="w-full px-3 py-2 bg-dark-700 border border-dark-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={newCase.assigned_to}
                  onChange={(e) => setNewCase({ ...newCase, assigned_to: e.target.value })}
                >
                  <option value="">Select Analyst</option>
                  {users.map(user => (
                    <option key={user.id} value={user.id}>
                      {user.username} ({user.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Notes
                </label>
                <textarea
                  className="w-full px-3 py-2 bg-dark-700 border border-dark-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows="3"
                  placeholder="Case notes..."
                  value={newCase.notes}
                  onChange={(e) => setNewCase({ ...newCase, notes: e.target.value })}
                />
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-gray-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Create Case
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Case Details Modal */}
      {showDetailsModal && selectedCase && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-dark-800 rounded-lg p-6 w-full max-w-3xl mx-4 border border-dark-700 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-start mb-6">
              <div>
                <h2 className="text-2xl font-bold text-white">{selectedCase.title}</h2>
                <span className={`inline-block mt-2 px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(selectedCase.status)}`}>
                  {selectedCase.status}
                </span>
              </div>
              <button
                onClick={() => setShowDetailsModal(false)}
                className="text-gray-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="space-y-6">
              {/* Case Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-400">Created</p>
                  <p className="text-white">{new Date(selectedCase.created_at).toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-400">Assigned To</p>
                  <p className="text-white">{selectedCase.assigned_to_name || 'Unassigned'}</p>
                </div>
              </div>

              {/* Notes */}
              {selectedCase.notes && (
                <div>
                  <h3 className="text-lg font-semibold text-white mb-2">Notes</h3>
                  <div className="bg-dark-700 rounded-lg p-4">
                    <p className="text-gray-300">{selectedCase.notes}</p>
                  </div>
                </div>
              )}

              {/* Report */}
              {selectedCase.report && (
                <div>
                  <h3 className="text-lg font-semibold text-white mb-2">Investigation Report</h3>
                  <div className="bg-green-900/20 border border-green-700 rounded-lg p-4">
                    <p className="text-gray-300 whitespace-pre-wrap">{selectedCase.report}</p>
                    {selectedCase.closed_at && (
                      <p className="text-sm text-gray-400 mt-3">Closed on: {new Date(selectedCase.closed_at).toLocaleString()}</p>
                    )}
                  </div>
                </div>
              )}

              {/* Linked Alerts */}
              <div>
                <h3 className="text-lg font-semibold text-white mb-3">Linked Alerts ({selectedCase.alerts?.length || 0})</h3>
                <div className="space-y-3">
                  {selectedCase.alerts && selectedCase.alerts.length > 0 ? (
                    selectedCase.alerts.map(alert => (
                      <div key={alert.id} className="bg-dark-700 rounded-lg p-4">
                        <div className="flex items-start justify-between mb-2">
                          <span className="px-2 py-1 bg-yellow-900 text-yellow-200 rounded text-xs">
                            {alert.category}
                          </span>
                          <span className={`font-bold text-sm ${
                            alert.score >= 80 ? 'text-red-400' :
                            alert.score >= 60 ? 'text-yellow-400' : 'text-green-400'
                          }`}>
                            Risk: {alert.score}
                          </span>
                        </div>
                        <p className="text-white text-sm mb-2">{alert.content}</p>
                        <p className="text-gray-400 text-xs">Source: {alert.source}</p>
                        {alert.full_url && (
                          <p className="text-blue-400 text-xs mt-1 font-mono">{alert.full_url}</p>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-400 text-center py-4">No alerts linked to this case</p>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setShowDetailsModal(false)}
                className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700"
              >
                Close
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Close Case Modal */}
      {showCloseModal && caseToClose && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-dark-800 rounded-lg p-6 w-full max-w-2xl mx-4 border border-dark-700"
          >
            <h2 className="text-xl font-bold text-white mb-4">Close Case: {caseToClose.title}</h2>
            <form onSubmit={handleCloseCase} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Investigation Report *
                </label>
                <textarea
                  className="w-full px-3 py-2 bg-dark-700 border border-dark-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500"
                  rows="8"
                  placeholder="Enter your investigation findings and conclusions..."
                  value={closeReport}
                  onChange={(e) => setCloseReport(e.target.value)}
                  required
                />
              </div>
              <div className="text-sm text-gray-400">
                <p>⚠️ Closing this case will mark it as completed and add your report.</p>
              </div>
              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => { setShowCloseModal(false); setCloseReport(''); setCaseToClose(null); }}
                  className="px-4 py-2 text-gray-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                >
                  Close Case
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default Cases;