# 🧠 MH Narrative Dashboard

Frontend interface of the MIND and FACT (baseline) dashboards.

---

## 🚀 Tech Stack

| Feature                    | Tool                      |
|----------------------------|---------------------------|
| Package Manager            | [npm](https://www.npmjs.com/) |
| Build Tool & Bootstrapper  | [Vite](https://vitejs.dev/) |
| UI Library                 | [ShadCN UI](https://ui.shadcn.com/) |
| Styling Utility            | [Tailwind CSS](https://tailwindcss.com/) |
| State Management           | [Zustand](https://zustand-demo.pmnd.rs/) |
| Routing                    | [React Router DOM](https://reactrouter.com/) |
| Data Visualization         | [Recharts](https://recharts.org/) |

---

## 📂 Project Setup

### 1. Open mh-narrative-dashboard FE code
```cd mh-narrative-dashboard/FE-mh-narrative-dashboard```

### 2. Install dependencies
```npm install```

### 3. Run the development server
```npm run dev```

The app will start on http://localhost:5173.

### 4. Build for production
```npm run build```
This will generate a dist/ folder with optimized static files.

### 5. Preview the production build
```npm run preview```

### 6. Deploy to this repository's GitHub Pages site
Build with the repository's Pages base path, then publish the build:
```sh
VITE_BASE=/CoherenceMINDDashboard/ npm run build
npm run gh:deploy
```
The build includes the self-contained `postpartum-demo/index.html` from the repository root.