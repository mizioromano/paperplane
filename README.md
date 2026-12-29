# Paperplane

Aeroplani di carta in realtà aumentata per Meta Quest 3: si prendono con le dita, si lanciano con un gesto vero e volano nella stanza rispettando pareti e mobili.

**[Apri il simulatore](https://mizioromano.github.io/paperplane/)** dal browser del Quest e premi «Entra in AR». Da telefono e computer c'è una stanza di prova.

## Come si usa sul Quest

1. Se non l'hai mai fatto, scansiona la stanza: Impostazioni, Spazio fisico, Configurazione dello spazio. Si può fare anche dal pulsante «Scansiona» dentro l'app.
2. Alla prima apertura consenti l'uso delle mani e dei dati della stanza.
3. Prendi un modello dal ripiano con pollice e indice, porta indietro la mano e lancia aprendo le dita.
4. Un pizzico nel vuoto fa comparire un altro aeroplano uguale. Si possono anche raccogliere da terra o prendere al volo. Funzionano pure i controller, con grilletto o presa.

«Naso su» e «Naso giù» piegano gli alettoni di un grado. «Aiuto al lancio» allinea il muso alla direzione del gesto: senza, conta esattamente come tieni la mano.

## La fisica

`js/aero.js` simula un foglio A4 da 5 grammi come corpo rigido a 6 gradi di libertà, mille volte al secondo. Ogni ala è divisa in strisce, ciascuna con la propria velocità dell'aria, portanza, resistenza, stallo graduale e centro di pressione che arretra. Planata, beccheggio, stallo, giro della morte e virate nascono da lì, non da animazioni. Ci sono anche l'effetto suolo, l'inerzia dell'aria trascinata e una piccola asimmetria casuale di piega. Forma, peso, baricentro e inerzia escono dalle pieghe del foglio da stampare (`js/pieghe.js`); i coefficienti aerodinamici sono stime plausibili, non misure in galleria del vento.

## La stanza

`js/room.js` usa la mappa 3D e le superfici rilevate dal Quest per urti, occlusione e ombre. La profondità in tempo reale, quando il browser la concede, aggiunge ciò che nella scansione manca.

### Porte

Il Quest segna dove sono le porte ma non se sono aperte, e la sua mappa 3D spesso ha il vano murato. `js/porte.js` lo chiede al sensore di profondità: se dietro la porta si vede lontano, il vano (o la parte aperta di un'anta socchiusa) diventa un varco. Se il sensore non è disponibile o non ha ancora visto la porta, la considera aperta. Il pulsante «Porte» forza aperte o chiuse. Oltre la porta c'è un pavimento piano alla stessa quota; i mobili dell'altra stanza si sentono solo quando il sensore li vede.

## Il foglio da stampare

`stampa.html` stampa in A4 gli stessi sei modelli, con pieghe numerate, decorazioni e istruzioni. Le misure cambiate lì valgono anche per il volo, sullo stesso dispositivo. Deriva dal «Generatore di aeroplani di carta».

## Sviluppo

Nessuna compilazione: basta servire la cartella via https (o localhost). Il controllo della fisica è `npm i --no-save three@0.188.0 && npm test`. In `vendor/` ci sono [three.js](https://threejs.org) r188 e [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh), entrambi MIT.
