import { api, apiRequest } from './client.js';

/** Site tasarımı (Tasarımcı paneli ve SuperAdmin onayı). Bkz. SiteDesignController. */
export const siteDesignApi = {
  getPublished: () => api.get('/site-design', { auth: false }),
  getWorkspace: () => api.get('/site-design/workspace'),
  saveDraft: (json) => api.put('/site-design/draft', { json }),
  submit: (json, note) => api.post('/site-design/submit', { json, note: note || null }),
  withdraw: () => api.post('/site-design/withdraw'),
  getVersion: (version) => api.get(`/site-design/versions/${version}`),
  review: (approve, note) => api.post('/site-design/review', { approve, note: note || null }),
  restore: (version) => api.post(`/site-design/versions/${version}/restore`),
  getMedia: () => api.get('/site-design/media'),
  uploadMedia: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest('/site-design/media', { method: 'POST', body: formData, isFormData: true });
  },
  deleteMedia: (id) => api.delete(`/site-design/media/${id}`),
};
