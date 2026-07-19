import axios from 'axios'
import Cookies from 'js-cookie'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1'

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
})

// Attach access token to every request
api.interceptors.request.use((config) => {
  const token = Cookies.get('accessToken')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Auto-refresh on 401
api.interceptors.response.use(
  (res) => {
    if (res?.data && typeof res.data === 'object' && Object.prototype.hasOwnProperty.call(res.data, 'success')) {
      res.data = res.data.data ?? res.data
    }
    return res
  },
  async (error) => {
    const original = error.config
    const isAuthRequest = original.url && original.url.includes('/auth/')
    if (error.response?.status === 401 && !isAuthRequest && !original._retry) {
      original._retry = true
      const refreshToken = Cookies.get('refreshToken')
      if (refreshToken) {
        try {
          const { data } = await axios.post(
            `${API_BASE_URL}/auth/refresh`,
            { refreshToken }
          )
          const payload = data?.data || data
          Cookies.set('accessToken', payload.accessToken, { expires: 1 / 96 }) // 15min
          Cookies.set('refreshToken', payload.refreshToken, { expires: 7 })
          original.headers.Authorization = `Bearer ${payload.accessToken}`
          return api(original)
        } catch {
          // Fall through to logout on refresh failure
        }
      }
      Cookies.remove('accessToken')
      Cookies.remove('refreshToken')
      if (typeof window !== 'undefined') {
        localStorage.removeItem('swachhanet-auth')
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export default api

// ── Auth ────────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (phone, password) => api.post('/auth/login', { phone, password }),
  verifyOTP: (phone, otp) => api.post('/auth/otp/verify', { phone, otp }),
  sendOTP: (phone) => api.post('/auth/otp/send', { phone }),
  refresh: (refreshToken) => api.post('/auth/refresh', { refreshToken }),
  logout: (refreshToken) => api.post('/auth/logout', { refreshToken }),
  me: () => api.get('/auth/me'),
  updateMe: (payload) => api.put('/auth/me', payload),
}

// ── Complaints ───────────────────────────────────────────────────────────────
export const complaintsAPI = {
  submit: (formData) => api.post('/complaints', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  list: (params) => api.get('/complaints', { params }),
  get: (id) => api.get(`/complaints/${id}`),
  assign: (id, workerId, notes) => api.post(`/complaints/${id}/assign`, { workerId, notes }),
  updateStatus: (id, status) => api.put(`/complaints/${id}/status`, { status }),
}

// ── Workers ──────────────────────────────────────────────────────────────────
export const workersAPI = {
  list: (params) => api.get('/workers', { params }),
}

// ── AI ───────────────────────────────────────────────────────────────────────
export const aiAPI = {
  classify: (formData) => api.post('/ai/classify', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
}
