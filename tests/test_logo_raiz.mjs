// Logo por raiz (item 74): PETR3/PETR4 -> PETR, uma única busca por empresa.
// FIIs, ETFs, BDRs e cripto continuam com a própria logo, sem herança.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src=readFileSync(new URL('../assets/app.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf('const neonLogoCache='),src.indexOf('const fiiTaxonomy='));
const calls=[];
const context={
  config:{logoSourcePriority:['google_drive','google_drive_cache','neon_cache','logo_dev']},
  neonRows:async(view,params)=>{
    calls.push({view,params});
    if(view==='logos'&&params.ticker==='in.(ZZZZ)')return [
      {ticker:'ZZZZ',logo_url:'https://drive.google.com/thumbnail?id=id-zzzz&sz=w200',fonte:'google_drive',status:'ativo',public_image_url:'https://drive.google.com/thumbnail?id=id-zzzz&sz=w200',verified_public:true},
    ];
    return [];
  },
};
vm.createContext(context);
vm.runInContext(code,context);
const {raizLogo,localDriveLogo,neonLogos}=context;

// 1. Ações: as duas classes da mesma empresa têm a mesma raiz.
assert.equal(raizLogo('PETR3','stock'),'PETR');
assert.equal(raizLogo('PETR4','stock'),'PETR');
assert.equal(raizLogo('BBAS3','stock'),'BBAS');
assert.equal(raizLogo('TAEE11','stock'),'TAEE');
assert.equal(raizLogo('PETR3'),'PETR');

// 2. FIIs, ETFs, BDRs e cripto não usam raiz: cada um com a sua logo.
assert.equal(raizLogo('MXRF11','fii'),'MXRF11');
assert.equal(raizLogo('PETR3','etf'),'PETR3');
assert.equal(raizLogo('PETR3','bdr'),'PETR3');
assert.equal(raizLogo('PETR3','crypto'),'PETR3');

// 3. O arquivo embutido é achado pela raiz (PETR4.png serve PETR3 e PETR4).
assert.equal(localDriveLogo('PETR3','stock'),'./assets/logos/PETR4.png');
assert.equal(localDriveLogo('PETR4','stock'),'./assets/logos/PETR4.png');
assert.equal(localDriveLogo('BBAS3','stock'),'./assets/logos/BBAS3.png');
assert.equal(localDriveLogo('MXRF11','fii'),null);

// 3b. Ações empacotadas como arquivo local (todas as raízes do catálogo).
assert.equal(localDriveLogo('VALE3','stock'),'./assets/logos/VALE.png');
assert.equal(localDriveLogo('ITUB4','stock'),'./assets/logos/ITUB.png');
assert.equal(localDriveLogo('HAPV3','stock'),'./assets/logos/HAPV.png');

// 4. Uma única consulta ao Neon pela raiz serve os dois tickers irmãos.
// Usa uma raiz hipotética sem arquivo local (ZZZZ), pois todas as raízes
// reais do catálogo agora têm arquivo embutido e nem chegam ao Neon.
const logos=await neonLogos(['ZZZZ3','ZZZZ4'],['stock','stock']);
assert.equal(calls.length,1);
assert.equal(calls[0].view,'logos');
assert.equal(calls[0].params.ticker,'in.(ZZZZ)');
assert.deepEqual([...logos],[
  'https://drive.google.com/thumbnail?id=id-zzzz&sz=w200',
  'https://drive.google.com/thumbnail?id=id-zzzz&sz=w200',
]);

// 5. A segunda chamada usa o cache da raiz, sem nova consulta.
const again=await neonLogos(['ZZZZ3'],['stock']);
assert.equal(calls.length,1);
assert.equal(again[0],'https://drive.google.com/thumbnail?id=id-zzzz&sz=w200');

// 6. O arquivo embutido continua ganhando do Neon (PETR3 já tem a logo da
// Petrobras no pacote, mesmo sem linha no catálogo).
const bundled=await neonLogos(['PETR3'],['stock']);
assert.equal(bundled[0],'./assets/logos/PETR4.png');

// 7. FII consulta pelo próprio ticker, sem raiz.
const fiiLogos=await neonLogos(['MXRF11'],['fii']);
assert.equal(calls.length,3);
assert.equal(calls[2].params.ticker,'in.(MXRF11)');
assert.equal(fiiLogos[0],null);

console.log('Logo por raiz: PETR3/PETR4 compartilham uma única busca por PETR; FII sem herança.');
