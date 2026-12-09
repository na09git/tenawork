import { BrowserRouter } from "react-router-dom";
import Providers from "./Providers.jsx";
import Router from "./Router.jsx";

export default function App() {
  return (
    <Providers>
      <BrowserRouter>
        <Router />
      </BrowserRouter>
    </Providers>
  );
}
