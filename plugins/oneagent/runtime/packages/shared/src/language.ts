/**
 * Everything OneAgent holds is in English, whatever the language of the
 * documents it comes from. This tells a text still in French: the agent's
 * writing tools refuse it, and the Inbox counts what is left to translate.
 * It counts everyday words, so a short text it cannot judge passes.
 */
const set = (words: string) => new Set(words.split(/\s+/).filter(Boolean));
const FRENCH = set(`
  le la les un une des du de au aux ce cet cette ces et ou est sont etait etre avoir ete ont qui que quoi dont pour par avec sans dans sur sous entre vers chez pas
  ne nous vous ils elles leur leurs notre votre nos vos mais donc si comme afin selon lors ainsi deja aussi tres faut doit doivent peut peuvent sera seront
  tous toutes tout toute chaque meme avant apres depuis pendant quand lorsque aucun aucune plusieurs
  suivi retour retours commande commandes livraison livraisons paiement paiements remboursement remboursements magasin magasins reunion projet projets equipe equipes besoin besoins
  demande demandes mise gestion ajout ajouter permettre creation creer valider prix envoi partiel partielle probleme problemes choix calcul prochain prochaine semaine mois jour jours annee
  rendu comite hebdo atelier cadrage lancement recette blocage erreur erreurs frais vendeur vendeurs fournisseur fournisseurs entrepot colis facture factures facturation taxes outil outils
  nouveau nouvelle nouveaux nouvelles mettre faire savoir verifier preparer envoyer aligner definir decider regler corriger`);
const ENGLISH = set(`
  the of to and is are was were be been for with without in at by from this that these those it its we you they their our your not no can could should must will would
  has have had do does who when where how what if as or an into than then so but each every after before until`);

const fold = (word: string) => word.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function count(part: string) {
  let french = 0, english = 0, words = 0;
  for (const token of part.split(/[^\p{L}\p{N}'’_-]+/u)) {
    // l’offre, d'une, qu'il: only French does that, except in a name (L'Oréal).
    if (/^(?:[ldnscjmt]|qu|jusqu|lorsqu)['’]\p{Ll}/iu.test(token) && /['’]\p{Ll}/u.test(token)) { words += 1; french += 2; continue; }
    if (!/\p{L}/u.test(token)) continue;
    words += 1;
    // An acronym is no language (EST, LA).
    if (token.length > 1 && token === token.toUpperCase()) continue;
    const plain = fold(token);
    if (ENGLISH.has(plain)) english += 1;
    // An accent in a word that is not a name.
    else if (FRENCH.has(plain) || (token !== plain && token === token.toLowerCase())) french += 1;
  }
  return { french, english, words };
}

/** True for a text with at least one sentence in French. What is between quotation marks was said that way: it stays. */
export function isFrench(text: string | undefined | null): boolean {
  const own = String(text ?? "").replace(/“[^”]*”|«[^»]*»|"[^"\n]*"/g, " ").replace(/https?:\/\/\S+|`[^`]*`/g, " ");
  const parts = own.split(/\n+|(?<=[.!?;])\s+/).filter((part) => part.trim());
  return parts.some((part) => {
    const { french, english, words } = count(part);
    return french > english && (french >= 2 || (parts.length === 1 && words <= 8 && french / words >= 0.25));
  });
}

const objectOf = (value: unknown): Record<string, any> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, any> : {};
const WORK_TEXTS = ["label", "problem", "solution", "why", "description", "reason", "stepsWhy", "impact", "outcome.summary"];

/** The texts of a proposed work item, by name. Words said by someone, names and the title of the old row are not among them. */
export function proposalTexts(proposal: Record<string, any>): Record<string, string> {
  const texts: Record<string, string> = {}, add = (name: string, value: unknown) => { if (typeof value === "string" && value.trim()) texts[name] = value; };
  for (const name of WORK_TEXTS) add(name, name.split(".").reduce((value: any, key) => objectOf(value)[key], proposal));
  (Array.isArray(proposal.solutions) ? proposal.solutions : []).forEach((solution: unknown, index: number) => {
    add(`solutions.${index}.label`, objectOf(solution).label);
    add(`solutions.${index}.description`, objectOf(solution).description);
  });
  add("facts.waitingOn.what", objectOf(objectOf(proposal.facts).waitingOn).what);
  return texts;
}
