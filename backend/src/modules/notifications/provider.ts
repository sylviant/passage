export interface FournisseurMessages {
  envoyer(destinataire: string, texte: string): Promise<void>;
}

// Fournisseur de démonstration : écrit en console. Un vrai service SMS implémente la même interface.
export class FournisseurConsole implements FournisseurMessages {
  async envoyer(destinataire: string, texte: string): Promise<void> {
    console.log(`[message simulé] vers ${destinataire} : ${texte}`);
  }
}

let actuel: FournisseurMessages = new FournisseurConsole();
export const fournisseur = () => actuel;
export function definirFournisseur(f: FournisseurMessages) {
  actuel = f;
}