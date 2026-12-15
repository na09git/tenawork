import { useEffect } from "react";
import { RouterProvider } from "react-router-dom";
import { initializeAuth } from "@/services/authService.js";
import Providers from "./Providers.jsx";
import { router } from "./Router.jsx";

export default function App() {
  useEffect(() => {
    initializeAuth();
  }, []);

  return (
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  );
}
