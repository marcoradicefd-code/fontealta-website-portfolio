// Scarica Satoshi da Fontshare. La licenza ITF FFL (FFL.txt, sezione 02) vieta di
// ridistribuire i file del font, quindi non stanno nel repo: chi clona ne prende la
// propria copia da Fontshare. Il sito resta self-hosted, come permette la sezione 01.
// shortcut: usa il comando `unzip` (c'è su macOS e su ubuntu-latest), sostituirlo se serve altrove.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const URL_ZIP = "https://api.fontshare.com/v2/fonts/download/satoshi";
const DENTRO_ZIP = "Satoshi_Complete/Fonts/WEB/fonts/";
// Impronte dei file in uso: se Fontshare pubblica una versione diversa lo script si ferma,
// perché il manifest della tavola (scripts/officina-tavola.test.ts) le ricontrolla.
const IMPRONTE = {
  "Satoshi-Variable.woff2": "e739aff9b4d02c264341d6d4872edcda28e79373aeda936f659566a1cd3eb47f",
  "Satoshi-VariableItalic.woff2":
    "e7b4e0ec5fbb156df444371d62c3506fe6256db6ffb55c4982dddbb44e2de351",
};
const DESTINAZIONI = [
  ["Satoshi-Variable.woff2", "src/app/fonts"],
  ["Satoshi-VariableItalic.woff2", "src/app/fonts"],
  ["Satoshi-Variable.woff2", "public/officina-tavola/fonts"],
  ["Satoshi-Variable.woff2", "tavola/build/fonts"],
];

const sha = (dati) => createHash("sha256").update(dati).digest("hex");
const giusto = (file, cartella) => {
  const p = path.join(cartella, file);
  return existsSync(p) && sha(readFileSync(p)) === IMPRONTE[file];
};

const mancanti = DESTINAZIONI.filter(([file, cartella]) => !giusto(file, cartella));
if (mancanti.length === 0) process.exit(0);

const risposta = await fetch(URL_ZIP);
if (!risposta.ok) throw new Error(`Fontshare ha risposto ${risposta.status} a ${URL_ZIP}`);
const temp = mkdtempSync(path.join(tmpdir(), "satoshi-"));
try {
  const zip = path.join(temp, "satoshi.zip");
  writeFileSync(zip, Buffer.from(await risposta.arrayBuffer()));
  for (const [file, cartella] of mancanti) {
    const dati = execFileSync("unzip", ["-p", zip, DENTRO_ZIP + file], {
      maxBuffer: 16 * 1024 * 1024,
    });
    if (sha(dati) !== IMPRONTE[file])
      throw new Error(
        `${file}: Fontshare ha pubblicato una versione diversa, aggiornare IMPRONTE e il manifest`,
      );
    mkdirSync(cartella, { recursive: true });
    writeFileSync(path.join(cartella, file), dati);
    console.log(`Satoshi scaricato da Fontshare: ${path.join(cartella, file)}`);
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
