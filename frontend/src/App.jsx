
import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Layout from "./components/Layout";

const Overview = lazy(() => import("./pages/Overview"));
const Containers = lazy(() => import("./pages/Containers"));
const Infrastructure = lazy(() => import("./pages/Infrastructure"));
const Network = lazy(() => import("./pages/Network"));
const Monitoring = lazy(() => import("./pages/Monitoring"));

function App() {
  return (
    <BrowserRouter>
      <Suspense
        fallback={
          <div className="flex min-h-[60vh] items-center justify-center">
            <div className="text-center">
              <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-slate-700 border-t-cyan-400" />
              <p className="text-sm text-slate-400">
                Loading NEXUS dashboard...
              </p>
            </div>
          </div>
        }
      >
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Overview />} />
            <Route path="/containers" element={<Containers />} />
            <Route path="/infrastructure" element={<Infrastructure />} />
            <Route path="/network" element={<Network />} />
            <Route path="/monitoring" element={<Monitoring />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
