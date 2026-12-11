import { api, apiRequest } from './client.js';

export const menuPhotoImportApi = {
  status: () => api.get('/menu-photo-import/status'),
  read: (file) => {
    const formData = new FormData();
    formData.append('photo', file);
    return apiRequest('/menu-photo-import', { method: 'POST', body: formData, isFormData: true });
  },
};
