const path = require("node:path");
require("dotenv").config({
    path: path.join(__dirname, "../.env.test")
});
if (process.env.PGDATABASE !== "linkvault_test") {
    throw new Error("Tests must use linkvault_test database");
}
const linkRepository = require("./repositories/linkRepository");
const  generate  = require("../src/utils/generateShortCode")
const assert = require("node:assert/strict");
const server = require("./server");
const { before, after, test } = require("node:test");
const pool = require("./db");
const createdShortCodes = new Set();
before(async () => {
    let onError;
    const ready = new Promise((resolve, reject) => {
        onError = (error) => {
            reject(error);
        }
        server.once("error", onError);
        server.listen(0, () => {
            console.log("The test server running on port", server.address().port);
            resolve()
        })
    })
    try {
        await ready;
    }
    finally {
        server.removeListener("error", onError);
    }
})

after(async () => {
    await new Promise((resolve, reject) => {
        server.close((error) => {
            if (error) return reject(error);
            resolve();
        });
    });
    try {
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
    const response = await fetch(`http://localhost:${server.address().port}/health`);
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
    const response = await fetch(`http://localhost:${server.address().port}/links`, {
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
    const response = await fetch(`http://localhost:${server.address().port}/links`, {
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
    const response = await fetch(`http://localhost:${server.address().port}/links`, {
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
    const response2 = await fetch(`http://localhost:${server.address().port}/${shortCode}`, {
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
    assert.notEqual(first,null);
    createdShortCodes.add(shortCode);
    const second = await linkRepository.insertLink("https://example.com/first", shortCode);
    assert.equal(second,null);
})

