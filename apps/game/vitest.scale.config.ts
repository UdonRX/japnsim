import {defineConfig} from 'vitest/config';
export default defineConfig({test:{include:['bench/scale.bench.ts'],testTimeout:240000}});
