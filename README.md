# KURASHI AI STUDIO

Initial iPhone-first local AI coding workspace for JAPNSIM / 暮らしの里.

- React + TypeScript + Vite PWA
- WebLLM local inference: Qwen2.5-Coder-0.5B-Instruct-q4f16_1-MLC
- Design document import and IndexedDB storage
- Bounded AI change proposals (maximum three files), path validation and explicit apply
- JSON project backup export
- GitHub Actions CI: typecheck, Vitest and Vite build

Limitations: iPhone Safari WebGPU/model loading needs real-device testing. GitHub write-back requires secure server-side GitHub App/OAuth credentials and is not enabled. The app does not yet poll CI, auto-repair failed builds or implement the city simulation itself. Repository initially contained only README.md.

Run: npm install; npm run dev. Verify: npm run typecheck; npm test; npm run build.