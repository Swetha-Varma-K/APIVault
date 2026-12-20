import api from './api';

export const getRequests = async (filters = {}) => {
  const params = {};
  if (filters.collectionId) params.collectionId = filters.collectionId;
  if (filters.method && filters.method !== 'ALL') params.method = filters.method;
  if (filters.search?.trim()) params.search = filters.search.trim();
  const res = await api.get('/requests', { params });
  return res.data.data;
};

export const getRequestById = async (id) => {
  const res = await api.get(`/requests/${id}`);
  return res.data.data;
};

export const createRequest = async (payload) => {
  const res = await api.post('/requests', payload);
  return res.data.data;
};

export const updateRequest = async (id, payload) => {
  const res = await api.put(`/requests/${id}`, payload);
  return res.data.data;
};

export const deleteRequest = async (id) => {
  const res = await api.delete(`/requests/${id}`);
  return res.data;
};

export const executeRequest = async (payload) => {
  const res = await api.post('/execute', payload);
  return res.data.data;
};
