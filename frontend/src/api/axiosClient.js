import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    Accept: 'application/json',
  },
});

axiosClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('lms_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      const requestUrl = error?.config?.url || '';
      if (!requestUrl.includes('/auth/login')) {
        localStorage.removeItem('lms_token');
        localStorage.removeItem('lms_user');
        window.dispatchEvent(new CustomEvent('lms:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

export function extractApiError(error, fallbackMessage = 'Something went wrong. Please try again.') {
  const status = error?.response?.status ?? null;
  const data = error?.response?.data;

  if (data && typeof data === 'object') {
    return {
      status,
      message: data.message || fallbackMessage,
      errors: data.errors && typeof data.errors === 'object' ? data.errors : {},
    };
  }

  if (error?.message === 'Network Error') {
    return {
      status: null,
      message: 'Unable to reach the API server. Please ensure the CodeIgniter backend is running.',
      errors: {},
    };
  }

  return {
    status,
    message: error?.message || fallbackMessage,
    errors: {},
  };
}

export default axiosClient;
