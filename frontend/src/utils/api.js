import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth API
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  signup: (userData) => api.post('/auth/signup', userData),
  getMe: () => api.get('/auth/me'),
};

// Alerts API
export const alertsAPI = {
  getAlerts: (skip = 0, limit = 100) => api.get(`/alerts?skip=${skip}&limit=${limit}`),
  createAlert: (alertData) => api.post('/alerts/create', alertData),
  getAlert: (id) => api.get(`/alerts/${id}`),
  deleteAllAlerts: () => api.delete('/alerts/delete-all'),
};

// Cases API
export const casesAPI = {
  getCases: () => api.get('/cases'),
  getCaseDetails: (id) => api.get(`/cases/${id}`),
  createCase: (caseData) => api.post('/cases/create', caseData),
  updateCase: (id, updateData) => api.put(`/cases/${id}`, updateData),
  deleteCase: (id) => api.delete(`/admin/cases/${id}`),
  closeCase: (id, report) => api.put(`/cases/${id}/close`, { report }),
  getUsers: () => api.get('/users'),
};

// Crawler API
export const crawlerAPI = {
  crawl: (keywords, maxResults = 10) => api.post('/crawl', { keywords, max_results: maxResults }),
};

export default api;