import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { AdminPortalApp } from './admin/AdminPortalApp';

ReactDOM.createRoot(document.getElementById('admin-root')!).render(
  <React.StrictMode>
    <AdminPortalApp />
  </React.StrictMode>
);
