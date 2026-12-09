require("dotenv").config();
const server = require("./server");

if (require.main === module) {
    server.listen(3000, () => {
        console.log("Server running on port 3000");
    });
}