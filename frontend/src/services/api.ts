import axios from 'axios';

const api = axios.create({
  baseURL: '/api/v1',
  timeout: 10000,
});

api.interceptors.request.use(config => {
  const token = localStorage.getItem('accessToken');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (config.headers && (config.url?.startsWith('/rooms') || config.url?.startsWith('/friends'))) {
    try {
      const user = JSON.parse(localStorage.getItem('user') || 'null');
      if (user?.id) config.headers['X-User-Id'] = user.id;
      if (user?.username) config.headers['X-User-Name'] = user.username;
    } catch {}
  }
  return config;
});

api.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 401) {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('user');
      window.location.href = '/';
    }
    return Promise.reject(error);
  }
);

export default api;
