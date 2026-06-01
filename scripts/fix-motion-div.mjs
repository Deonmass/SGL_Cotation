import fs from 'fs';

const p = process.argv[2];
let c = fs.readFileSync(p, 'utf8');
c = c.replaceAll('<motion.div', '<div');
c = c.replaceAll('</motion.div>', '</div>');
fs.writeFileSync(p, c);
console.log('fixed', p);
