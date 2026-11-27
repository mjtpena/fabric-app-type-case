import { mountApp } from '@x10/shared/runtime';
import { BookOpen, Grid2x2, Info, NotebookPen, PlusSquare, Printer } from 'lucide-react';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const ICONS = [
  <Grid2x2 key="case" size={18} />,
  <PlusSquare key="acc" size={18} />,
  <NotebookPen key="nb" size={18} />,
  <BookOpen key="press" size={18} />,
  <Printer key="print" size={18} />,
  <Info key="about" size={18} />,
];

mountApp(
  {
    ...config,
    nav: config.nav.map((item, idx) => ({ ...item, icon: ICONS[idx] })),
  },
  <App />,
);
