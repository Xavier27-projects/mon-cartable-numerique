/* Mon cartable numérique — V0.2.2. Aucun document envoyé sur Internet. */
const $ = id => document.getElementById(id);
const vues = ['accueil', 'recadrage', 'editeur', 'bibliotheque'];
const matieres = ['Autres matières', 'Français', 'Mathématiques', 'Histoire-Géographie', 'Anglais', 'Technologie', 'Physique-Chimie', 'SVT', 'EPS', 'Arts plastiques', 'Éducation musicale', 'Espagnol', 'Allemand'];
for (const m of matieres) $('matiere').add(new Option(m, m));
function vue(nom) { if ($('menu-editeur').open) $('menu-editeur').close(); for (const v of vues) $(v).hidden = v !== nom; window.scrollTo(0, 0); }
function message(t) { $('message').textContent = t; $('message').hidden = false; }
function connexion() { $('connexion').textContent = navigator.onLine ? '● Réseau détecté' : '○ Hors connexion'; }
window.addEventListener('online', connexion);
window.addEventListener('offline', connexion);
connexion();
/* Maintien de l'écran allumé : Android reste maître de la veille. */
let verrou = null, demandeVerrou = false;
$('veille').checked = localStorage.getItem('cartable-veille') !== 'non';
async function ecran() {
    if (!$('veille').checked || document.hidden) { if (verrou) await verrou.release(); verrou = null; return; }
    if (!navigator.wakeLock) { $('etat-veille').textContent = 'Maintien de l’écran non disponible sur ce navigateur.'; return; }
    if (verrou && !verrou.released || demandeVerrou) return;
    demandeVerrou = true;
    try {
        verrou = await navigator.wakeLock.request('screen');
        if (!$('veille').checked || document.hidden) { await verrou.release(); return; }
        $('etat-veille').textContent = 'Écran maintenu allumé.';
        verrou.addEventListener('release', () => { $('etat-veille').textContent = 'Mise en veille normale.'; });
    } catch { $('etat-veille').textContent = 'Maintien de l’écran indisponible pour le moment.'; }
    finally { demandeVerrou = false; }
}
$('veille').onchange = () => { localStorage.setItem('cartable-veille', $('veille').checked ? 'oui' : 'non'); ecran(); };
document.addEventListener('visibilitychange', ecran);
document.addEventListener('pointerdown', ecran);
ecran();
/* Stockage local IndexedDB : photos et annotations séparées. */
const base = new Promise((resolve, reject) => {
    const req = indexedDB.open('mon-cartable', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('documents', {keyPath: 'id'});
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
});
async function lireTous() {
    const db = await base;
    return new Promise((resolve, reject) => {
        const r = db.transaction('documents').objectStore('documents').getAll();
        r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error);
    });
}
async function stocker(d) {
    const db = await base;
    return new Promise((resolve, reject) => {
        const tx = db.transaction('documents', 'readwrite');
        tx.objectStore('documents').put(d);
        tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error);
    });
}
async function compteur() { try { $('compteur').textContent = `${(await lireTous()).length} document(s) sur la tablette`; } catch { $('compteur').textContent = 'Stockage indisponible'; } }
compteur();
/* Photo et recadrage à quatre coins. */
const cadre = $('cadre'), cc = cadre.getContext('2d');
let photo = null, original = null, coins = [], coinActif = -1;
function chargerImage(src) { return new Promise((resolve,reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = src; }); }
function canevas(w,h) { const c = document.createElement('canvas'); c.width=w; c.height=h; return c; }
function initialiserCoins() {
    const w=photo.width, h=photo.height;
    coins=[{x:w*.04,y:h*.04},{x:w*.96,y:h*.04},{x:w*.96,y:h*.96},{x:w*.04,y:h*.96}];
    cadre.width=w; cadre.height=h; afficherCadre();
}
function afficherCadre() {
    cc.drawImage(photo,0,0);
    const r = 13 * cadre.width / Math.max(1,cadre.getBoundingClientRect().width);
    cc.beginPath(); cc.rect(0,0,cadre.width,cadre.height); cc.moveTo(coins[0].x,coins[0].y);
    for (const p of coins.slice(1)) cc.lineTo(p.x,p.y);
    cc.closePath(); cc.fillStyle='#0008'; cc.fill('evenodd');
    cc.beginPath(); coins.forEach((p,i)=> i ? cc.lineTo(p.x,p.y) : cc.moveTo(p.x,p.y)); cc.closePath();
    cc.strokeStyle='#38bdf8'; cc.lineWidth=r/4; cc.stroke();
    for (const p of coins) { cc.beginPath(); cc.arc(p.x,p.y,r,0,Math.PI*2); cc.fillStyle='#0284c7'; cc.fill(); cc.strokeStyle='white'; cc.stroke(); }
}
function position(e,c) { const r=c.getBoundingClientRect(); return {x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height}; }
cadre.onpointerdown = e => {
    const p=position(e,cadre); const distances=coins.map(q=>Math.hypot(p.x-q.x,p.y-q.y));
    coinActif=distances.indexOf(Math.min(...distances)); cadre.setPointerCapture(e.pointerId);
};
cadre.onpointermove = e => { if(coinActif<0) return; const p=position(e,cadre); coins[coinActif]={x:Math.max(0,Math.min(cadre.width-1,p.x)),y:Math.max(0,Math.min(cadre.height-1,p.y))}; afficherCadre(); };
cadre.onpointerup = cadre.onpointercancel = () => { coinActif=-1; };
$('bouton-photo').onclick = $('reprendre').onclick = () => $('choix-photo').click();
$('choix-photo').onchange = async () => {
    const f=$('choix-photo').files[0]; $('choix-photo').value=''; if(!f) return;
    const url=URL.createObjectURL(f);
    try {
        const i=await chargerImage(url), ratio=Math.min(1,2200/Math.max(i.width,i.height));
        photo=canevas(Math.round(i.width*ratio),Math.round(i.height*ratio)); photo.getContext('2d').drawImage(i,0,0,photo.width,photo.height);
        original=f; vue('recadrage'); initialiserCoins(); $('erreur-cadre').textContent='';
    } catch { vue('accueil'); message('Impossible de lire cette image.'); } finally { URL.revokeObjectURL(url); }
};
$('tourner').onclick=()=>{ const c=canevas(photo.height,photo.width),ctx=c.getContext('2d'); ctx.translate(0,c.height);ctx.rotate(-Math.PI/2);ctx.drawImage(photo,0,0);photo=c;initialiserCoins(); };
$('annuler-photo').onclick=()=>vue('accueil');
/* Homographie : transforme un quadrilatère en rectangle, par échantillonnage bilinéaire. */
function redresser(source,p) {
    const croix=(a,b,c)=>(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x);
    if(p.some((a,i)=>croix(a,p[(i+1)%4],p[(i+2)%4])<100)) throw Error('Place les coins dans l’ordre, sans croiser les côtés.');
    const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    let w=Math.max(dist(p[0],p[1]),dist(p[3],p[2])),h=Math.max(dist(p[0],p[3]),dist(p[1],p[2]));
    const ratio=Math.min(1,1800/Math.max(w,h)); w=Math.max(2,Math.round(w*ratio));h=Math.max(2,Math.round(h*ratio));
    const [a,b,c,d]=p, dx1=b.x-c.x,dx2=d.x-c.x,dx3=a.x-b.x+c.x-d.x,dy1=b.y-c.y,dy2=d.y-c.y,dy3=a.y-b.y+c.y-d.y;
    const det=dx1*dy2-dx2*dy1;
    if(Math.abs(det)<1e-8) throw Error('Cadre trop étroit.');
    const g=(dx3*dy2-dx2*dy3)/det,k=(dx1*dy3-dx3*dy1)/det;
    const A=b.x-a.x+g*b.x,B=d.x-a.x+k*d.x,D=b.y-a.y+g*b.y,E=d.y-a.y+k*d.y;
    const src=source.getContext('2d').getImageData(0,0,source.width,source.height).data;
    const out=canevas(w,h),ctx=out.getContext('2d'),img=ctx.createImageData(w,h);
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
        const u=x/(w-1),v=y/(h-1),z=1+g*u+k*v;
        const sx=Math.max(0,Math.min(source.width-1,(A*u+B*v+a.x)/z)),sy=Math.max(0,Math.min(source.height-1,(D*u+E*v+a.y)/z));
        const ix=Math.floor(sx),iy=Math.floor(sy),jx=Math.min(ix+1,source.width-1),jy=Math.min(iy+1,source.height-1),fx=sx-ix,fy=sy-iy;
        const n=(y*w+x)*4;
        for(let l=0;l<3;l++) img.data[n+l]=(src[(iy*source.width+ix)*4+l]*(1-fx)+src[(iy*source.width+jx)*4+l]*fx)*(1-fy)+(src[(jy*source.width+ix)*4+l]*(1-fx)+src[(jy*source.width+jx)*4+l]*fx)*fy;
        img.data[n+3]=255;
    }
    ctx.putImageData(img,0,0); return out;
}
$('valider-photo').onclick=async()=>{ try { const c=redresser(photo,coins); await nouveau(c.toDataURL('image/jpeg',.9),c.width,c.height,original); } catch(e){ $('erreur-cadre').textContent=e.message; } };
/* Éditeur : fond immuable, traits et blocs de texte indépendants. */
let doc=null, outil='texte', zoom=1, historique=[], trait=null, actif=null, modifie=false, sauvegarde=null, generation=0;
const fond=$('fond'), dessin=$('dessin'), dc=dessin.getContext('2d');
function nouveau(image=null,w=1000,h=1414,source=null) { return ouvrir({id:crypto.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36),titre:'',matiere:'Autres matières',image,source,w,h,traits:[],textes:[],date:Date.now()}); }
async function ouvrir(d) {
    doc=d; generation++; historique=[]; zoom=1; modifie=false; actif=null; trait=null;
    $('titre').value=d.titre; actualiserTitre(); $('matiere').value=d.matiere; $('etat').textContent='';
    fond.width=dessin.width=d.w; fond.height=dessin.height=d.h;
    const f=fond.getContext('2d'); f.fillStyle='white';f.fillRect(0,0,d.w,d.h);
    if(d.image) f.drawImage(await chargerImage(d.image),0,0,d.w,d.h);
    vue('editeur'); taille(); tracer(); afficherTextes(); choisir('texte');
}
function taille(){ if(!doc)return; largeurEditeur = $('zone-page').clientWidth; const w=Math.min(doc.w,Math.max(240,$('zone-page').clientWidth-8))*zoom; $('papier').style.width=w+'px';$('papier').style.height=w*doc.h/doc.w+'px'; afficherTextes(); }
// Le clavier Android modifie la hauteur disponible : ne pas recréer les champs.
let largeurEditeur = 0;
window.addEventListener('resize', () => {
    if ($('editeur').hidden || $('saisie-texte').open || $('menu-editeur').open) return;
    const largeur = $('zone-page').clientWidth;
    if (largeur === largeurEditeur || document.activeElement?.tagName === 'TEXTAREA') return;
    largeurEditeur = largeur;
    taille();
});
$('plus').onclick=()=>{zoom=Math.min(4,zoom*1.25);taille();}; $('moins').onclick=()=>{zoom=Math.max(.5,zoom/1.25);taille();};
function memoriser(){ historique.push(JSON.stringify({traits:doc.traits,textes:doc.textes}));if(historique.length>30)historique.shift(); }
function changer(){modifie=true; generation++; $('etat').textContent='Modifications non enregistrées';clearTimeout(sauvegarde);sauvegarde=setTimeout(()=>enregistrer(false),800);}
$('annuler').onclick=()=>{if(!historique.length)return;Object.assign(doc,JSON.parse(historique.pop()));tracer();afficherTextes();changer();};
function choisir(n){outil=n;$('outil-court').textContent={texte:'Texte',stylet:'Stylet',gomme:'Gomme',main:'Lecture'}[n];document.querySelectorAll('[data-outil]').forEach(b=>{b.classList.toggle('actif',b.dataset.outil===n);b.setAttribute('aria-pressed',String(b.dataset.outil===n));});dessin.style.touchAction=(n==='main'||n==='texte')?'auto':'none';$('aide-outil').textContent={texte:'Touche la feuille pour écrire. Touche un texte pour le modifier, ou ↔ pour le déplacer.',stylet:'Écris ou dessine directement sur la feuille.',gomme:'Passe la gomme sur les traits. Le document original reste intact.',main:'Fais défiler la page pour lire ton document.'}[n];afficherTextes();}
document.querySelectorAll('[data-outil]').forEach(b=>b.onclick=()=>{choisir(b.dataset.outil);fermerMenu();});
function tracer(){dc.clearRect(0,0,dessin.width,dessin.height);for(const t of doc.traits){dc.globalCompositeOperation=t.gomme?'destination-out':'source-over';dc.strokeStyle='#174e9e';dc.fillStyle='#174e9e';dc.lineWidth=t.largeur;dc.lineCap='round';dc.lineJoin='round';dc.beginPath();dc.moveTo(t.points[0].x,t.points[0].y);for(const p of t.points.slice(1))dc.lineTo(p.x,p.y);if(t.points.length===1){dc.lineTo(t.points[0].x+.1,t.points[0].y+.1);}dc.stroke();}dc.globalCompositeOperation='source-over';}
/* Saisie stable : le champ existe une seule fois dans le DOM.
   Aucun redimensionnement de la feuille ne peut le supprimer. */
let saisie = null;
function ouvrirSaisie(t, nouveauBloc) {
    saisie = { texte: t, nouveau: nouveauBloc };
    $('reponse').value = t.valeur;
    $('saisie-texte').showModal();
    $('reponse').focus();
    $('reponse').setSelectionRange(t.valeur.length, t.valeur.length);
}
$('annuler-saisie').onclick = () => $('saisie-texte').close();
$('saisie-texte').addEventListener('close', () => { saisie = null; taille(); });
$('valider-saisie').onclick = () => {
    if (!saisie) return;
    const valeur = $('reponse').value;
    if (valeur.trim() || !saisie.nouveau) {
        memoriser();
        saisie.texte.valeur = valeur;
        if (saisie.nouveau) doc.textes.push(saisie.texte);
        changer();
    }
    $('saisie-texte').close();
};
function afficherTextes() {
    if (!doc) return;
    const zone = $('textes');
    zone.replaceChildren();
    const echelle = $('papier').clientWidth / doc.w || 1;
    for (const t of doc.textes) {
        const b = document.createElement('div');
        b.className = 'bloc-texte';
        b.style.left = t.x / doc.w * 100 + '%';
        b.style.top = t.y / doc.h * 100 + '%';
        b.style.width = t.w / doc.w * 100 + '%';
        b.style.fontSize = Math.max(10, t.taille * echelle) + 'px';
        b.style.pointerEvents = outil === 'texte' ? 'auto' : 'none';
        if (outil === 'texte') {
            const h = document.createElement('button');
            h.className = 'poignee';
            h.textContent = '↔';
            h.title = 'Déplacer le texte';
            let depart = null;
            h.onpointerdown = e => {
                memoriser();
                depart = {x:e.clientX, y:e.clientY, tx:t.x, ty:t.y};
                h.setPointerCapture(e.pointerId);
            };
            h.onpointermove = e => {
                if (!depart) return;
                t.x = Math.max(0, Math.min(doc.w-t.w, depart.tx+(e.clientX-depart.x)/echelle));
                t.y = Math.max(0, Math.min(doc.h-30, depart.ty+(e.clientY-depart.y)/echelle));
                b.style.left = t.x/doc.w*100+'%';
                b.style.top = t.y/doc.h*100+'%';
            };
            h.onpointerup = h.onpointercancel = () => { if (depart) { depart = null; changer(); } };
            b.append(h);
            const sup = document.createElement('button');
            sup.textContent = '×';
            sup.title = 'Supprimer le texte (annulable)';
            sup.onclick = () => { memoriser(); doc.textes = doc.textes.filter(q => q !== t); afficherTextes(); changer(); };
            b.append(sup);
            const a = document.createElement('button');
            a.className = 'texte-modifiable';
            a.textContent = t.valeur || 'Écris ici';
            a.onclick = () => ouvrirSaisie(t, false);
            b.append(a);
        } else {
            b.textContent = t.valeur;
            b.style.whiteSpace = 'pre-wrap';
            b.style.overflowWrap = 'anywhere';
        }
        zone.append(b);
    }
}
dessin.onclick = e => {
    if (outil !== 'texte' || !doc) return;
    const p = position(e, dessin);
    const w = doc.w * .42;
    ouvrirSaisie({id:Date.now()+Math.random(), x:Math.min(p.x,doc.w-w), y:Math.min(p.y,doc.h-40), w, taille:doc.w*.027, valeur:''}, true);
};
dessin.onpointerdown=e=>{if(outil==='main'||trait)return;const p=position(e,dessin);if(outil==='texte')return;if($('stylet-seul').checked&&e.pointerType!=='pen')return;memoriser();trait={id:e.pointerId,gomme:outil==='gomme',largeur:doc.w*(outil==='gomme'?.035:.0035),points:[p]};doc.traits.push(trait);dessin.setPointerCapture(e.pointerId);tracer();};
dessin.onpointermove=e=>{if(!trait||trait.id!==e.pointerId)return;for(const ev of e.getCoalescedEvents?.()||[e])trait.points.push(position(ev,dessin));tracer();};
dessin.onpointerup=dessin.onpointercancel=e=>{if(trait&&trait.id===e.pointerId){trait=null;changer();}};
$('titre').oninput=()=>{actualiserTitre();changer();};
$('matiere').onchange=changer;
async function enregistrer(explicite){if(!doc)return true;clearTimeout(sauvegarde);const courant=doc,gen=generation;courant.titre=$('titre').value.trim();courant.matiere=$('matiere').value;courant.date=Date.now();try{await stocker(courant);if(doc===courant&&generation===gen){modifie=false;$('etat').textContent='✓ Enregistré sur la tablette';}compteur();return true;}catch{$('etat').textContent='Échec de l’enregistrement : ne ferme pas la page.';return false;}}
$('enregistrer').onclick=async()=>{if(await enregistrer(true))fermerMenu();};
$('retour').onclick=async()=>{if(await enregistrer(true))vue('accueil');};
$('bouton-ecrire').onclick=()=>nouveau();
/* Bibliothèque et suppression protégée par un code local.
   Ce code protège contre les erreurs, pas contre une attaque informatique. */
async function supprimerDocument(id) {
    const db = await base;
    return new Promise((resolve, reject) => {
        const tx = db.transaction('documents', 'readwrite');
        tx.objectStore('documents').delete(id);
        tx.oncomplete = resolve;
        tx.onerror = tx.onabort = () => reject(tx.error);
    });
}
async function afficherBibliotheque() {
    vue('bibliotheque');
    const liste = $('liste');
    liste.replaceChildren();
    try {
        const ds = await lireTous();
        ds.sort((a,b) => b.date-a.date);
        if (!ds.length) liste.textContent = 'Aucun document enregistré.';
        for (const d of ds) {
            const a = document.createElement('article');
            const s = document.createElement('span');
            s.textContent = `${d.matiere} — ${d.titre || 'Sans titre'} — ${new Date(d.date).toLocaleDateString('fr-FR')}`;
            const b = document.createElement('button');
            b.textContent = 'Ouvrir';
            b.onclick = () => ouvrir(d);
            const sup = document.createElement('button');
            sup.className = 'danger';
            sup.textContent = 'Supprimer';
            sup.onclick = () => demanderSuppression(d);
            a.append(s,b,sup);
            liste.append(a);
        }
    } catch { liste.textContent = 'Impossible de lire les documents.'; }
}
$('bouton-documents').onclick = afficherBibliotheque;
const cleCode = 'cartable-code-suppression-v1';
let cibleSuppression = null;
let phaseProtection = '';
let traitementProtection = false;
async function empreinteCode(code, sel) {
    const cle = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({name:'PBKDF2', salt:new Uint8Array(sel), iterations:210000, hash:'SHA-256'}, cle, 256);
    return Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2,'0')).join('');
}
function demanderSuppression(d) {
    cibleSuppression = d;
    phaseProtection = localStorage.getItem(cleCode) ? 'verification' : 'creation';
    $('info-protection').textContent = phaseProtection === 'creation'
        ? 'Première utilisation : un adulte doit créer un code spécifique au cartable. Conservez-le. Aucun document ne sera supprimé à cette étape.'
        : `Supprimer définitivement « ${d.titre || 'Sans titre'} » ? Saisis le code pour autoriser cette action.`;
    $('confirmation-code').hidden = phaseProtection !== 'creation';
    $('code-suppression').value = '';
    $('code-confirmation').value = '';
    $('erreur-protection').textContent = '';
    $('valider-protection').textContent = phaseProtection === 'creation' ? 'Créer le code' : 'Vérifier le code';
    $('protection').showModal();
    $('code-suppression').focus();
}
$('annuler-protection').onclick = () => { if (!traitementProtection) $('protection').close(); };
$('protection').addEventListener('cancel', e => { if (traitementProtection) e.preventDefault(); });
$('protection').addEventListener('close', () => {
    cibleSuppression = null;
    $('code-suppression').value = '';
    $('code-confirmation').value = '';
});
$('valider-protection').onclick = async () => {
    if (traitementProtection || !cibleSuppression) return;
    const erreur = $('erreur-protection');
    const code = $('code-suppression').value;
    traitementProtection = true;
    $('valider-protection').disabled = true;
    try {
        if (phaseProtection === 'confirmation') {
            await supprimerDocument(cibleSuppression.id);
            // Empêcher une sauvegarde tardive de recréer le document supprimé.
            if (doc && doc.id === cibleSuppression.id) { clearTimeout(sauvegarde); doc = null; modifie = false; }
            $('protection').close();
            await afficherBibliotheque();
            compteur();
            return;
        }
        if (!/^\d{6}$/.test(code)) { erreur.textContent = 'Entre exactement six chiffres.'; return; }
        if (phaseProtection === 'creation') {
            if (code !== $('code-confirmation').value) { erreur.textContent = 'Les deux codes sont différents.'; return; }
            const sel = Array.from(crypto.getRandomValues(new Uint8Array(16)));
            localStorage.setItem(cleCode, JSON.stringify({sel, hash:await empreinteCode(code,sel)}));
            phaseProtection = 'verification';
            $('confirmation-code').hidden = true;
            $('info-protection').textContent = 'Code créé. Pour supprimer ce document, saisis à nouveau ton code.';
            $('valider-protection').textContent = 'Vérifier le code';
        } else {
            const saved = JSON.parse(localStorage.getItem(cleCode));
            if (await empreinteCode(code,saved.sel) !== saved.hash) { erreur.textContent = 'Code incorrect. Aucun document supprimé.'; return; }
            phaseProtection = 'confirmation';
            $('info-protection').textContent = `Dernière confirmation : supprimer définitivement « ${cibleSuppression.titre || 'Sans titre'} » ?`;
            $('code-suppression').parentElement.querySelector('label[for="code-suppression"]').hidden = true;
            $('code-suppression').hidden = true;
            $('valider-protection').textContent = 'Supprimer définitivement';
        }
        erreur.textContent = '';
        $('code-suppression').value = '';
        $('code-confirmation').value = '';
    } catch { erreur.textContent = 'Opération impossible. Vérifie le stockage local et la connexion sécurisée.'; }
    finally { traitementProtection = false; $('valider-protection').disabled = false; }
};
$('protection').addEventListener('close', () => {
    $('code-suppression').hidden = false;
    document.querySelector('label[for="code-suppression"]').hidden = false;
});
$('retour-docs').onclick=()=>vue('accueil');
$('bouton-sync').onclick=()=>message('Google Drive n’est pas encore configuré. Les documents restent sur la tablette.');
window.addEventListener('beforeunload',e=>{if(modifie){e.preventDefault();e.returnValue='';}});
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./service-worker.js').catch(()=>message('Le mode hors connexion n’a pas pu être préparé.'));

/* Menu latéral : aucun changement de taille de la feuille à l'ouverture. */
function actualiserTitre() {
    $('titre-court').textContent = $('titre').value.trim() || 'Sans titre';
}
function fermerMenu() {
    if ($('menu-editeur').open) $('menu-editeur').close();
}
$('ouvrir-menu').onclick = () => {
    $('menu-editeur').showModal();
    $('ouvrir-menu').setAttribute('aria-expanded', 'true');
};
$('fermer-menu').onclick = fermerMenu;
$('menu-editeur').addEventListener('close', () => {
    $('ouvrir-menu').setAttribute('aria-expanded', 'false');
    if (!$('editeur').hidden && $('zone-page').clientWidth !== largeurEditeur) taille();
});
$('menu-editeur').addEventListener('click', e => {
    if (e.target !== $('menu-editeur')) return;
    const r = e.target.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) fermerMenu();
});
for (const id of ['annuler', 'moins', 'plus']) {
    const action = $(id).onclick;
    $(id).onclick = () => { action(); fermerMenu(); };
}
$('ouvrir-docs-menu').onclick = async () => {
    if (await enregistrer(true)) { fermerMenu(); await afficherBibliotheque(); }
};


/* Paramètres du code de suppression (V0.3.1).
   On conserve la clé de stockage et la méthode PBKDF2 existantes.
   Aucune opération sur la base de documents n'est effectuée ici. */
let modificationCodeEnCours = false;
const fenetreCode = $('parametres-code');

function viderChampsCode() {
    for (const id of ['ancien-code', 'nouveau-code', 'repeter-code']) {
        $(id).value = '';
    }
    $('erreur-code').textContent = '';
}

$('ouvrir-parametres').onclick = () => {
    viderChampsCode();
    try {
        const codeExiste = localStorage.getItem(cleCode) !== null;
        $('bloc-code-actuel').hidden = !codeExiste;
        $('info-code').textContent = codeExiste
            ? 'Saisis le code actuel, puis choisis un nouveau code.'
            : 'Aucun code défini. Un adulte peut créer un code de protection.';
        fenetreCode.showModal();
    } catch (e) {
        message('Impossible de lire les paramètres locaux.');
    }
};

$('fermer-parametres').onclick = () => {
    if (!modificationCodeEnCours) fenetreCode.close();
};
fenetreCode.addEventListener('cancel', e => {
    if (modificationCodeEnCours) e.preventDefault();
});
fenetreCode.addEventListener('close', viderChampsCode);

$('form-code').addEventListener('submit', async e => {
    e.preventDefault();
    if (modificationCodeEnCours) return;
    const erreur = $('erreur-code');
    const ancien = $('ancien-code').value;
    const nouveau = $('nouveau-code').value;
    const confirmation = $('repeter-code').value;
    erreur.textContent = '';
    if (!/^\d{6}$/.test(nouveau)) {
        erreur.textContent = 'Le nouveau code doit contenir exactement six chiffres.';
        return;
    }
    if (nouveau !== confirmation) {
        erreur.textContent = 'Les deux nouveaux codes sont différents.';
        return;
    }
    modificationCodeEnCours = true;
    $('enregistrer-code').disabled = true;
    $('fermer-parametres').disabled = true;
    try {
        const stockageInitial = localStorage.getItem(cleCode);
        if (stockageInitial !== null) {
            const codeEnregistre = JSON.parse(stockageInitial);
            if (!/^\d{6}$/.test(ancien) ||
                await empreinteCode(ancien, codeEnregistre.sel) !== codeEnregistre.hash) {
                erreur.textContent = 'Code actuel incorrect. Aucun changement effectué.';
                return;
            }
        }
        const sel = Array.from(crypto.getRandomValues(new Uint8Array(16)));
        const hash = await empreinteCode(nouveau, sel);
        // Éviter d'écraser une modification effectuée dans un autre onglet.
        if (localStorage.getItem(cleCode) !== stockageInitial) {
            erreur.textContent = 'Le code a changé ailleurs. Ferme et rouvre les paramètres.';
            return;
        }
        localStorage.setItem(cleCode, JSON.stringify({sel, hash}));
        fenetreCode.close();
        message('Le code de suppression a été enregistré. Tes documents sont conservés.');
    } catch (e) {
        erreur.textContent = 'Impossible de modifier le code. Vérifie le stockage local.';
    } finally {
        modificationCodeEnCours = false;
        $('enregistrer-code').disabled = false;
        $('fermer-parametres').disabled = false;
    }
});
