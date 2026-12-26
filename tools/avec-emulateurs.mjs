// Lance un script avec les émulateurs Firebase (comptes et base d'essai), puis les arrête.
// Usage : node tools/avec-emulateurs.mjs tools/parcours.mjs [options du script]
import { spawnSync } from "node:child_process";
const script = `node ${process.argv.slice(2).join(" ")}`;
const r = spawnSync(`npx -y firebase-tools@latest emulators:exec --only auth,firestore "${script}"`, { stdio: "inherit", shell: true });
process.exitCode = r.status ?? 1;
