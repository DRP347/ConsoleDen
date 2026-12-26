import {readFileSync, readdirSync, mkdirSync, writeFileSync} from "node:fs";
const files = readdirSync("customer").filter(name => /^part-\d+$/.test(name)).sort();
if (files.length !== 21) throw Error("Incomplete customer website");
const site = Buffer.concat(files.map(name => readFileSync("customer/" + name)));
if (!site.toString("utf8").trimEnd().endsWith("</html>")) throw Error("Incomplete customer website");
mkdirSync("public", {recursive: true});
writeFileSync("public/index.html", site);
