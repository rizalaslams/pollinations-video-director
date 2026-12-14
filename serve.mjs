#!/usr/bin/env node
// Local server for the Video Director UI: serves /public, accepts one run at
// a time, and streams pipeline steps to the page over SSE. The API key stays
// server-side (env POLLINATIONS_API_KEY, else ~/.pollinations/credentials.json)
// and is never sent to the page.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { direct, keyOf } from "./director.mjs";

const root = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(root, "public");
const PORT = Number(process.env.PORT ?? 8787);

let run = null; // { prompt, opts } while busy

const keyFromFile = () => {
    try {
        const raw = readFileSync(path.join(process.env.HOME ?? "", ".pollinations", "credentials.json"), "utf8");
        const j = JSON.parse(raw);
        return j.api_key ?? j.key ?? Object.values(j).find((v) => typeof v === "string" && v.startsWith("sk_"));
    } catch {
        return null;
    }
};

const state = { busy: false, log: "", board: null, job: null, video: null, error: null };
const emit = (patch) => {
    Object.assign(state, patch);
};

const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");

    if (url.pathname === "/api/state" && req.method === "GET") {
        res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
        res.end(JSON.stringify(state));
        return;
    }

    if (url.pathname === "/api/run" && req.method === "POST") {
        if (run) {
            res.writeHead(409, { "content-type": "application/json" });
            res.end(JSON.stringify({ error: "A job is already running on this ticket." }));
            return;
        }
        let body = "";
        req.on("data", (d) => (body += d));
        req.on("end", async () => {
            let input;
            try {
                input = JSON.parse(body || "{}");
            } catch {
                res.writeHead(400, { "content-type": "application/json" });
                res.end(JSON.stringify({ error: "Invalid JSON body." }));
                return;
            }
            const prompt = String(input.prompt ?? "").trim();
            if (!prompt) {
                res.writeHead(400, { "content-type": "application/json" });
                res.end(JSON.stringify({ error: "Give the director a prompt." }));
                return;
            }
            // A signed-in visitor bills their own balance for this run only;
            // the key is never stored or logged. Without sign-in the lab
            // falls back to its server-side key.
            const visitorKey =
                typeof input.key === "string" && input.key.startsWith("sk_")
                    ? input.key
                    : null;
            const opts = {
                scenes: Math.min(Math.max(Number(input.scenes ?? 3), 1), 6),
                mode: input.mode === "veo" ? "veo" : "kenburns",
                narrate: input.narrate !== false,
                key: visitorKey ?? keyOf(process.env.POLLINATIONS_API_KEY) ?? keyFromFile(),
                outDir: path.join(root, "out", Date.now().toString(36)),
                onStep: (step) => emit({ log: step, error: null }),
                onBoard: (b) => emit({ board: b, job: path.basename(opts.outDir) }),
            };
            run = { prompt };
            emit({ busy: true, log: "handing the prompt to the lab…", board: null, job: null, video: null, error: null });
            res.writeHead(202, { "content-type": "application/json" });
            res.end(JSON.stringify({ started: true }));
            try {
                const { board, final } = await direct(prompt, opts);
                const job = path.basename(path.dirname(final));
                emit({
                    busy: false,
                    board,
                    job,
                    video: `/api/out/${job}/${path.basename(final)}`,
                    log: "",
                });
            } catch (err) {
                emit({ busy: false, error: String(err.message ?? err) });
            } finally {
                run = null;
            }
        });
        return;
    }

    if (url.pathname.startsWith("/api/out/") && (req.method === "GET" || req.method === "HEAD")) {
        // /api/out/<jobdir>/<file> — both segments are plain basenames.
        const segs = url.pathname.split("/").filter(Boolean).slice(2);
        const file =
            segs.length === 2 &&
            /^[a-z0-9]+$/i.test(segs[0]) &&
            !segs[1].includes("/") &&
            !segs[1].includes("..")
                ? path.join(root, "out", segs[0], segs[1])
                : null;
        if (!file) {
            res.writeHead(404);
            res.end();
            return;
        }
        try {
            const data = await readFile(file);
            res.writeHead(200, {
                "content-type": file.endsWith(".mp4")
                    ? "video/mp4"
                    : file.endsWith(".jpg")
                      ? "image/jpeg"
                      : "application/octet-stream",
                "cache-control": "no-store",
            });
            res.end(data);
        } catch {
            res.writeHead(404);
            res.end();
        }
        return;
    }

    const file = url.pathname === "/" ? "/index.html" : url.pathname;
    const safe = path.normalize(path.join(PUBLIC, file));
    if (!safe.startsWith(PUBLIC)) {
        res.writeHead(403);
        res.end();
        return;
    }
    try {
        const data = await readFile(safe);
        res.writeHead(200, {
            "content-type": safe.endsWith(".css")
                ? "text/css"
                : safe.endsWith(".js")
                  ? "text/javascript"
                  : safe.endsWith(".svg")
                    ? "image/svg+xml"
                    : "text/html; charset=utf-8",
        });
        res.end(data);
    } catch {
        res.writeHead(404);
        res.end();
    }
});

server.listen(PORT, () => {
    const hasKey = Boolean(keyOf(process.env.POLLINATIONS_API_KEY) ?? keyFromFile());
    console.log(`Video Director UI → http://localhost:${PORT}  (key: ${hasKey ? "found" : "MISSING — set POLLINATIONS_API_KEY"})`);
});
