// Builds ekhata-sahayak-extension.zip with only the files Chrome needs.
import { execFileSync } from "node:child_process";
execFileSync("zip", ["-r", "-q", "ekhata-sahayak-extension.zip", "manifest.json", "src", "icons"], { stdio: "inherit" });
console.log("Wrote ekhata-sahayak-extension.zip");
