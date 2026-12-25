import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './', // relative paths, so it works under username.github.io/any-repo-name/
  plugins: [react()],
});
