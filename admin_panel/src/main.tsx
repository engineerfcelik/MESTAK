import '@fontsource-variable/inter';
import './theme/theme.css';
import './firebase/app';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { App } from './App';
import { OturumSaglayici } from './auth';

// Veri yönlendiricisi: sayfadan çıkışı engelleyen useBlocker için gerekir. Rotalar App içinde.
const yonlendirici = createBrowserRouter([
  {
    path: '*',
    element: (
      <OturumSaglayici>
        <App />
      </OturumSaglayici>
    ),
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={yonlendirici} />
  </StrictMode>,
);
