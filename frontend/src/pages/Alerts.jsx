import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Search, Filter, Plus, Globe } from 'lucide-react';
import { alertsAPI, crawlerAPI } from '../utils/api';

const Alerts = () => {
  const [alerts, setAlerts] = useState([]);
  const [filteredAlerts, setFilteredAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showCrawlModal, setShowCrawlModal] = useState(false);
  const [newAlert, setNewAlert] = useState({ content: '', source: '' });
  const [crawlKeywords, setCrawlKeywords] = useState('');
  const [crawling, setCrawling] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchAlerts();
  }, []);

  useEffect(() => {
    filterAlerts();
  }, [alerts, searchTerm, categoryFilter]);

  const fetchAlerts = async () => {
    try {
      const response = await alertsAPI.getAlerts();
      setAlerts(response.data);
    } catch (error) {
      console.error('Failed to fetch alerts:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterAlerts = () => {
    let filtered = alerts;

    if (searchTerm) {
      filtered = filtered.filter(alert =>
        alert.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
        alert.source.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (categoryFilter !== 'all') {
      filtered = filtered.filter(alert => alert.category === categoryFilter);
    }

    setFilteredAlerts(filtered);
  };

  const handleCreateAlert = async (e) => {
    e.preventDefault();
    try {
      await alertsAPI.createAlert(newAlert);
      setNewAlert({ content: '', source: '' });
      setShowCreateModal(false);
      fetchAlerts();
    } catch (error) {
      console.error('Failed to create alert:', error);
    }
  };

  const handleCrawl = async (e) => {
    e.preventDefault();
    setCrawling(true);
    try {
      const keywords = crawlKeywords.split(',').map(k => k.trim()).filter(k => k);
      const response = await crawlerAPI.crawl(keywords, 20);
      console.log('Crawl response:', response.data);
      setCrawlKeywords('');
      setShowCrawlModal(false);
      fetchAlerts();
    } catch (error) {
      console.error('Failed to crawl:', error);
    } finally {
      setCrawling(false);
    }
  };

  const handleDeleteAll = async () => {
    if (!window.confirm('Are you sure you want to delete ALL alerts? This cannot be undone.')) {
      return;
    }
    setDeleting(true);
    try {
      await alertsAPI.deleteAllAlerts();
      fetchAlerts();
    } catch (error) {
      console.error('Failed to delete alerts:', error);
    } finally {
      setDeleting(false);
    }
  };

  const getRiskColor = (score) => {
    if (score >= 80) return 'text-red-400 bg-red-400/10';
    if (score >= 60) return 'text-yellow-400 bg-yellow-400/10';
    return 'text-green-400 bg-green-400/10';
  };

  const categories = ['all', 'weapons', 'drugs', 'fraud', 'extremism', 'hacking', 'trafficking'];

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
          <h1 className="text-3xl font-bold text-white">Alerts</h1>
          <p className="text-gray-400 mt-2">Monitor and manage security alerts</p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={() => setShowCrawlModal(true)}
            className="flex items-center px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
          >
            <Globe className="h-5 w-5 mr-2" />
            Crawl Dark Web
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <Plus className="h-5 w-5 mr-2" />
            Create Alert
          </button>
          {alerts.length > 0 && (
            <button
              onClick={handleDeleteAll}
              disabled={deleting}
              className="flex items-center px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
            >
              {deleting ? 'Deleting...' : 'Delete All'}
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-dark-800 rounded-lg p-6 border border-dark-700">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search alerts..."
                className="w-full pl-10 pr-4 py-2 bg-dark-700 border border-dark-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Filter className="h-5 w-5 text-gray-400" />
            <select
              className="bg-dark-700 border border-dark-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              {categories.map(category => (
                <option key={category} value={category}>
                  {category === 'all' ? 'All Categories' : category.charAt(0).toUpperCase() + category.slice(1)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Alerts List */}
      <div className="space-y-4">
        {filteredAlerts.length === 0 ? (
          <div className="bg-dark-800 rounded-lg p-8 text-center border border-dark-700">
            <AlertTriangle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-400">No alerts found</p>
          </div>
        ) : (
          filteredAlerts.map((alert, index) => (
            <motion.div
              key={alert.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className="bg-dark-800 rounded-lg p-6 border border-dark-700 hover:border-dark-600 transition-colors"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getRiskColor(alert.score)}`}>
                      Risk: {alert.score}
                    </span>
                    <span className="px-2 py-1 bg-blue-600/20 text-blue-400 rounded-full text-xs font-medium">
                      {alert.category}
                    </span>
                    <span className="text-xs text-gray-400">
                      {new Date(alert.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-white mb-3">{alert.content}</p>
                  <div className="flex flex-col space-y-2 text-sm text-gray-400">
                    <div className="flex items-center space-x-4">
                      <span>Source: {alert.source}</span>
                      {alert.screenshot_path && (
                        <span className="text-green-400">📷 Screenshot Available</span>
                      )}
                    </div>
                    {alert.full_url && (
                      <div className="flex items-center space-x-2">
                        <span className="text-blue-400 font-mono text-xs bg-blue-900/20 px-2 py-1 rounded">
                          🌐 {alert.full_url}
                        </span>
                        {alert.full_url.includes('.onion') && (
                          <span className="text-purple-400 text-xs bg-purple-900/20 px-2 py-1 rounded">
                            🧅 Dark Web Site
                          </span>
                        )}
                      </div>
                    )}
                    {alert.entities && Object.keys(alert.entities).length > 0 && (
                      <div className="flex items-center space-x-2">
                        <span>Keywords:</span>
                        {alert.entities.keywords && alert.entities.keywords.map((keyword, idx) => (
                          <span key={idx} className="text-yellow-400 bg-yellow-900/20 px-2 py-1 rounded text-xs">
                            {keyword}
                          </span>
                        ))}
                        {alert.entities.site_title && (
                          <span className="text-gray-300 text-xs">from "{alert.entities.site_title}"</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>

      {/* Create Alert Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-dark-800 rounded-lg p-6 w-full max-w-md mx-4 border border-dark-700"
          >
            <h2 className="text-xl font-bold text-white mb-4">Create New Alert</h2>
            <form onSubmit={handleCreateAlert} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Content
                </label>
                <textarea
                  className="w-full px-3 py-2 bg-dark-700 border border-dark-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows="4"
                  placeholder="Alert content..."
                  value={newAlert.content}
                  onChange={(e) => setNewAlert({ ...newAlert, content: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Source
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-dark-700 border border-dark-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Source URL or platform"
                  value={newAlert.source}
                  onChange={(e) => setNewAlert({ ...newAlert, source: e.target.value })}
                  required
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
                  Create Alert
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Crawl Modal */}
      {showCrawlModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-dark-800 rounded-lg p-6 w-full max-w-md mx-4 border border-dark-700"
          >
            <h2 className="text-xl font-bold text-white mb-4">Crawl Dark Web</h2>
            <form onSubmit={handleCrawl} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Keywords (comma-separated)
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-dark-700 border border-dark-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="weapons, drugs, fraud"
                  value={crawlKeywords}
                  onChange={(e) => setCrawlKeywords(e.target.value)}
                  required
                />
              </div>
              <div className="text-sm text-gray-400 space-y-1">
                <p>⚠️ This will search for and crawl .onion sites matching your keywords</p>
                <p>📸 Screenshots will be captured automatically</p>
                <p>🔍 Each keyword will generate unique dark web site results</p>
                <p className="text-yellow-400">💡 Try keywords like: weapons, drugs, fraud, hacking</p>
              </div>
              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowCrawlModal(false)}
                  className="px-4 py-2 text-gray-400 hover:text-white"
                  disabled={crawling}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50"
                  disabled={crawling}
                >
                  {crawling ? 'Crawling...' : 'Start Crawl'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default Alerts;