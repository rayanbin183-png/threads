# THREADS React frontend

Built with React and Vite. The development command starts Vite on port 5173 and the Node.js/Express API on port 5000. Vite proxies `/api` requests to Express.

From this folder, run `npm install` once, configure `../backend/.env`, then run `npm run dev`. Open `http://localhost:5173`.

`npm run build` creates `dist/`. The backend serves that build in production. `npm start` builds the frontend and starts Express.
