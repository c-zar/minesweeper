import express, { Request, Response } from "express";
import { join } from "path";
import { fileURLToPath } from "url";

// __dirname workaround for ESM
const __dirname = fileURLToPath(new URL('.', import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

// Serve static files from the SvelteKit build directory
app.use(express.static(join(__dirname, "../frontend/build")));

// Fallback to index.html for SPA
app.get("/", (req: Request, res: Response) => {
    res.sendFile(join(__dirname, "../frontend/build", "index.html"));
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});