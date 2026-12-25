// Histoire et dialogues : tout est inventé
export const STORY = {
  who: { nol: ['Nolwenn', 1.15], mado: ['Mado', .9], gwen: ['Gwenolé, le boucher', .7], kev: ['Kévin, étudiant', 1.05], juge: ['Le juge Le Goff', .6] },
  labels: [['Les Lices', -300, -205], ['Mairie', 0, -30], ['Opéra', 105, -30], ['Parlement', 162, -150], ['Sainte-Anne', -40, -300], ['Cathédrale', -250, -60], ['République', 62, 170], ['La Criée', 28, 420], ['Le Thabor', 860, -330], ['Rue Saint-Michel', -165, -280]],
  intro: [['nol', 'Samedi matin, place de la Mairie. Il fait beau. À Rennes. C’est louche.'], ['nol', 'Message de Mado : « Viens aux Lices. Vite. C’est une question de vie, de mort et de saucisse. »']],
  steps: [
    { txt: 'Rejoins Mado au marché des Lices', at: 'lices', type: 'talk', with: 'mado', lines: [['mado', 'Nolwenn ! Une catastrophe. Quarante galettes prêtes, et plus une saucisse.'], ['nol', 'Une galette sans saucisse… c’est juste une crêpe triste.'], ['mado', 'Des gens sont repartis avec du jambon. Du JAMBON, Nolwenn.'], ['mado', 'Prends ma camionnette et file voir Gwenolé, à la Criée. Et roule doucement au retour : une saucisse, ça se respecte.']] },
    { txt: 'Monte dans la camionnette de Mado', at: 'van', type: 'get', start: 'van' },
    { txt: 'Conduis jusqu’aux halles de la Criée', at: 'criee', type: 'park', lines: [['gwen', 'Ah, l’ambulance ! J’ai chargé trois caisses, encore fumantes.'], ['nol', 'Tu as mis de la moutarde avec ?'], ['gwen', 'On va faire comme si je n’avais rien entendu.'], ['gwen', 'Tu as trois minutes avant qu’elles refroidissent. Et pas de choc, sinon c’est du hachis.']] },
    { txt: 'Remonte dans la camionnette', at: 'van', type: 'get' },
    { txt: 'Rapporte les saucisses à Mado sans les abîmer', at: 'lices', type: 'park', start: 'load', time: 180, pay: 40, back: 4, lines: [['mado', 'Elles sont là ! Et presque entières. Tu es une championne.'], ['nol', 'Mado… c’est qui, le gars avec ta caisse de galettes ?'], ['kev', 'Euh… je fais une étude de marché !'], ['mado', 'KÉVIN ! Rattrape-le, il file vers la rue de la Soif !']] },
    { txt: 'Rattrape Kévin à pied (Maj pour courir)', at: 'kev', type: 'chase', start: 'chase', back: 5, lines: [['kev', 'Pitié ! C’était pour nourrir toute ma coloc !'], ['nol', 'Combien vous êtes ?'], ['kev', 'Deux.'], ['nol', 'Quarante galettes pour deux.'], ['kev', 'On a des partiels lundi…'], ['nol', 'Garde-en deux. Le reste part au Parlement : le juge attend la sienne depuis onze heures.']] },
    { txt: 'Livre sa galette au juge, devant le Parlement', at: 'parl', type: 'talk', with: 'juge', start: 'gavel', pay: 60, end: true, lines: [['juge', 'Pièce à conviction numéro un, je présume ?'], ['nol', 'Pur porc, galette froide, saucisse chaude. Sans sauce, votre honneur.'], ['juge', 'La cour a délibéré. Elle a même repris une bouchée.'], ['juge', 'Verdict : coupable d’être délicieuse. L’affaire est mangée !']] },
  ],
};
export const QUIPS = {
  talk: ['Il pleut pas, là ? Profitez, ça va pas durer.', 'La rue de la Soif ? Tout droit, puis suivez le bruit.', 'Vous cherchez une place pour vous garer ? Moi aussi. Depuis mardi.', 'Ketchup dans la galette-saucisse ? Je vais faire semblant de ne pas vous connaître.', 'Rennes, c’est à une heure et demie de Paris. Dans l’autre sens, c’est toujours trop court.', 'J’ai pris le métro pour faire deux stations. J’assume.', 'La cathédrale est belle, hein ? Elle a mis un moment à sortir de terre.', 'Aux Lices, venez avant dix heures. Après, c’est du sport de combat.', 'On dit « il fait doux ». Quand il tombe des cordes aussi.', 'Mon parapluie a connu trois maires.', 'Au Thabor, il y a des oiseaux qui parlent mieux que mon chef.'],
  hit: ['« Aïe ! Mon cidre ! » (− 5 €)', '« Le piéton est ROI, ici ! » (− 5 €)', '« Je note la plaque ! » (− 5 €)'],
  water: ['Plouf ! La Vilaine porte bien son nom.', 'L’eau est à 11 degrés. Tonique.', 'Une péniche te repêche. Merci la péniche.'],
};
