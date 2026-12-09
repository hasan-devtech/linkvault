const { randomBytes } = require("node:crypto");

function generateShortCode() {
    return randomBytes(4).toString("hex");
}

module.exports = generateShortCode;