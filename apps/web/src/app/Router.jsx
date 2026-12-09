import { Navigate, Route, Routes } from "react-router-dom";

export default function Router() {
  return (
    <Routes>
      <Route path="/" element={<main className="min-h-screen" />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
