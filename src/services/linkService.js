
const generateShortCode = require("../utils/generateShortCode");
const linkRepository = require("../repositories/linkRepository");

const MAX_INSERT_ATTEMPTS = 4;
async function saveLink(originalUrl) {
    for (let attempt = 1; attempt <= MAX_INSERT_ATTEMPTS; attempt++) {
        const shortCode = generateShortCode();
        const result = await linkRepository.insertLink(originalUrl, shortCode);
        if (result !== null) {
            return result;
        }
    }
    throw new Error(
        "Failed to generate a unique short code after maximum attempts"
    );
}

async function getLink(shortCode) {
    return await linkRepository.findByShortCode(shortCode);
}

module.exports = {
    saveLink,
    getLink
};
