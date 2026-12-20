import api from './api';

export const getHistory = async (filters = {}) => {
  const params = {};
  if (filters.method && filters.method !== 'ALL') params.method = filters.method;
  if (filters.status && filters.status !== 'ALL') params.status = filters.status;
  if (filters.search?.trim()) params.search = filters.search.trim();
  if (filters.limit) params.limit = filters.limit;
  const res = await api.get('/history', { params });
  return res.data;
};

export const clearHistory = async () => {
  const res = await api.delete('/history');
  return res.data;
};
