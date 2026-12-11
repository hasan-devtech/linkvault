const path = require("node:path");
require("dotenv").config({
    path: path.join(__dirname, "../.env.test")
});
if (process.env.PGDATABASE !== "linkvault_test") {
    throw new Error("Tests must use linkvault_test database");
}
const linkRepository = require("./repositories/linkRepository");
const generate = require("../src/utils/generateShortCode")
const assert = require("node:assert/strict");
const server = require("./server");
const { before, after, test } = require("node:test");
const pool = require("./db");
const createdShortCodes = new Set();
let baseUrl;

before(async () => {
    const HOST = "127.0.0.1";
    const PORT = 0;
    await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(PORT, HOST, () => {
            server.removeListener("error", reject);
            resolve();
        });
    });
    const { port } = server.address();
    baseUrl = `http://${HOST}:${port}`;
});

after(async () => {
    try {
        if (server.listening) {
            await new Promise((resolve, reject) => {
                server.close((error) => {
                    if (error) return reject(error);
                    resolve();
                });
            });
        }
        for (const shortCode of createdShortCodes) {
            await pool.query(
                "DELETE FROM public.links WHERE short_code = $1",
                [shortCode]
            );
        }
    } finally {
        await pool.end();
    }
});


test("test the end point /health", async () => {
    const response = await fetch(`${baseUrl}/health`);
    const content = await response.json();
    assert.equal(response.status, 200);
    assert.deepEqual(content, {
        status: "ok"
    });
})

test("test the end point /links", async () => {
    const data = {
        "url": "https://example.com/article"
    };
    const response = await fetch(`${baseUrl}/links`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(data)
    }
    );
    const content = await response.json();
    if (response.status === 201 && typeof content.shortCode === "string") {
        createdShortCodes.add(content.shortCode);
    }
    assert.equal(response.status, 201);
    assert.equal(content.originalUrl, data.url);
    assert.equal(typeof content.shortCode, "string");
    assert.equal(content.shortCode.length, 8);
    assert.match(content.shortCode, /^[0-9a-f]{8}$/);
    const result = await linkRepository.findByShortCode(content.shortCode);
    assert.equal(content.originalUrl, result.original_url);

})
test("test the validation 422 end point /links", async () => {
    const data = {
        "url": "hello world"
    };
    const response = await fetch(`${baseUrl}/links`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(data)
    }
    );
    assert.equal(response.status, 422);
})


test("GET /:shortCode redirects to original URL", async () => {
    const data = {
        "url": "https://example.com/article"
    }
    const response = await fetch(`${baseUrl}/links`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(data)
    })
    const content = await response.json();
    if (response.status === 201 && typeof content.shortCode === "string") {
        createdShortCodes.add(content.shortCode);
    }
    const shortCode = content.shortCode;
    const response2 = await fetch(`${baseUrl}/${shortCode}`, {
        redirect: "manual"
    });
    assert.equal(response2.status, 302);
    assert.equal(
        response2.headers.get("location"),
        data.url
    );
});

test("repositries handle duplicated short codes", async () => {
    const shortCode = generate();
    const first = await linkRepository.insertLink("https://example.com/first", shortCode);
    assert.notEqual(first, null);
    createdShortCodes.add(shortCode);
    const second = await linkRepository.insertLink("https://example.com/first", shortCode);
    assert.equal(second, null);
});



test("POST /links should enforce the request body size limit", async (t) => {
    const testCases = [
        { size: 500, expectedStatus: 201 },
        { size: 10239, expectedStatus: 201 },
        { size: 10240, expectedStatus: 201 },
        { size: 10241, expectedStatus: 413 },
        { size: 20480, expectedStatus: 413 },
    ];
    for (const { size, expectedStatus } of testCases) {
        await t.test(`${size} bytes should return ${expectedStatus}`, async () => {
            const payload = {
                url: "https://example.com/",
                padding: "",
            };
            const initialSize = Buffer.byteLength(
                JSON.stringify(payload),
                "utf8"
            );
            payload.padding = "a".repeat(size - initialSize);
            const body = JSON.stringify(payload);
            assert.equal(Buffer.byteLength(body, "utf8"), size);
            const response = await fetch(`${baseUrl}/links`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body,
                signal: AbortSignal.timeout(5000),
            });
            const data = await response.json();
            if (response.status === 201 &&
                typeof data.shortCode === "string") {
                createdShortCodes.add(data.shortCode);
            }
            assert.equal(response.status, expectedStatus);
            if (expectedStatus === 413) {
                assert.equal(data.message, "Request body too large");
            } else {
                assert.equal(data.originalUrl, payload.url);
                assert.match(data.shortCode, /^[0-9a-f]{8}$/);
            }
        });
    }
});

test("API rejects unsupported HTTP methods", async (t) => {
    const testCases = [
        { method: "GET", path: "/links", allow: "POST" },
        { method: "DELETE", path: "/links", allow: "POST" },
        { method: "POST", path: "/health", allow: "GET" },
        { method: "PUT", path: "/health", allow: "GET" },
        { method: "POST", path: "/aabb1234", allow: "GET" },
    ];
    for (const {
        method: requestMethod,
        path: endPoint,
        allow
    } of testCases) {
        await t.test(`${requestMethod} ${endPoint} should return 405`, async () => {
            const response = await fetch(`${baseUrl}${endPoint}`, {
                method: requestMethod,
            });
            const content = await response.json();
            assert.equal(response.status, 405);
            assert.equal(response.headers.get("Allow"), allow);
            assert.equal(content.message, "Method Not Allowed");
        });
    }
});


test("POST /links validates Content-Type", async (t) => {
    const testCases = [
        { contentType: "application/json", expectedStatus: 201 },
        { contentType: "Application/JSON", expectedStatus: 201 },
        { contentType: "application/json; charset=utf-8", expectedStatus: 201 },
        { contentType: "text/plain", expectedStatus: 415 },
        { contentType: "application/xml", expectedStatus: 415 },
        { contentType: "application/json-invalid", expectedStatus: 415 },
        { contentType: null, expectedStatus: 415 },
    ];
    for (const { contentType, expectedStatus } of testCases) {
        await t.test(
            `${contentType ?? "Missing Content-Type"} should return ${expectedStatus}`,
            async () => {
                const headers = {};
                if (contentType !== null) {
                    headers["Content-Type"] = contentType;
                }
                const payload = {
                    url: "https://example.com/article"
                };
                const response = await fetch(`${baseUrl}/links`, {
                    method: "POST",
                    headers,
                    body: Buffer.from(JSON.stringify(payload), "utf8"),
                    signal: AbortSignal.timeout(5000),
                });
                const content = await response.json();
                if (
                    response.status === 201 &&
                    typeof content.shortCode === "string"
                ) {
                    createdShortCodes.add(content.shortCode);
                }
                assert.equal(response.status, expectedStatus);
                if (expectedStatus === 415) {
                    assert.equal(
                        content.message,
                        "Unsupported Media Type"
                    );
                } else {
                    assert.equal(content.originalUrl, payload.url);
                    assert.match(content.shortCode, /^[0-9a-f]{8}$/);
                }
            }
        );
    }
});