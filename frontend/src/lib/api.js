import axios from 'axios';

const api = axios.create({
    // Use same-origin by default so Vite can proxy /api → backend in dev.
    // Override with VITE_API_URL for production deployments.
    baseURL: import.meta.env.VITE_API_URL || '/api',
    timeout: 30000,
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

// Handle 401 globally (token expired)
api.interceptors.response.use(
    (res) => res,
    (err) => {
        if (err.response?.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/login';
        }
        return Promise.reject(err);
    }
);

export default api;
