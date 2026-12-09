import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

// Logo do ticker irmão (item 74): classes da mesma empresa (PETR3/PETR4)
// compartilham a logo, sem precisar cadastrar a mesma foto duas vezes.
// Segue o padrão de tests/test_catalog.mjs: executa só o trecho de logos
// de assets/app.js num contexto com neonRows mockado.

const src = readFileSync(new URL('../assets/app.js', import.meta.url), 'utf8');
const code = src.slice(src.indexOf('const neonLogoCache='), src.indexOf('const fiiTaxonomy='));

function makeContext(rows) {
  const calls = [];
  const context = {
    config: {logoSourcePriority: ['google_drive', 'google_drive_cache', 'neon_cache', 'logo_dev']},
    neonRows: async (view, params) => {
      calls.push({view, params});
      if (view === 'logos') return rows;
      return [];
    },
  };
  vm.createContext(context);
  vm.runInContext(code, context);
  return {context, calls};
}

const petr4Row = {ticker: 'PETR4', logo_url: 'https://drive.google.com/petr4', fonte: 'google_drive', status: 'ativo', public_image_url: null, verified_public: false};
const bbas3Row = {ticker: 'BBAS3', logo_url: 'https://drive.google.com/bbas3', fonte: 'google_drive', status: 'ativo', public_image_url: null, verified_public: false};

// `localDriveLogo` é `const` no trecho avaliado: vira binding léxico do
// contexto vm, não propriedade dele. Acessar via runInContext; as funções
// declaradas (logoSiblingTickers, logoCandidates, neonLogos) são globais.
const evalLogo = (expr, context) => vm.runInContext(expr, context);

// 1. Logo local empacotada: PETR3 usa o arquivo da PETR4, sem duplicar a foto.
{
  const {context} = makeContext([]);
  assert.equal(evalLogo('localDriveLogo("PETR3","stock")', context), './assets/logos/PETR4.png');
  assert.equal(evalLogo('localDriveLogo("PETR4","stock")', context), './assets/logos/PETR4.png');
}

// 2. Regra genérica da raiz B3: BBAS4 herda o arquivo da BBAS3.
{
  const {context} = makeContext([]);
  assert.equal(evalLogo('localDriveLogo("BBAS4","stock")', context), './assets/logos/BBAS3.png');
  // Arrays criados dentro do vm têm outro protótipo: espalhar para o realm
  // principal antes do deepEqual, senão o assert estrito rejeita.
  assert.deepEqual([...context.logoCandidates('PETR3', 'stock').slice(0, 2)], ['PETR3', 'PETR4']);
}

// 3. FII não herda logo de outro ticker: cada cota tem a sua.
{
  const {context} = makeContext([]);
  assert.equal(evalLogo('localDriveLogo("MXRF11","fii")', context), null);
  assert.deepEqual([...context.logoSiblingTickers('MXRF11', 'fii')], []);
  assert.deepEqual([...context.logoCandidates('MXRF11', 'fii')], ['MXRF11']);
}

// 4. Sem linha para o ticker nem para os irmãos, volta null —
// mas a consulta ao Neon inclui os irmãos do ticker pedido.
{
  const {context, calls} = makeContext([petr4Row, bbas3Row]);
  const logos = await context.neonLogos(['FAKE3', 'FAKE4'], 'stock');
  assert.equal(logos[0], null);
  assert.equal(logos[1], null);
  // A consulta ao Neon inclui os irmãos do ticker pedido.
  assert.match(calls[0].params.ticker, /FAKE4/);
}

// 5. Via Neon, irmão genérico: FAKE3 herda a linha da FAKE4.
{
  const fake4Row = {ticker: 'FAKE4', logo_url: 'https://drive.google.com/fake4', fonte: 'google_drive', status: 'ativo', public_image_url: null, verified_public: false};
  const {context} = makeContext([fake4Row]);
  const logos = await context.neonLogos(['FAKE3'], 'stock');
  assert.equal(logos[0], 'https://drive.google.com/fake4');
}

// 6. Linha própria vence a do irmão.
{
  const fake3Row = {ticker: 'FAKE3', logo_url: 'https://drive.google.com/fake3-propria', fonte: 'google_drive', status: 'ativo', public_image_url: null, verified_public: false};
  const fake4Row = {ticker: 'FAKE4', logo_url: 'https://drive.google.com/fake4', fonte: 'google_drive', status: 'ativo', public_image_url: null, verified_public: false};
  const {context} = makeContext([fake3Row, fake4Row]);
  const logos = await context.neonLogos(['FAKE3'], 'stock');
  assert.equal(logos[0], 'https://drive.google.com/fake3-propria');
}

// 7. FII via Neon também não herda: sem linha própria, volta null.
{
  const {context, calls} = makeContext([petr4Row]);
  const logos = await context.neonLogos(['MXRF11'], 'fii');
  assert.equal(logos[0], null);
  assert.equal(calls[0].params.ticker, 'in.(MXRF11)');
}

// 8. Linha com status negativo do irmão não é herdada.
{
  const fake4Neg = {ticker: 'FAKE4', logo_url: 'https://img.logo.dev/ticker:FAKE4.SA', fonte: 'logo_dev', status: 'negativo', public_image_url: null, verified_public: false};
  const {context} = makeContext([fake4Neg]);
  const logos = await context.neonLogos(['FAKE3'], 'stock');
  assert.equal(logos[0], null);
}

console.log('Logo do ticker irmão resolve para a empresa (PETR3/PETR4).');
