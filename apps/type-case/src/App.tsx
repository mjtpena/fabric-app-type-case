import { Route, Routes } from 'react-router-dom';

import { AboutPage } from './pages/AboutPage';
import { AccessionPage } from './pages/AccessionPage';
import { AlmanacPrintPage } from './pages/AlmanacPrintPage';
import { HomePage } from './pages/HomePage';
import { NotebookPage } from './pages/NotebookPage';
import { PressPage } from './pages/PressPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/accession" element={<AccessionPage />} />
      <Route path="/notebook" element={<NotebookPage />} />
      <Route path="/press" element={<PressPage />} />
      <Route path="/almanac" element={<AlmanacPrintPage />} />
      <Route path="/about" element={<AboutPage />} />
    </Routes>
  );
}
