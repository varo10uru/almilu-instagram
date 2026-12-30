// ===========================================================================
// HISTORIA DE FECHAS LIBRES, SOLA TODOS LOS DÍAS (pedido del 30/12/2026)
//
// La Mac arma el video a las 8:00 (web/instagram/historias/fechas-libres/
// diaria.sh), con el calendario real y música electrónica pegada, y lo deja en
// https://almilu-historia.pages.dev. Esto lo baja y lo publica como historia
// en Instagram y en la página de Facebook, una vez por día, desde las 10:00.
// Si el video de hoy no está (la Mac apagada), no publica nada: nunca sale uno
// de otro día. Lo que salió queda en historias.json.
//
// Uso:  node scripts/historia-diaria.mjs [--simular]
// Para pausarla: gh variable set HISTORIA_DIARIA --body no -R varo10uru/almilu-instagram
// ===========================================================================

import { readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RAIZ, horaUY, hoyUY } from './comun.mjs';
import { prepararContenedor, publicarContenedor } from './instagram.mjs';
import { facebookPrendido, publicarEnFacebook } from './facebook.mjs';

const DESDE = '10:00';
const HASTA = '22:30';
const RUTA = join(RAIZ, 'historias.json');
const simular = process.argv.includes('--simular');
const fecha = hoyUY();
const ahora = horaUY();

const historias = JSON.parse(await readFile(RUTA, 'utf8').catch(() => '[]'));
const guardar = () => writeFile(RUTA, JSON.stringify(historias.slice(-90), null, 2) + '\n');
let hoy = historias.find((h) => h.fecha === fecha);

if (!simular){
  if (process.env.HISTORIA_DIARIA === 'no'){ console.log('Historia diaria en pausa.'); process.exit(0); }
  if (ahora < DESDE || ahora > HASTA){ console.log(`Historia diaria: sale de ${DESDE} a ${HASTA}.`); process.exit(0); }
  if (hoy?.instagram && (hoy.facebook || !facebookPrendido())){ console.log('Historia diaria: la de hoy ya salió.'); process.exit(0); }
}

// Si el archivo no existe, Pages contesta con la página en HTML: se mira el tipo.
const r = await fetch(`https://almilu-historia.pages.dev/fechas-${fecha}.mp4`);
if (!r.ok || !/^video\//.test(r.headers.get('content-type') || '')){
  console.log(`Historia diaria: todavía no está el video del ${fecha}.`);
  process.exit(0);
}
const video = join(tmpdir(), `fechas-${fecha}.mp4`);
await writeFile(video, Buffer.from(await r.arrayBuffer()));

let fallas = 0;
if (simular || !hoy?.instagram){
  try {
    const contenedor = await prepararContenedor({ tipo: 'historia-video', video });
    if (simular) console.log(`Historia diaria: Instagram la aceptó (${contenedor}). No se publicó: es una simulación.`);
    else {
      const { id } = await publicarContenedor(contenedor);
      hoy = { fecha, instagram: id, publicada: new Date().toISOString() };
      historias.push(hoy);
      await guardar();
      console.log(`Historia diaria: publicada en Instagram (${id}).`);
    }
  } catch (e){ fallas++; console.error(`✗ historia diaria en Instagram: ${e.message}`); }
}
if (facebookPrendido() && (simular || (hoy?.instagram && !hoy.facebook))){
  try {
    const f = await publicarEnFacebook({ tipo: 'historia-video', video, simular });
    if (simular) console.log('Historia diaria: Facebook la aceptó. No se publicó: es una simulación.');
    else { hoy.facebook = f.id; await guardar(); console.log(`Historia diaria: publicada en Facebook (${f.id}).`); }
  } catch (e){ fallas++; console.error(`✗ historia diaria en Facebook: ${e.message}`); }
}
if (fallas) process.exit(1);
