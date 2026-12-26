/* Mapas: só dados. O servidor usa as caixas como colisão; o cliente desenha as mesmas caixas.
   caixa: [x, z, largura, profundidade, altura, cor, tipo, y0]
   tipos: w parede · b prédio · c contêiner · k caixote · t tanque (cilindro) · v veículo · s sacos de areia
          m máquina · x pilar/torre · r escombros · h tenda · g jardineira · p plataforma · T árvore (só o tronco bloqueia)
   Nos mapas CS, cada item de "half" é espelhado 180° (mesma geometria para as duas bases). */
(function (D) {
'use strict';
const CS = {
 cs_refinaria: { n: 'Refinaria', d: 'Tanques, contêineres e tubulações', sky: 0x9aa8b2, ground: 'concrete', fl: '#66696d', ln: '#d8b030', wl: '#565d62', wh: 5, deco: 'industrial',
  half: [[0,-21.5,13,1,3,'#7b858c','w'],[-15,-20,3,3,2,'#9a7440','k'],[15,-21,6,2.5,2.6,'#2e5a8a','c'],[-21,-9,4.6,4.6,4.5,'#b9bdc0','t'],[21,-9,2.6,8,2.8,'#8a3b2e','c'],
   [-9,-11,7,2.5,2.6,'#3f7a4d','c'],[9,-13,2,2,2,'#9a7440','k'],[10.6,-13,1.2,1.2,1.2,'#9a7440','k'],[0,-9.5,2.4,2.4,1.4,'#9a7440','k'],[13,-3,8,1,1.4,'#8f969b','w'],[-27,-2,4,1,2.6,'#565d62','w'],[-11,0,1,5,2.8,'#7b858c','w']],
  mid: [[0,0,4.6,4.6,5,'#8d969c','t']] },
 cs_vila: { n: 'Vila do Deserto', d: 'Casas de adobe e vielas estreitas', sky: 0xdcbc8c, ground: 'sand', fl: '#a5865c', wl: '#a98350', wh: 4, deco: 'desert',
  half: [[0,-21.5,14,1,3,'#c2a06a','w'],[-14,-16,8,6,4,'#c9a874','b'],[15,-15,6,8,3.6,'#bf9c68','b'],[-22,-4,6,7,4.2,'#d2b283','b'],[22,-3,5,5,3.4,'#c4a272','b'],
   [-6,-10,5,1,2.4,'#c2a06a','w'],[7,-8,1,6,2.4,'#c2a06a','w'],[0,-15,1.8,1.8,1.6,'#9a7440','k'],[14,-4,2.2,2.2,1.3,'#9a7440','k'],[-12,-2,2,2,2,'#9a7440','k'],[27,-18,2,2,2,'#9a7440','k']],
  mid: [[0,0,6,6,3.2,'#b8955f','b']] },
 cs_porto: { n: 'Depósito de Contêineres', d: 'Labirinto de contêineres no cais', sky: 0x8fb4cc, ground: 'asphalt', fl: '#4f585f', ln: '#e8c030', wl: '#3d464e', wh: 4, deco: 'port',
  half: [[0,-21.5,12.4,2.5,2.6,'#b8892b','c'],[-13,-19,2.5,7,2.6,'#8a3b2e','c'],[13,-19,2.5,7,2.6,'#2e5a8a','c'],[-22,-12,7,2.5,5.2,'#3f7a4d','c'],[-6,-13,7,2.5,2.6,'#2e5a8a','c'],
   [9,-9,2.5,7,2.6,'#555f66','c'],[21,-10,7,2.5,2.6,'#8a3b2e','c'],[-17,-3,2.5,6,2.6,'#b8892b','c'],[1,-6,2,2,2,'#9a7440','k'],[16,-1,2,2,1.4,'#9a7440','k'],[25,-22,3,3,1.5,'#9a7440','k']],
  mid: [[0,0,9,2.5,2.6,'#7a2e2e','c']] },
 cs_polar: { n: 'Estação Polar', d: 'Módulos científicos e blocos de gelo', sky: 0xbfd4e4, ground: 'snow', fl: '#a9b7c2', wl: '#8ea6b8', wh: 4, deco: 'snow',
  half: [[0,-21.5,13,1,3,'#9fb4c4','w'],[-16,-17,9,6,3.6,'#d9e4ec','b'],[16,-18,7,5,3.2,'#c85a3a','b'],[-8,-8,1,7,2.2,'#a9d8f0','w'],[9,-12,6,1,2.2,'#a9d8f0','w'],
   [22,-6,4.4,4.4,3.8,'#e8eef2','t'],[-22,-5,5,3,2.6,'#3d6a8a','c'],[0,-12,3,3,1.5,'#9fb4c4','k'],[14,-2,2,2,2,'#7a8a96','k']],
  mid: [[0,0,8,3,3,'#d9e4ec','b'],[0,0,3,8,3,'#d9e4ec','b']] },
 cs_militar: { n: 'Base Militar', d: 'Alojamentos, torres de vigia e barricadas', sky: 0x8fa3b0, ground: 'dirt', fl: '#6d6a52', wl: '#4d5348', wh: 4.5, deco: 'forest',
  half: [[0,-21.5,14,1.2,3,'#6c725c','w'],[-18,-15,10,6,4,'#5a6148','b'],[19,-17,8,6,4,'#6a6a52','b'],[-26,-4,3,3,7,'#5a5e50','x'],[12,-9,6,2.8,2.4,'#4c5b35','v'],[-10,-8,2.8,5,2.4,'#5a6644','v'],
   [-3,-13,5,1.1,1.25,'#b7a579','s'],[6,-4,1.1,5,1.25,'#b7a579','s'],[-18,-3,5,1.1,1.25,'#b7a579','s'],[23,-6,1.1,5,1.25,'#b7a579','s'],[2,-17,1.8,1.8,1.6,'#5e6b44','k'],[25,-13,2,2,2,'#5e6b44','k']],
  mid: [[0,0,7,5,3.2,'#6f735f','b']] },
 cs_cidade: { n: 'Cidade Abandonada', d: 'Ruínas, carros largados e mato crescendo', sky: 0xa9b0ad, ground: 'asphalt', fl: '#55534f', wl: '#6e665e', wh: 5, road: true, deco: 'ruins',
  half: [[0,-21.5,12,1.2,3.2,'#8b8378','w'],[-20,-16,9,8,7,'#7d6f66','b'],[19,-17,10,7,5,'#6e7175','b'],[-9,-12,6,.9,2.6,'#8d7d72','w'],[-5.5,-15,.9,5,1.5,'#8d7d72','w'],[9,-10,.9,6,2.4,'#877a70','w'],
   [4,-15,4,2,1.5,'#7a3a2a','v'],[-22,-5,2,4.4,1.5,'#4a5a66','v'],[16,-4,4.4,2,1.5,'#8a8a80','v'],[-14,-4,3,3,1.4,'#8a8378','r'],[24,-9,3,2.5,1.2,'#8a8378','r'],[-2,-7,2.4,2.4,1.1,'#8a8378','r']],
  mid: [[0,0,5,5,1.3,'#9a948a','t'],[0,0,1.4,1.4,5,'#8a8479','x']] },
 cs_industria: { n: 'Complexo Industrial', d: 'Galpões, silos e maquinário pesado', sky: 0xb7a99a, ground: 'concrete', fl: '#6b6660', ln: '#e0a020', wl: '#5a5450', wh: 5, deco: 'industrial',
  half: [[0,-21.5,13,1,3.4,'#6d7277','w'],[-17,-16,8,7,5,'#8a5a3a','b'],[16,-15,4.4,4.4,6,'#9aa0a4','t'],[24,-19,4.4,4.4,6,'#9aa0a4','t'],[-7,-11,3,3,2.2,'#c8921c','m'],[8,-12,5,2,1.8,'#3c6e8f','m'],
   [-24,-6,1.2,7,2.6,'#6d7277','w'],[13,-6,1,6,2.8,'#6d7277','w'],[22,-2,5,2.4,2.2,'#c8921c','m'],[-13,-2,2.4,2.4,1.4,'#9a7440','k'],[2,-16,2,2,1.6,'#9a7440','k']],
  mid: [[0,0,2.6,9,3,'#55606a','m'],[0,0,8,2.6,1.2,'#55606a','m']] },
 cs_forte: { n: 'Base no Deserto', d: 'Acampamento fortificado nas dunas', sky: 0xe2c690, ground: 'sand', fl: '#b8976a', wl: '#b09468', wh: 3.6, deco: 'desert',
  half: [[0,-21.5,14,1.4,3,'#c9ad75','s'],[-18,-17,7,5,3,'#b89c66','h'],[18,-18,6,6,3,'#a58d5e','h'],[-24,-7,2.5,6,2.6,'#b8a070','w'],[-9,-13,5,1.4,1.5,'#b59a68','s'],[10,-9,1.4,6,1.5,'#b59a68','s'],
   [-5,-6,4,1.4,1.5,'#b59a68','s'],[17,-7,4.4,2.4,2,'#9a8a5a','v'],[-15,-3,2.4,4.4,2,'#9a8a5a','v'],[23,-3,3,3,1.6,'#8a5a30','k'],[3,-17,2,2,2,'#9a7440','k']],
  mid: [[0,0,8,8,1.1,'#b8955f','p'],[0,0,2.5,2.5,4.5,'#c2a06a','x']] },
 cs_urbana: { n: 'Área Urbana', d: 'Ruas, lojas e um ônibus atravessado', sky: 0x9fc0dc, ground: 'asphalt', fl: '#45484d', wl: '#6a6460', wh: 5.5, road: true, deco: 'urban',
  half: [[0,-21.5,13,1,3,'#9a8f85','w'],[-19,-14,9,9,8,'#a35a48','b'],[19,-15,9,8,10,'#5f7388','b'],[-7,-13,5,4,3.2,'#c2a35a','b'],[8,-9,2.8,9,3,'#d8a020','v'],
   [-13,-3,4.4,2,1.5,'#2e5a8a','v'],[19,-3,2,4.4,1.5,'#a33a2a','v'],[-2,-8,3,1.2,1,'#8a8a85','g'],[26,-7,1.2,3,1,'#8a8a85','g'],[-25,-2,2,2,2.8,'#3a4a55','b'],[1,-16,3,1.2,1,'#8a8a85','g']],
  mid: [[0,0,4,4,1,'#8a8a85','g'],[0,0,1,1,6,'#6a6a6a','x']] },
 cs_treino: { n: 'Centro de Treinamento', d: 'Salas de tiro e obstáculos táticos', sky: 0xaec3d0, ground: 'concrete', fl: '#7a7d80', ln: '#f0f0f0', wl: '#5f686e', wh: 4, deco: 'training',
  half: [[0,-21.5,12,1,3,'#7f8a92','w'],[-21,-19,6,1,2.6,'#7f8a92','w'],[20,-18,1,8,2.6,'#7f8a92','w'],[-14,-11,8,.8,2.6,'#8c969e','w'],[-18.4,-7.4,.8,6.4,2.6,'#8c969e','w'],[12,-13,9,.8,2.6,'#8c969e','w'],
   [7,-7,.8,6,2.6,'#8c969e','w'],[22,-7,6,.8,2.6,'#8c969e','w'],[-6,-6,2,2,1.2,'#d8702a','k'],[0,-14,3,2,1.4,'#2a7ad8','k'],[16,-2,2,2,1.2,'#d8702a','k'],[-25,-3,2,2,2,'#2a7ad8','k'],[-9,-2,4,3,.5,'#55606a','p']],
  mid: [[0,0,6,1,2.4,'#8c969e','w'],[0,0,1,6,2.4,'#8c969e','w']] }
};

/* mapas dos modos livres (mata-mata, equipes, sobrevivência, treino) */
const bx = (list, c, t, h) => list.map(([x, z, w, d]) => [x, z, w, d, h, c, t]);
const depContainers = [[-14,-14,7,2.5,'#8a3b2e'],[-14,-10,7,2.5,'#2e5a8a'],[14,-14,2.5,7,'#3f7a4d'],[14,2,2.5,7,'#b8892b'],[-8,8,7,2.5,'#7a2e2e'],[0,-4,2.5,6,'#2e5a8a'],[8,14,7,2.5,'#555f66'],[-22,0,2.5,8,'#8a3b2e'],[22,-20,6,2.5,'#2e5a8a'],[-4,20,6,2.5,'#3f7a4d']];
const depCrates = [[-4,-10],[4,-16],[10,-6],[-18,12],[18,10],[0,10],[-10,-22],[20,22],[-26,-6],[6,4],[26,8],[-20,24]];
const FREE = {
 deposito: { n: 'Depósito', d: 'Armazém coberto com corredores e pilhas de caixas', sky: 0x8a97a0, ground: 'concrete', fl: '#6d6e6b', ln: '#d8b030', wl: '#8d8a82', wh: 7, indoor: true,
  all: [...depContainers.map(([x,z,w,d,c]) => [x,z,w,d,2.6,c,'c']), [-14,-12,6,2.5,2.6,'#b8892b','c',2.6],
   ...depCrates.map(([x,z]) => [x,z,2,2,2,'#9a7440','k']), ...depCrates.filter((_, i) => i % 3 === 0).map(([x,z]) => [x,z,1.5,1.5,1.5,'#9a7440','k',2]),
   ...[[-20,-26],[-18,-25],[18,-24],[19,-22],[-2,26],[2,26],[12,-24],[-12,22]].map(([x,z], i) => [x,z,.9,.9,1.1,i % 2 ? '#a33a2a' : '#3a5a8a','t'])] },
 deserto: { n: 'Deserto', d: 'Dunas, ruínas e rochas para combate aberto', sky: 0xd9b98a, ground: 'sand', fl: '#c9a56a', wl: '#a98350', wh: 4, deco: 'desert',
  all: [[-14,-14,9,7,4,'#c9a874','b'],[14,-12,7,9,3.5,'#bf9c68','b'],[-12,12,8,8,4.5,'#d2b283','b'],[12,14,9,6,3.5,'#c4a272','b'],[0,0,6,6,3,'#b8955f','b'],
   ...bx([[-4,-20,8,1],[6,-6,1,7],[-20,-4,1,8],[20,2,1,8],[4,22,8,1]], '#c2a06a', 'w', 2.5),
   [-6,-8,3,3,2.5,'#8a7a66','k'],[8,8,3.5,3,3,'#8a7a66','k'],[-20,18,4,3,2.5,'#7d6e5b','k'],[22,-8,3,4,2.8,'#8a7a66','k'],[-2,13,2.5,2.5,2,'#7d6e5b','k'],
   [-8,2,4,2,1.6,'#6b7a4a','v'],[10,-20,2,4,1.6,'#7a4a3a','v'],[18,20,4,2,1.6,'#4a5a6b','v']] },
 cidade: { n: 'Cidade', d: 'Ruas, prédios e becos para combate urbano', sky: 0x9fc0dc, ground: 'asphalt', fl: '#3b3e42', wl: '#6a6460', wh: 6, road: true, deco: 'urban',
  all: [[-16,-16,10,10,10,'#7a6a63','b'],[16,-16,10,10,14,'#5f6b78','b'],[-16,16,10,10,8,'#8a7a5a','b'],[16,16,10,10,12,'#6b5f78','b'],
   [0,-14,6,8,6,'#8a5f4f','b'],[0,14,6,8,7,'#5f786b','b'],[-8,0,5,6,5,'#7a7060','b'],[8,0,5,6,5,'#68707a','b'],
   [-3,-6,4,2,1.5,'#a03a30','v'],[4,-3,2,4,1.5,'#30508a','v'],[-5,6,2,4,1.5,'#cfcfcf','v'],[3,7,4,2,1.5,'#3a3a3a','v'],
   [-24,8,2,1,1.2,'#2f6a3f','g'],[24,-8,2,1,1.2,'#2f6a3f','g'],[-24,-8,1,2,1.2,'#666666','x'],[24,10,1,2,1.2,'#666666','x']] },
 base: { n: 'Quartel', d: 'Quartel murado com torres e pátio central', sky: 0x8fa3b0, ground: 'dirt', fl: '#6b6f62', wl: '#4d5348', wh: 5, deco: 'forest',
  all: [[-16,-16,14,9,6,'#5a6358','b'],[16,-16,14,9,6,'#5a6358','b'],[-16,16,12,8,5,'#566052','b'],[16,16,12,8,5,'#566052','b'],[0,0,8,8,3.5,'#6a7260','b'],
   [-26,-14,3,3,9,'#4a5048','x'],[26,14,3,3,9,'#4a5048','x'],...bx([[-6,-8,6,1],[6,8,6,1],[-8,10,1,6],[8,-10,1,6]], '#8a8a7a', 's', 1.4),
   [-20,0,3,3,1.2,'#7a6a40','k'],[20,-2,3,3,1.2,'#7a6a40','k'],[0,-20,2,2,1.5,'#555566','k'],[0,20,2,2,1.5,'#555566','k'],[-10,22,4,2,1.6,'#5d6a4a','v'],[10,-22,4,2,1.6,'#5d6a4a','v']] }
};


/* ---------- mapa grande: Vale da Fronteira (420 × 420 m) ----------
   Mesmo desenho nos três modos (Mata-Mata, CS Normal e CS Rank). A metade norte é escrita à mão e o gerador determinístico
   (mesma semente no servidor e no celular) acrescenta árvores, pedras e caixotes; a metade sul é a norte girada 180°.
   Rotas: oeste (vila e floresta), centro (estrada e campo aberto) e leste (fábrica e colinas). */
const lcg = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const stairs = (x, z, dir, n, run, wd, col, t = 'p') => Array.from({ length: n }, (_, i) => {
  const k = (i + .5) * run, h = (i + 1) * .5;
  return dir === 'e' ? [x + k, z, run, wd, h, col, t] : dir === 'w' ? [x - k, z, run, wd, h, col, t] : dir === 's' ? [x, z + k, wd, run, h, col, t] : [x, z - k, wd, run, h, col, t];
});
/* casa de paredes baixas com portas: combate de curta distância */
const house = (cx, cz, w, d, h, col, doors = ['s'], g = 3.4, t = .8) => {
  const out = [], seg = (x, z, len, horiz, open) => {
    if (!open) return out.push(horiz ? [x, z, len, t, h, col, 'w'] : [x, z, t, len, h, col, 'w']);
    const s = (len - g) / 2, o = (g + s) / 2;
    if (horiz) out.push([x - o, z, s, t, h, col, 'w'], [x + o, z, s, t, h, col, 'w']); else out.push([x, z - o, t, s, h, col, 'w'], [x, z + o, t, s, h, col, 'w']);
  };
  seg(cx, cz - d / 2, w, true, doors.includes('n')); seg(cx, cz + d / 2, w, true, doors.includes('s')); seg(cx - w / 2, cz, d, false, doors.includes('w')); seg(cx + w / 2, cz, d, false, doors.includes('e'));
  return out;
};
const bigHand = [
  /* base norte: quartéis, torres e sacos de areia à frente do nascimento (z = -140) */
  [-38,-152,18,10,5,'#5a6148','b'],[38,-152,18,10,5,'#5a6148','b'],[0,-182,26,8,5.5,'#6a6a52','b'],
  [-54,-168,3.2,3.2,9,'#5a5e50','x'],[54,-168,3.2,3.2,9,'#5a5e50','x'],
  [-18,-122,10,1.1,1.25,'#b7a579','s'],[18,-122,10,1.1,1.25,'#b7a579','s'],[-32,-134,2.6,8,2.6,'#2e5a8a','c'],[32,-134,2.6,8,2.6,'#8a3b2e','c'],
  [-14,-162,2,2,1.6,'#5e6b44','k'],[14,-162,2,2,1.6,'#5e6b44','k'],[-26,-172,2,2,2,'#9a7440','k'],[26,-172,2,2,2,'#9a7440','k'],[-12,-132,1.6,1.6,1.2,'#9a7440','k'],[12,-148,1.6,1.6,1.2,'#9a7440','k'],
  [-66,-150,1,24,3,'#6c725c','w'],[66,-150,1,24,3,'#6c725c','w'],[-62,-128,10,1.1,1.25,'#b7a579','s'],[62,-128,10,1.1,1.25,'#b7a579','s'],
  /* vila dos Oleiros (oeste): casas, vielas, carros e muretas */
  [-110,-106,16,11,4.6,'#c2a06a','b'],[-82,-108,11,13,4,'#b89b6a','b'],[-58,-104,13,11,5.2,'#a98a62','b'],
  [-112,-84,12,9,4.2,'#c9a874','b'],[-86,-86,9,8,6.4,'#9c7a56','b'],[-60,-82,14,10,4.4,'#b79a74','b'],
  [-114,-60,10,9,4,'#bf9c68','b'],[-90,-62,12,8,5,'#c2a06a','b'],[-64,-58,11,10,4.6,'#a98a62','b'],
  [-98,-96,1.2,6,2.4,'#8d8a82','w'],[-72,-94,6,1.2,2.4,'#8d8a82','w'],[-74,-70,2.2,2.2,1.4,'#9a7440','k'],[-100,-72,4.4,2,1.5,'#4a5a66','v'],[-76,-60,2,4.4,1.5,'#8a3a2a','v'],
  [-46,-92,3,3,1.1,'#8a8a85','g'],[-120,-90,3,3,1.1,'#8a8a85','g'],[-94,-48,2.4,2.4,1.4,'#9a7440','k'],
  /* fábrica (leste): galpão, silos, tanque, contêineres e plataforma elevada */
  [86,-104,36,20,9,'#6d7277','b'],[124,-96,6,6,10,'#9aa0a4','t'],[134,-96,6,6,10,'#9aa0a4','t'],[124,-84,6,6,10,'#9aa0a4','t'],[134,-84,6,6,10,'#9aa0a4','t'],[54,-68,8,8,6,'#b9bdc0','t'],
  [64,-80,7,2.5,2.6,'#8a3b2e','c'],[64,-76,7,2.5,2.6,'#2e5a8a','c'],[64,-72,7,2.5,2.6,'#3f7a4d','c'],[64,-76,6,2.5,2.6,'#b8892b','c',2.6],[78,-62,2.5,7,2.6,'#555f66','c'],[84,-62,2.5,7,2.6,'#8a3b2e','c'],[84,-62,2.5,6,2.6,'#2e5a8a','c',2.6],
  [112,-66,6,3,3.2,'#c8921c','m'],[122,-60,3,6,2.8,'#3c6e8f','m'],[140,-70,5,2.4,2.2,'#c8921c','m'],[100,-76,3,3,2.2,'#c8921c','m'],
  [100,-52,10,8,3,'#8a8a85','p'],...stairs(85.4,-52,'e',6,1.6,5,'#8a8a85'),[100,-48.6,10,1,1.2,'#b7a579','s',3],
  [150,-110,1,18,3,'#6d7277','w'],[148,-78,10,1.2,2.6,'#6d7277','w'],[70,-96,2.4,2.4,1.4,'#9a7440','k'],[72,-54,2,2,2,'#9a7440','k'],
  /* colina leste: pedreira, torre e ninho de atirador */
  [176,-184,14,12,4,'#7a7468','p'],...stairs(157,-184,'e',8,1.5,5,'#7a7468'),[176,-179.4,14,1.2,1.2,'#b7a579','s',4],[176,-188.6,14,1.2,1.2,'#b7a579','s',4],
  [160,-148,3.2,3.2,9,'#5a5e50','x'],[196,-150,2.6,2.6,7,'#5a5e50','x'],[132,-160,9,8,3.4,'#6f6b62','r'],[190,-130,8,7,3.2,'#6f6b62','r'],
  /* campo aberto ao norte do centro: muros, sacos de areia, carros e contêineres */
  [-36,-100,9,1.2,2.4,'#8d8a82','w'],[24,-92,1.2,11,2.6,'#8d8a82','w'],[-3,-80,2,4.4,1.5,'#4a5a66','v'],[6,-104,4.4,2,1.5,'#8a3a2a','v'],
  [-22,-68,9,1.1,1.25,'#b7a579','s'],[24,-60,9,1.1,1.25,'#b7a579','s'],[-42,-48,1.1,9,1.25,'#b7a579','s'],[42,-44,1.1,9,1.25,'#b7a579','s'],
  [-32,-118,2.5,7,2.6,'#3f7a4d','c'],[34,-112,2.5,7,2.6,'#b8892b','c'],[-18,-52,7,2.5,2.6,'#8a3b2e','c'],[18,-40,7,2.5,2.6,'#2e5a8a','c'],[0,-60,2,2,1.4,'#9a7440','k'],[10,-30,2,2,2,'#9a7440','k'],
  ...house(-30,-80,14,12,3.2,'#8d8a82',['s','e']),[-30,-80,2,2,1.4,'#9a7440','k'],
  ...house(34,-84,12,14,3.2,'#8b8378',['w','n']),[34,-84,2,2,1.4,'#9a7440','k'],
  /* fazenda (oeste, meio): celeiro, silos e feno */
  [-134,-30,24,14,7,'#7a4a3a','b'],[-114,-36,5,5,9,'#b9bdc0','t'],[-114,-26,5,5,9,'#b9bdc0','t'],[-150,-12,4,4,1.6,'#b59a68','k'],[-126,-10,3,3,1.4,'#9a7440','k'],[-100,-20,8,1.1,1.25,'#b7a579','s'],
  ...house(-70,-24,12,10,3.2,'#8b8378',['e','n']),[-70,-24,2,2,1.4,'#9a7440','k'],
  /* cabana na floresta e acampamento */
  ...house(-158,-110,12,10,3.2,'#7a6a52',['e']),[-158,-110,2,2,1.4,'#9a7440','k'],[-176,-70,6,5,3.4,'#5e6b44','h'],[-164,-62,6,5,3.4,'#5e6b44','h'],[-180,-146,3.2,3.2,9,'#5a5e50','x'],
  /* quarteirão leste (meio): prédios, entulho e carros */
  [132,-24,16,12,6,'#7d6f66','b'],[160,-16,12,10,8,'#6e7175','b'],[110,-14,10,9,5,'#8b8378','b'],[142,-6,5,4,1.4,'#8a8378','r'],[122,-34,4,2,1.5,'#8a8a80','v'],[96,-28,1.2,9,2.6,'#8d7d72','w'],[176,-34,9,1.2,2.4,'#8d7d72','w'],
  ...house(80,-14,12,10,3.2,'#8d7d72',['w','s']),[80,-14,2,2,1.4,'#9a7440','k']
];
const bigMid = [
  [0,0,4,4,12,'#8a8479','x'],[24,0,10,14,5,'#7d6f66','b'],[-24,0,10,14,5,'#7d6f66','b'],[0,-24,14,8,4.4,'#6e7175','b'],[0,24,14,8,4.4,'#6e7175','b'],
  [0,11,5,2,1,'#8a8a85','g'],[0,-11,5,2,1,'#8a8a85','g'],[11,0,2,5,1,'#8a8a85','g'],[-11,0,2,5,1,'#8a8a85','g'],
  [7,-7,4.4,2,1.5,'#a33a2a','v'],[-7,7,4.4,2,1.5,'#4a5a66','v'],[46,6,9,1.1,1.25,'#b7a579','s'],[-46,-6,9,1.1,1.25,'#b7a579','s'],
  [-60,0,2.6,7,2.6,'#2e5a8a','c'],[60,0,2.6,7,2.6,'#8a3b2e','c'],[0,-40,1.2,10,2.4,'#8d8a82','w'],[0,40,1.2,10,2.4,'#8d8a82','w']
];
/* árvores, pedras e caixotes: posição pseudoaleatória fixa, sempre fora das construções e das estradas */
const nearBox = (x, z, m) => bigHand.some(([bx, bz, w, d]) => Math.abs(x - bx) < w / 2 + m && Math.abs(z - bz) < d / 2 + m);
const scatter = (seed, n, [x0, z0, x1, z1], gap, make) => {
  const R = lcg(seed), out = [], pts = [];
  for (let tries = 0; out.length < n && tries < n * 60; tries++) {
    const x = Math.round((x0 + R() * (x1 - x0)) * 2) / 2, z = Math.round((z0 + R() * (z1 - z0)) * 2) / 2;
    if (Math.abs(x) < 9 || Math.abs(z) < 12 || (Math.abs(x) < 70 && z < -112) || nearBox(x, z, 4) || pts.some(([a, b]) => Math.hypot(a - x, b - z) < gap)) continue;
    pts.push([x, z]); out.push(make(x, z, R));
  }
  return out;
};
const bigTrees = [
  ...scatter(7, 78, [-204, -204, -122, -20], 7.5, (x, z, R) => [x, z, 1, 1, 4 + R() * 1.6, '#5a4330', 'T']),
  ...scatter(11, 16, [108, -204, 204, -122], 14, (x, z, R) => [x, z, 1, 1, 4 + R() * 1.4, '#5a4330', 'T']),
  ...scatter(13, 12, [-130, -130, 130, -30], 16, (x, z, R) => [x, z, 1, 1, 3.8 + R(), '#5a4330', 'T']),
  ...scatter(17, 12, [118, -204, 204, -126], 13, (x, z, R) => { const w = 3 + R() * 4; return [x, z, w, w * (.8 + R() * .4), 1.6 + R() * 2.2, '#6f6b62', 'r'] }),
  ...scatter(19, 16, [-66, -130, 66, -34], 14, (x, z) => [x, z, 2, 2, 1.4, '#9a7440', 'k']),
  /* barreiras de concreto e caixotes espalhados: cobertura de média distância nos campos abertos */
  ...scatter(23, 34, [-190, -196, 190, -22], 15, (x, z, R) => R() < .5 ? [x, z, 4.2, .9, 1.15, '#8d8a82', 'w'] : [x, z, .9, 4.2, 1.15, '#8d8a82', 'w']),
  ...scatter(29, 12, [-190, -196, 190, -22], 22, (x, z, R) => R() < .5 ? [x, z, 7, 2.5, 2.6, ['#8a3b2e', '#2e5a8a', '#3f7a4d', '#b8892b'][R() * 4 | 0], 'c'] : [x, z, 2.5, 7, 2.6, ['#8a3b2e', '#2e5a8a', '#3f7a4d', '#b8892b'][R() * 4 | 0], 'c'])
];
const BIG = {
 fronteira: { n: 'Vale da Fronteira', d: '420 × 420 m: vila, fábrica, floresta e colinas', size: 420, sky: 0x9fbcd2, ground: 'dirt', fl: '#5d6e3d', wl: '#6c725c', wh: 6, deco: 'forest', road: 'big', live: 150,
  base: { z: 140, w: 34, d: 13 },
  csSpawns: [[[-4.5,-140],[-1.5,-140],[1.5,-140],[4.5,-140]], [[4.5,140],[1.5,140],[-1.5,140],[-4.5,140]]],
  spawns: [[-150,-150],[150,150],[150,-150],[-150,150],[0,-190],[0,190],[-190,0],[190,0],[-80,-30],[80,30],[-44,-100],[44,100],[-100,120],[100,-120],[-60,-170],[60,170],[-170,-60],[170,60],[-30,30],[30,-30]],
  poi: [[-84,-72],[-98,-120],[-44,-80],[0,-90],[44,-86],[60,-90],[92,-60],[110,-40],[-130,-52],[-160,-130],[-110,-20],[130,-48],[160,-120],[8,-50],[-24,-60],[20,-52],[-186,-90],[176,-176],[-92,-30],[96,-84],[0,-14],[-40,-14],[40,-14]],
  half: [...bigHand, ...bigTrees], mid: bigMid }
};

D.CS_MAPS = [...Object.keys(CS), ...Object.keys(BIG)];
D.FREE_MAPS = [...Object.keys(FREE), ...Object.keys(BIG)];
D.MAPS = {};
for (const [id, m] of Object.entries(CS)) D.MAPS[id] = Object.assign({ id, cs: true }, m, { all: [...m.half, ...m.half.map(([x, z, ...r]) => [-x, -z, ...r]), ...m.mid] });
for (const [id, m] of Object.entries(FREE)) D.MAPS[id] = Object.assign({ id, cs: false }, m);
/* mapas grandes: servem aos modos livres e ao CS (cs: true desenha as bases só quando o modo é CS) */
for (const [id, m] of Object.entries(BIG)) D.MAPS[id] = Object.assign({ id, cs: true, big: true }, m, { all: [...m.half, ...m.half.map(([x, z, ...r]) => [-x, -z, ...r]), ...m.mid] });

D.CS_SPAWNS = [[[-4.5,-27],[-1.5,-27],[1.5,-27],[4.5,-27]], [[4.5,27],[1.5,27],[-1.5,27],[-4.5,27]]];
D.SPAWNS = [[-24,-24],[24,-24],[-24,24],[24,24],[0,-26],[0,26],[-26,0],[26,0],[-12,-26],[12,26],[-27,12],[27,-12]];
/* nascimentos, tamanho e base de cada mapa (os pequenos usam os valores de 64 m acima) */
D.csSpawns = id => (D.MAPS[id] && D.MAPS[id].csSpawns) || D.CS_SPAWNS;
D.ffaSpawns = id => (D.MAPS[id] && D.MAPS[id].spawns) || D.SPAWNS;
D.mapSize = id => (D.MAPS[id] && D.MAPS[id].size) || 64;
D.baseOf = id => (D.MAPS[id] && D.MAPS[id].base) || { z: 26.8, w: 17, d: 6.5 };

/* caixas de colisão (AABB) de um mapa, incluindo os muros da arena */
D.colliders = id => {
  const m = D.MAPS[id], out = [];
  const add = (x, y0, z, w, h, d, kind) => out.push({ x0: x - w / 2, x1: x + w / 2, y0, y1: y0 + h, z0: z - d / 2, z1: z + d / 2, kind });
  const wh = m.wh + (m.cs ? 1 : 2);
  const S = m.size || 64, H = S / 2;
  [[0,-H,S,2],[0,H,S,2],[-H,0,2,S],[H,0,2,S]].forEach(([x, z, w, d]) => add(x, 0, z, w, wh, d, 'edge'));
  for (const [x, z, w, d, h, , t, y0 = 0] of m.all) t === 't' ? add(x, y0, z, w * .88, h, d * .88, t) : add(x, y0, z, w, h, d, t);
  return out;
};
})(globalThis.DML = globalThis.DML || {});
