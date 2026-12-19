// Zveřejní stejný schválený tiskový materiál také pod názvem používaným v menu.
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
fs.copyFileSync(path.join(root, "zadrzet-vodu-nad-jezerami.pdf"), path.join(root, "pro-zastupitele.pdf"));
