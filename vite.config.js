import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
const pagesBase = process.env.GITHUB_ACTIONS === "true" ? "/ReliefLink/" : "/";
export default defineConfig({ base: pagesBase, plugins: [react()] });
