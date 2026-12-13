import React, { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { PortalProvider } from './context/PortalContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { ProjectPage } from './pages/ProjectPage';
import { AdminPage } from './pages/AdminPage';
import { RequestFormPage } from './pages/RequestFormPage';
import { QueuePage } from './pages/QueuePage';
import { TermsPage } from './pages/TermsPage';
import { PatcherPage } from './pages/PatcherPage';

const ScrollManager: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
};

export const App: React.FC = () => {
  return (
    <PortalProvider>
      <HashRouter>
        <ScrollManager />
        <div className="flex min-h-screen flex-col bg-[#07060f] text-slate-100">
          <Navbar />
          <div className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/projeto/:id" element={<ProjectPage />} />
              <Route path="/patcher" element={<PatcherPage />} />
              <Route path="/fazer-pedido" element={<RequestFormPage />} />
              <Route path="/fila" element={<QueuePage />} />
              <Route path="/termos" element={<TermsPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
          <Footer />
        </div>
      </HashRouter>
    </PortalProvider>
  );
};

export default App;
