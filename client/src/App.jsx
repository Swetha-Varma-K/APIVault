import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import Dashboard from './pages/Dashboard';
import Collections from './pages/Collections';
import CollectionDetails from './pages/CollectionDetails';
import BuilderWorkspace from './pages/BuilderWorkspace';
import History from './pages/History';

const PAGE_META = [
  {
    match: (path) => path === '/',
    title: 'Dashboard',
    subtitle: 'Overview of collections, saved endpoints, and recent API activity',
  },
  {
    match: (path) => path === '/builder',
    title: 'API Request Builder',
    subtitle: 'Construct, execute, and inspect HTTP requests safely',
  },
  {
    match: (path) => path === '/collections',
    title: 'Collections',
    subtitle: 'Organize and manage reusable API request groups',
  },
  {
    match: (path) => path.startsWith('/collections/'),
    title: 'Collection Workspace',
    subtitle: 'Manage saved endpoints and test requests in context',
  },
  {
    match: (path) => path === '/history',
    title: 'Request History',
    subtitle: 'Audit executed requests and reopen previous configurations',
  },
];

const AppLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const meta =
    PAGE_META.find((item) => item.match(location.pathname)) || PAGE_META[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex min-h-screen flex-col lg:pl-64">
        <Navbar
          title={meta.title}
          subtitle={meta.subtitle}
          onMenuClick={() => setSidebarOpen(true)}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/builder" element={<BuilderWorkspace />} />
            <Route path="/collections" element={<Collections />} />
            <Route path="/collections/:id" element={<CollectionDetails />} />
            <Route path="/history" element={<History />} />
          </Routes>
        </main>
      </div>
    </div>
  );
};

const App = () => {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  );
};

export default App;
