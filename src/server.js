const http = require("node:http");
const { getLink, saveLink } = require("../src/services/linkService");
const MAX_BODY_SIZE = 10 * 1024;
async function handleRequest(req, res) {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    if (req.url === "/health") {
        if (req.method === "GET") {
            res.statusCode = 200;
            res.end(JSON.stringify({
                status: "ok"
            }));
        }
        else {
            res.statusCode = 405;
            res.setHeader("Allow", "GET");
            res.end(JSON.stringify({
                "message": "Method Not Allowed"
            }));
        }
    }
    else if (req.url === "/links") {
        if (req.method === "POST") {
            const contentType = req.headers["content-type"] ?? null;
            if (contentType === null || contentType.split(";")[0].toLowerCase().trim() !== "application/json") {
                res.statusCode = 415;
                res.end(JSON.stringify({
                    "message": "Unsupported Media Type"
                }));
                return;
            }
            const chunks = [];
            let size = 0;
            let isRejected = false;
            req.on("data", (chunk) => {
                if (isRejected) {
                    return;
                }
                size += chunk.length;
                if (size > MAX_BODY_SIZE) {
                    isRejected = true;
                    res.statusCode = 413;
                    res.end(JSON.stringify({
                        message: "Request body too large"
                    }));
                    return;
                }
                chunks.push(chunk);
            });
            req.on("error", (error) => {
                isRejected = true;
                chunks.length = 0;
                console.error("[POST /links] Request stream failed", {
                    name: error.name,
                    code: error.code
                });
            });
            req.on("end", async () => {
                if (isRejected) {
                    return;
                }
                const rawBody = Buffer.concat(chunks).toString("utf8");
                let content;
                try {
                    content = JSON.parse(rawBody);
                }
                catch (error) {
                    res.statusCode = 400;
                    res.end(JSON.stringify({
                        "message": "Invalid JSON"
                    }))
                    return;
                }
                if (typeof content !== "object" || Array.isArray(content) || content === null) {
                    res.statusCode = 400;
                    res.end(JSON.stringify({
                        "message": "Invalid JSON"
                    }))
                    return;
                }
                if (typeof content.url !== "string" || content.url.trim() === "") {
                    res.statusCode = 422;
                    res.end(JSON.stringify({
                        "message": "Unprocessable content"
                    }))
                    return;
                }
                let parsed;
                try {
                    parsed = new URL(content.url);
                } catch (error) {
                    res.statusCode = 422;
                    res.end(JSON.stringify({
                        "message": "Unprocessable content"
                    }))
                    return;
                }
                const protocol = parsed.protocol;
                if (protocol !== "https:" && protocol !== "http:") {
                    res.statusCode = 422;
                    res.end(JSON.stringify({
                        "message": "Invalid protocol"
                    }))
                    return;
                }
                let result;
                try {
                    result = await saveLink(parsed.href);
                } catch (error) {
                    console.error("[POST /links] saveLink failed", {
                        name: error.name,
                        code: error.code
                    });
                    res.statusCode = 500;
                    res.end(JSON.stringify({
                        "message": "Internal Server Error"
                    }));
                    return;
                }
                res.statusCode = 201;
                res.end(JSON.stringify({
                    "originalUrl": result.original_url,
                    "shortCode": result.short_code,
                }))
            })
        }
        else {
            res.statusCode = 405;
            res.setHeader("Allow", "POST");
            res.end(JSON.stringify({
                "message": "Method Not Allowed"
            }));
        }
    }
    else if (/^\/[0-9a-f]{8}$/.test(req.url)) {
        if (req.method === "GET") {
            let shortCode = req.url.slice(1);
            let result;
            try {
                result = await getLink(shortCode);
            } catch (error) {
                console.error("[GET /:shortCode] getLink failed", {
                    name: error.name,
                    code: error.code
                });
                res.statusCode = 500;
                res.end(JSON.stringify({
                    "message": "Internal Server Error"
                }));
                return;
            }
            if (result === null) {
                res.statusCode = 404;
                res.end(JSON.stringify({
                    "message": "Not found"
                }))
                return;
            }
            res.statusCode = 302;
            res.setHeader("Location", `${result.original_url}`);
            res.end();
        }
        else {
            res.statusCode = 405;
            res.setHeader("Allow", "GET");
            res.end(JSON.stringify({
                "message": "Method Not Allowed"
            }));
        }
    }
    else {
        res.statusCode = 404;
        res.end(JSON.stringify({
            message: "Not found"
        }))
    }
}
const server = http.createServer(handleRequest);

module.exports = server;