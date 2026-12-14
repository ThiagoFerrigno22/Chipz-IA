import { randomBytes } from 'node:crypto';
import { writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { PUBLIC_PORT, base32Encode, loadPublicConfig, publicOrigin } from './server-public.mjs';

const file = new URL('./public-access.json', import.meta.url);
const temporary = new URL('./public-access.json.tmp', import.meta.url);
const prompt = createInterface({ input: process.stdin, output: process.stdout });
try {
  let current;
  try { current = loadPublicConfig(new URL('.', import.meta.url)); }
  catch { console.log('Configuracao invalida. Troque ou desative a entrada publica.'); current = {}; }
  console.log(current?.origin ? `Entrada configurada para ${current.origin}.` : 'Entrada publica desativada.');
  console.log(`Porta local do proxy: 127.0.0.1:${PUBLIC_PORT}.`);
  const action = (await prompt.question('[A]tivar ou trocar configuracao, [D]esativar, [Enter] sair: ')).trim().toUpperCase();
  if (action === 'A') {
    const origin = publicOrigin((await prompt.question('Origem HTTPS exata: ')).trim());
    if (await prompt.question('Digite ATIVAR para salvar a configuracao: ') === 'ATIVAR') {
      const secret = base32Encode(randomBytes(20));
      writeFileSync(temporary, JSON.stringify({ origin, secret })+'\n', { mode: 0o600 });
      try { renameSync(temporary, file); }
      finally { try { unlinkSync(temporary); } catch (error) { if (error.code !== 'ENOENT') throw error; } }
      console.log('Configuracao salva. Feche esta janela e reinicie a Chipz.');
    }
  } else if (action === 'D' && current &&
      await prompt.question('Digite DESATIVAR para remover a configuracao: ') === 'DESATIVAR') {
    unlinkSync(file);
    console.log('Reinicie a Chipz para fechar a porta. Desative o proxy externo tambem.');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  prompt.close();
}
