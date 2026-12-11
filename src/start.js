require("dotenv").config();
const server = require("./server");
const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? "127.0.0.1";
if (!Number.isSafeInteger(PORT) || PORT < 1 || PORT > 65535) {
    throw new Error(
        `Invalid PORT configuration: ${process.env.PORT}`
    );
}
if (require.main === module) {
    server.listen(PORT, HOST, () => {
        console.log(`Server listening on http://${HOST}:${PORT}`);
    });
}