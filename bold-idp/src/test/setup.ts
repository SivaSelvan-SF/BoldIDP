import '@testing-library/jest-dom';
import { configure } from '@testing-library/react';

// Default is 1 second; the first render of a Syncfusion grid alone can take longer (see testTimeout in vite.config.ts).
configure({ asyncUtilTimeout: 5_000 });
