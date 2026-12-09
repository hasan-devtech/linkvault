
const { test } = require("node:test");
const assert = require("node:assert/strict");

const linkRepository = require("../repositories/linkRepository");
const { saveLink } = require("./linkService");

test("saveLink retries after a collision", async (t) => {
    let attempts = 0;
    const insertMock = t.mock.method(
        linkRepository,
        "insertLink",
        async (originalUrl, shortCode) => {
            attempts++;
            if (attempts === 1) {
                return null;
            }
            return {
                original_url: originalUrl,
                short_code: shortCode
            };
        }
    );
    const result = await saveLink("https://example.com/article");
    assert.equal(result.original_url, "https://example.com/article");
    assert.match(result.short_code, /^[0-9a-f]{8}$/);
    assert.equal(insertMock.mock.callCount(), 2);
});
test("saveLink throws after four collisions", async (t) => {
    const insertMock = t.mock.method(
        linkRepository,
        "insertLink",
        async () => {
            return null;
        }
    )
    await assert.rejects(saveLink("https://example.com/article"), /Failed to generate a unique short code/);
    assert.equal(insertMock.mock.callCount(), 4);
});


test("saveLink propagates database errors", async (t) => {
    const insertMock = t.mock.method(
        linkRepository,
        "insertLink",
        async () => {
            throw new Error("Database connection failed");
        }
    )
    await assert.rejects(saveLink("https://example.com/article"), /Database connection failed/);
    assert.equal(insertMock.mock.callCount(), 1);
});
