# Aeroplani di carta

Aeroplani di carta in realtà aumentata per Meta Quest 3: si prendono con le dita, si lanciano con un gesto vero e volano nella stanza rispettando pareti e mobili.

**[Apri il simulatore](https://mizioromano.github.io/aeroplani-di-carta/)** dal browser del Quest e premi «Entra in AR». Da telefono e computer c'è una stanza di prova.

## Come si usa sul Quest

1. Se non l'hai mai fatto, scansiona la stanza: Impostazioni, Spazio fisico, Configurazione dello spazio. Si può fare anche dal pulsante «Scansiona» dentro l'app.
2. Alla prima apertura consenti l'uso delle mani e dei dati della stanza.
3. Prendi un modello dal ripiano con pollice e indice, porta indietro la mano e lancia aprendo le dita.
4. Un pizzico nel vuoto fa comparire un altro aeroplano uguale. Si possono anche raccogliere da terra o prendere al volo. Funzionano pure i controller, con grilletto o presa.

«Naso su» e «Naso giù» piegano gli alettoni di un grado. «Aiuto al lancio» allinea il muso alla direzione del gesto: senza, conta esattamente come tieni la mano.

## La fisica

`js/aero.js` simula un foglio A4 da 5 grammi come corpo rigido a 6 gradi di libertà, mille volte al secondo. Ogni ala è divisa in strisce, ciascuna con la propria velocità dell'aria, portanza, resistenza, stallo graduale e centro di pressione che arretra. Planata, beccheggio, stallo, giro della morte e virate nascono da lì, non da animazioni. Ci sono anche l'effetto suolo, l'inerzia dell'aria trascinata e una piccola asimmetria casuale di piega. Baricentri e coefficienti sono stime plausibili per la carta, non misure in galleria del vento.

## La stanza

`js/room.js` usa la mappa 3D e le superfici rilevate dal Quest per urti, occlusione e ombre. La profondità in tempo reale, quando il browser la concede, aggiunge ciò che nella scansione manca.

## Sviluppo

Nessuna compilazione: basta servire la cartella via https (o localhost). Il controllo della fisica è `npm i --no-save three@0.188.0 && npm test`. In `vendor/` ci sono [three.js](https://threejs.org) r188 e [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh), entrambi MIT.
