import api from './api';

export const getDashboardData = async () => {
  const res = await api.get('/dashboard');
  return res.data.data;
};

export const getCollections = async (search = '') => {
  const params = {};
  if (search.trim()) params.search = search.trim();
  const res = await api.get('/collections', { params });
  return res.data.data;
};

export const getCollectionById = async (id, filters = {}) => {
  const params = {};
  if (filters.search?.trim()) params.search = filters.search.trim();
  if (filters.method && filters.method !== 'ALL') params.method = filters.method;
  const res = await api.get(`/collections/${id}`, { params });
  return res.data.data;
};

export const createCollection = async (payload) => {
  const res = await api.post('/collections', payload);
  return res.data.data;
};

export const updateCollection = async (id, payload) => {
  const res = await api.put(`/collections/${id}`, payload);
  return res.data.data;
};

export const deleteCollection = async (id) => {
  const res = await api.delete(`/collections/${id}`);
  return res.data;
};
