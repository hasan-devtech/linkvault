const http = require("node:http");
const { getLink, saveLink } = require("../src/services/linkService")
async function handleRequest(req, res) {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    if (req.method === "GET" && req.url === "/health") {
        res.statusCode = 200;
        res.end(JSON.stringify({
            status: "ok"
        }))
    }
    else if (req.url === "/links") {
        if (req.method === "POST") {
            let body = "";
            req.on("data", (chunk) => {
                body += chunk;
            })
            req.on("end", async () => {
                let content = "";
                try {
                    content = JSON.parse(body);
                }
                catch (error) {
                    res.statusCode = 400;
                    res.end(JSON.stringify({
                        "message": "Invlaid JSON"
                    }))
                    return;
                }
                if (typeof content !== "object" || Array.isArray(content) || content === null) {
                    res.statusCode = 400;
                    res.end(JSON.stringify({
                        "message": "Invlaid JSON"
                    }))
                    return;
                }
                if (typeof content.url !== "string" || content.url.trim() === "") {
                    res.statusCode = 422;
                    res.end(JSON.stringify({
                        "message": "Unprocessiple content"
                    }))
                    return;
                }
                let parsed;
                try {
                    parsed = new URL(content.url);
                } catch (error) {
                    res.statusCode = 422;
                    res.end(JSON.stringify({
                        "message": "Unprocessiple content"
                    }))
                    return;
                }
                const protocol = parsed.protocol;
                if (protocol !== "https:" && protocol !== "http:") {
                    res.statusCode = 422;
                    res.end(JSON.stringify({
                        "message": "Invlaid protocol"
                    }))
                    return;
                }
                let result;
                try {
                    result = await saveLink(content.url);
                } catch (error) {
                    res.statusCode = 500;
                    res.end(JSON.stringify({
                        "message": "Internal Server Error"
                    }));
                    return;
                }
                if (result === null) {
                    res.statusCode = 500;
                    res.end(JSON.stringify({
                        "message": "Internal Server Error"
                    }));
                    return;
                }
                res.statusCode = 201;
                res.end(JSON.stringify({
                    "originalUrl": content.url,
                    "shortCode": result.short_code,
                }))
            })
        }
        else {
            res.statusCode = 404;
            res.end(JSON.stringify({
                "message": "Not found"
            }))
        }
    }
    else if (req.method === "GET" && /^\/[0-9a-f]{8}$/.test(req.url)) {
        let shortCode = req.url.slice(1);
        let result;
        try {
            result = await getLink(shortCode);
        } catch (error) {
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
        res.statusCode = 404;
        res.end(JSON.stringify({
            message: "Not found"
        }))
    }
}
const server = http.createServer(handleRequest);

module.exports = server;