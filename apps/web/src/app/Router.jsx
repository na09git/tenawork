import { Route, Routes } from "react-router-dom";
import LandingPage from "@/features/landing/LandingPage.jsx";

export default function Router() {
  return (
    <Routes>
      <Route path="*" element={<LandingPage />} />
    </Routes>
  );
}
