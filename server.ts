import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import JSZip from "jszip";

// Helper to walk workspace directory recursively and add files to ZIP
function walkDir(dir: string, zip: JSZip, rootDir: string) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const relPath = path.relative(rootDir, fullPath);

    // Filter out node_modules, dist, git configuration, and generic lockfiles/caches
    if (
      file === 'node_modules' ||
      file === '.git' ||
      file === 'dist' ||
      file === '.npm' ||
      file === '.cache' ||
      file === 'package-lock.json' ||
      file === '.parcel-cache' ||
      (file.startsWith('.') && file !== '.env.example' && file !== '.gitignore')
    ) {
      continue;
    }

    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      walkDir(fullPath, zip, rootDir);
    } else if (stat.isFile()) {
      const fileData = fs.readFileSync(fullPath);
      zip.file(relPath, fileData);
    }
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // API Endpoint to download the entire workspace project directory
  app.get("/api/download-workspace", async (req, res) => {
    try {
      console.log("Packaging complete project workspace into ZIP file...");
      const zip = new JSZip();
      const rootDir = process.cwd();
      walkDir(rootDir, zip, rootDir);

      const zipBuffer = await zip.generateAsync({ type: "nodebuffer" });
      
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename=lucky-kingdom-complete-project.zip');
      res.send(zipBuffer);
    } catch (err: any) {
      console.error("ZIP Generation Failed on server:", err);
      res.status(500).json({ error: "Failed to bundle workspace", message: err.message });
    }
  });

  // Vite development vs production server integration
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on port http://localhost:${PORT}`);
  });
}

startServer();
