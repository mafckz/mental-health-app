/**
 * Mental Health App — API Client
 * Handles all communication with the FastAPI backend.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

// Auto-detect platform for API URL
import { Platform } from 'react-native';

const getApiBase = () => {
  if (Platform.OS === 'web') return 'http://localhost:8000';
  if (Platform.OS === 'android') return 'http://10.0.2.2:8000'; // Android emulator
  return 'http://localhost:8000'; // iOS simulator
};

const API_BASE = getApiBase();

const TOKEN_KEY = 'auth_token';
const USER_KEY = 'user_data';

class ApiClient {
  constructor() {
    this.token = null;
    this.user = null;
  }

  async init() {
    try {
      this.token = await AsyncStorage.getItem(TOKEN_KEY);
      const userStr = await AsyncStorage.getItem(USER_KEY);
      if (userStr) this.user = JSON.parse(userStr);
    } catch (e) {
      console.warn('Failed to load stored auth:', e);
    }
  }

  async _fetch(path, options = {}) {
    const url = `${API_BASE}${path}`;
    const headers = {
      'Content-Type': 'application/json',
      ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      ...options.headers,
    };

    const response = await fetch(url, { ...options, headers });
    
    if (response.status === 204) return null; // No content

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || `HTTP ${response.status}`);
    }

    return data;
  }

  // ────────────────────── Auth ──────────────────────

  async register(username, password, displayName = '') {
    const data = await this._fetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password, display_name: displayName }),
    });
    await this._saveAuth(data);
    return data;
  }

  async login(username, password) {
    const data = await this._fetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    await this._saveAuth(data);
    return data;
  }

  async getMe() {
    return this._fetch('/api/auth/me');
  }

  async updateProfile(updates) {
    return this._fetch('/api/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  }

  async _saveAuth(data) {
    this.token = data.access_token;
    this.user = data.user;
    await AsyncStorage.setItem(TOKEN_KEY, data.access_token);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(data.user));
  }

  async logout() {
    this.token = null;
    this.user = null;
    await AsyncStorage.removeItem(TOKEN_KEY);
    await AsyncStorage.removeItem(USER_KEY);
  }

  isAuthenticated() {
    return !!this.token;
  }

  // ────────────────────── BDI ──────────────────────

  async getBDIQuestions() {
    return this._fetch('/api/bdi/questions');
  }

  async submitBDI(answers, intentionalWeightLoss = false) {
    return this._fetch('/api/bdi/submit', {
      method: 'POST',
      body: JSON.stringify({ answers, intentional_weight_loss: intentionalWeightLoss }),
    });
  }

  async getBDIHistory(limit = 20) {
    return this._fetch(`/api/bdi/history?limit=${limit}`);
  }

  async getBDIResult(testId) {
    return this._fetch(`/api/bdi/results/${testId}`);
  }

  // ────────────────────── Emotions ──────────────────────

  async getEmotionCatalog() {
    return this._fetch('/api/emotions/catalog');
  }

  async createEmotionEntry(emotions, note = '', intensity = null, feltAt = null) {
    const body = { emotions, note };
    if (intensity) body.intensity = intensity;
    if (feltAt) body.felt_at = feltAt;
    return this._fetch('/api/emotions/', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async getEmotionEntries(limit = 50, offset = 0, startDate = null, endDate = null) {
    let params = `limit=${limit}&offset=${offset}`;
    if (startDate) params += `&start_date=${startDate}`;
    if (endDate) params += `&end_date=${endDate}`;
    return this._fetch(`/api/emotions/?${params}`);
  }

  async deleteEmotionEntry(entryId) {
    return this._fetch(`/api/emotions/${entryId}`, { method: 'DELETE' });
  }

  // ────────────────────── Analysis ──────────────────────

  async getWeekAnalysis(date = null) {
    let url = '/api/emotions/analysis/week';
    if (date) url += `?date=${date}`;
    return this._fetch(url);
  }

  async getMonthAnalysis(year = null, month = null) {
    let params = [];
    if (year) params.push(`year=${year}`);
    if (month) params.push(`month=${month}`);
    const qs = params.length ? '?' + params.join('&') : '';
    return this._fetch(`/api/emotions/analysis/month${qs}`);
  }

  async getYearAnalysis(year = null) {
    const qs = year ? `?year=${year}` : '';
    return this._fetch(`/api/emotions/analysis/year${qs}`);
  }

  async getAllTimeAnalysis() {
    return this._fetch('/api/emotions/analysis/all');
  }

  async getCustomAnalysis(startDate, endDate) {
    return this._fetch(
      `/api/emotions/analysis/custom?start_date=${startDate}&end_date=${endDate}`
    );
  }

  async getWeeklyReport() {
    return this._fetch('/api/emotions/report/weekly');
  }

  async getWeeklyReports(limit = 12) {
    return this._fetch(`/api/emotions/reports?limit=${limit}`);
  }

  // ────────────────────── Notifications ──────────────────────

  async getNotificationSchedule() {
    if (!this.user) return null;
    const interval = this.user.notification_interval_hours || 3;
    const start = this.user.notification_start_hour || 6;
    const end = this.user.notification_end_hour || 23;
    
    const times = [];
    for (let h = start; h <= end; h += interval) {
      times.push(`${String(h).padStart(2, '0')}:00`);
    }
    
    return {
      interval_hours: interval,
      start_hour: start,
      end_hour: end,
      times,
      total_per_day: times.length,
    };
  }
}

// Singleton
const api = new ApiClient();
export default api;
