import fs from 'fs';
const t = 'div';
const close = `</${t}>`;
const open = `<${t}`;
const p = 'd:/sites/SGL_Cotation/src/pages/DossiersPage.tsx';
let c = fs.readFileSync(p, 'utf8');
c = c.replace(
  `                  ${close}<${t} className="flex min-h`,
  `                  ${close}\n                  ${open} className="flex min-h`
);
c = c.replace(
  `                    ${close}\n                  \n                      ) : (`,
  `                    ${close}\n                        ${close}\n                      ) : (`
);
c = c.replace(`                  ${close}${close}`, `                  ${close}\n                  ${close}`);
fs.writeFileSync(p, c);
console.log('fixed');
